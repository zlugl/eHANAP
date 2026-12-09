import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  sanitizeForTable,
  SUPABASE_TABLES,
  TABLE_ALLOWED_COLUMNS,
  toSnakeCase,
  SupabaseTableName,
} from '../src/services/supabaseService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passed = 0;
let total = 0;

function assert(condition: boolean, label: string, detail?: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    console.error(`[FAIL] ${label}${detail ? `: ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

function extractSqlTableColumns(sql: string): Record<string, string[]> {
  const tables: Record<string, string[]> = {};
  const tableRegex = /CREATE TABLE IF NOT EXISTS (?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/g;
  let match: RegExpExecArray | null;
  while ((match = tableRegex.exec(sql)) !== null) {
    const columns = match[2]
      .split('\n')
      .map((line) => line.trim())
      .filter(
        (line) =>
          /^[a-z][a-z0-9_]*\s+[A-Z]/.test(line) &&
          !/^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK)\b/i.test(line)
      )
      .map((line) => line.split(/\s+/)[0]);
    tables[match[1]] = Array.from(new Set(columns));
  }

  const alterRegex = /ALTER TABLE (?:public\.)?(\w+)([\s\S]*?);/g;
  let alterMatch: RegExpExecArray | null;
  while ((alterMatch = alterRegex.exec(sql)) !== null) {
    const tableName = alterMatch[1];
    const body = alterMatch[2];
    const colRegex = /ADD COLUMN IF NOT EXISTS (\w+)/g;
    let colMatch: RegExpExecArray | null;
    while ((colMatch = colRegex.exec(body)) !== null) {
      const cols = tables[tableName] || (tables[tableName] = []);
      if (!cols.includes(colMatch[1])) {
        cols.push(colMatch[1]);
      }
    }
  }
  return tables;
}

function sortSchemaMap(tables: Record<string, string[]>): Record<string, string[]> {
  return Object.fromEntries(
    Object.keys(tables)
      .sort()
      .map((t) => [t, [...tables[t]].sort()])
  );
}

console.log('--- eHANAP WP-15: Supabase Schema Parity, Sync Guard & Allowlist Deduplication ---');

// 1. Sync Guard: DirectoryContext no longer auto-pushes localStorage to Supabase
const dirCtxSrc = fs.readFileSync(path.join(rootDir, 'src/context/DirectoryContext.tsx'), 'utf-8');
const appCtxSrc = fs.readFileSync(path.join(rootDir, 'src/context/AppContext.tsx'), 'utf-8');
const persistenceSrc = fs.readFileSync(path.join(rootDir, 'src/context/persistence.ts'), 'utf-8');

assert(
  !dirCtxSrc.includes('syncAllLocalStorageToSupabase'),
  'DirectoryContext neither imports nor calls syncAllLocalStorageToSupabase'
);
assert(
  appCtxSrc.includes('const syncLocalDataToSupabase =') &&
    (appCtxSrc.includes('syncAllLocalStorageToSupabase(') || persistenceSrc.includes('syncAllLocalStorageToSupabase(')),
  'AppContext preserves explicit manual syncLocalDataToSupabase action'
);

// 2. Migration 20261205000001 removes paused status
const dec05MigrationSrc = fs.readFileSync(
  path.join(rootDir, 'supabase/migrations/20261205000001_sync_all_ehanap_fields.sql'),
  'utf-8'
);
assert(
  !dec05MigrationSrc.includes("'paused'"),
  "20261205000001 migration removes 'paused' from job_posts CHECK and RLS"
);

// 3. Full Schema, RLS, Trigger, and Realtime parity between supabase_schema.sql and cumulative migrations
const schemaSql = fs.readFileSync(path.join(rootDir, 'supabase_schema.sql'), 'utf-8');
const migrationsDir = path.join(rootDir, 'supabase/migrations');
const cumulativeMigrationSql = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => fs.readFileSync(path.join(migrationsDir, f), 'utf-8'))
  .join('\n');

const schemaTables = extractSqlTableColumns(schemaSql);
const migrationTables = extractSqlTableColumns(cumulativeMigrationSql);

assert(
  Object.keys(schemaTables).length === 14 && Object.keys(migrationTables).length === 14,
  `Both supabase_schema.sql and cumulative migrations define all 14 tables (schema=${Object.keys(schemaTables).length}, migrations=${Object.keys(migrationTables).length})`
);
assert(
  JSON.stringify(sortSchemaMap(schemaTables)) === JSON.stringify(sortSchemaMap(migrationTables)),
  'supabase_schema.sql matches cumulative migrations across all 14 tables and columns'
);

const schemaRlsTables = new Set(
  Array.from(schemaSql.matchAll(/ALTER TABLE (?:public\.)?(\w+) ENABLE ROW LEVEL SECURITY;/g)).map((m) => m[1])
);
assert(
  schemaRlsTables.size === 14,
  `supabase_schema.sql enables RLS on all 14 tables (found ${schemaRlsTables.size})`
);

const realtimeBlock = schemaSql.match(/tables_to_add TEXT\[\] := ARRAY\[([\s\S]*?)\];/)?.[1] || '';
const realtimeTables = Array.from(realtimeBlock.matchAll(/'(\w+)'/g)).map((m) => m[1]);
assert(
  realtimeTables.length === 14 && realtimeTables.includes('candidate_invitations'),
  `supabase_schema.sql configures Realtime for all 14 tables including candidate_invitations (found ${realtimeTables.length})`
);

assert(
  schemaSql.includes('CREATE POLICY "Public read access to active job posts from verified employers" ON job_posts') &&
    schemaSql.includes("public.get_employer_status(employer_id) = 'verified'") &&
    schemaSql.includes('CREATE POLICY "Job posts insert verified employer or admin" ON job_posts') &&
    schemaSql.includes('CREATE TRIGGER trg_sync_job_posts_company_verified'),
  'supabase_schema.sql includes strict verified-employer job_posts RLS policies and company_verified sync trigger'
);

assert(
  !/FOR ALL\s+USING\s*\(\s*true\s*\)/i.test(schemaSql) && !/WITH CHECK\s*\(\s*true\s*\)/i.test(schemaSql),
  'supabase_schema.sql contains zero permissive USING(true)/WITH CHECK(true) write policies'
);

// 4. Canonical allowlist deduplication in src/services/supabaseService.ts
const supabaseServiceSrc = fs.readFileSync(path.join(rootDir, 'src/services/supabaseService.ts'), 'utf-8');
assert(
  !/const\s+\w+_ALLOWED_KEYS\s*=/.test(supabaseServiceSrc) && !supabaseServiceSrc.includes('function pickAllowedFields('),
  'supabaseService.ts removes duplicate *_ALLOWED_KEYS allowlists and pickAllowedFields'
);
assert(
  supabaseServiceSrc.includes('export const TABLE_ALLOWED_COLUMNS') &&
    supabaseServiceSrc.includes('function pickAllowedCamelFields('),
  'supabaseService.ts exports single canonical TABLE_ALLOWED_COLUMNS and uses pickAllowedCamelFields'
);

const missingAllowedCols: string[] = [];
for (const table of Object.values(SUPABASE_TABLES) as SupabaseTableName[]) {
  const sqlCols = new Set(schemaTables[table] || []);
  const allowedCols = TABLE_ALLOWED_COLUMNS[table];
  for (const col of allowedCols) {
    if (!sqlCols.has(col)) {
      missingAllowedCols.push(`${table}.${col}`);
    }
  }
}
assert(
  missingAllowedCols.length === 0,
  'Every column in TABLE_ALLOWED_COLUMNS exists in supabase_schema.sql across all 14 tables',
  missingAllowedCols.join(', ')
);

const strippedJobAliases = [
  'department',
  'vacancies',
  'positions_available',
  'pay_frequency',
  'salary_negotiable',
  'deadline',
  'experience_level',
  'skills_required',
];
assert(
  strippedJobAliases.every((col) => !TABLE_ALLOWED_COLUMNS.job_posts.has(col)),
  'TABLE_ALLOWED_COLUMNS.job_posts excludes stripped UI alias columns'
);

const strippedInterviewAliases = [
  'vacancy_id',
  'seeker_id',
  'format',
  'notes',
  'scheduled_date',
  'scheduled_time',
];
assert(
  strippedInterviewAliases.every((col) => !TABLE_ALLOWED_COLUMNS.interviews.has(col)),
  'TABLE_ALLOWED_COLUMNS.interviews excludes stripped UI alias columns'
);

// 5. Runtime sanitizeForTable checks across tables
const sanitizedUser = sanitizeForTable(SUPABASE_TABLES.USERS, {
  id: 'u-1',
  email: 'user@example.com',
  role: 'job_seeker',
  name: 'Juan',
  password: 'secret-password',
  extraUiKey: 'drop-me',
} as any);
assert(
  !('password' in sanitizedUser) && !('extraUiKey' in sanitizedUser) && sanitizedUser.email === 'user@example.com',
  'sanitizeForTable strips password and unknown keys from users via TABLE_ALLOWED_COLUMNS'
);

const sanitizedEmployer = sanitizeForTable(SUPABASE_TABLES.EMPLOYERS, {
  id: 'emp-1',
  userId: 'u-1',
  bir2303No: '123-456',
  status: 'unknown_status',
  strayUiKey: true,
} as any);
const empSnake = toSnakeCase<Record<string, any>>(sanitizedEmployer);
assert(
  empSnake.status === 'pending' && empSnake.bir_2303_no === '123-456' && !('stray_ui_key' in empSnake),
  'sanitizeForTable normalizes employer status, preserves bir2303No override, and strips unknown keys'
);

const sanitizedSeeker = sanitizeForTable(SUPABASE_TABLES.JOB_SEEKERS, {
  id: 's-1',
  userId: 'u-1',
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  jobTitle: 'Cashier',
  strayUiKey: 'drop',
} as any);
assert(
  sanitizedSeeker.jobTitle === 'Cashier' && !('strayUiKey' in sanitizedSeeker),
  'sanitizeForTable filters seeker_profiles against TABLE_ALLOWED_COLUMNS'
);

const sanitizedJob = sanitizeForTable(SUPABASE_TABLES.JOB_POSTS, {
  id: 'job-1',
  employerId: 'emp-1',
  title: 'Cashier',
  department: 'Retail Ops',
  vacancies: 3,
  deadline: '2026-12-31',
  payFrequency: 'Monthly',
  salaryNegotiable: true,
  experienceLevel: 'Entry-Level',
  skillsRequired: ['POS'],
  status: 'paused',
  strayUiKey: 1,
} as any);
assert(
  sanitizedJob.subCategory === 'Retail Ops' &&
    sanitizedJob.vacanciesCount === 3 &&
    sanitizedJob.applicationDeadline === '2026-12-31' &&
    sanitizedJob.paySchedule === 'Monthly' &&
    sanitizedJob.isSalaryNegotiable === true &&
    sanitizedJob.careerLevel === 'Entry-Level' &&
    Array.isArray(sanitizedJob.requiredSkills) &&
    sanitizedJob.requiredSkills[0] === 'POS' &&
    sanitizedJob.status === 'archived' &&
    !('department' in sanitizedJob) &&
    !('vacancies' in sanitizedJob) &&
    !('strayUiKey' in sanitizedJob),
  'sanitizeForTable maps job_posts aliases, normalizes paused -> archived, and strips aliases/unknown keys'
);

const sanitizedApp = sanitizeForTable(SUPABASE_TABLES.APPLICATIONS, {
  id: 'app-1',
  referenceId: 'REF-001',
  jobId: 'job-1',
  jobSeekerId: 's-1',
  employerId: 'emp-1',
  appliedDate: '2026-12-10',
  strayUiKey: true,
} as any);
assert(
  sanitizedApp.referenceId === 'REF-001' && !('strayUiKey' in sanitizedApp),
  'sanitizeForTable filters applications against TABLE_ALLOWED_COLUMNS'
);

const sanitizedInvite = sanitizeForTable(SUPABASE_TABLES.INVITATIONS, {
  id: 'inv-1',
  jobId: 'job-1',
  employerId: 'emp-1',
  companyName: 'ROXAS STORE',
  jobTitle: 'Cashier',
  jobSeekerId: 's-1',
  seekerName: 'JUAN DELA CRUZ',
  matchScore: 90,
  sentAt: '2026-12-10T00:00:00.000Z',
  strayUiKey: true,
} as any);
assert(
  sanitizedInvite.matchScore === 90 && !('strayUiKey' in sanitizedInvite),
  'sanitizeForTable filters candidate_invitations against TABLE_ALLOWED_COLUMNS'
);

const sanitizedInterview = sanitizeForTable(SUPABASE_TABLES.INTERVIEWS, {
  id: 'int-1',
  vacancyId: 'job-1',
  seekerId: 's-1',
  format: 'video',
  scheduledDate: '2026-12-15',
  scheduledTime: '09:30',
  notes: 'Join on time',
  status: 'invalid_status',
  strayUiKey: true,
} as any);
assert(
  sanitizedInterview.jobId === 'job-1' &&
    sanitizedInterview.jobSeekerId === 's-1' &&
    sanitizedInterview.interviewType === 'video' &&
    sanitizedInterview.date === '2026-12-15' &&
    sanitizedInterview.time === '09:30' &&
    sanitizedInterview.instructions === 'Join on time' &&
    sanitizedInterview.status === 'scheduled' &&
    !('vacancyId' in sanitizedInterview) &&
    !('scheduledDate' in sanitizedInterview) &&
    !('strayUiKey' in sanitizedInterview),
  'sanitizeForTable maps interview aliases including scheduledDate/Time and strips aliases/unknown keys'
);

const sanitizedLra = sanitizeForTable(SUPABASE_TABLES.LRA_EVENTS, {
  id: 'lra-1',
  status: 'bad_status',
  letterOfIntentStatus: 'bad_loi',
  strayUiKey: true,
} as any);
assert(
  sanitizedLra.status === 'pending_review' &&
    sanitizedLra.letterOfIntentStatus === 'received' &&
    !('strayUiKey' in sanitizedLra),
  'sanitizeForTable validates lra_events status/LOI and strips unknown keys'
);

const sanitizedSlip = sanitizeForTable(SUPABASE_TABLES.REFERRAL_SLIPS, {
  id: 'slip-1',
  status: 'bad_status',
  strayUiKey: true,
} as any);
assert(
  sanitizedSlip.status === 'issued' && !('strayUiKey' in sanitizedSlip),
  'sanitizeForTable validates peso_referral_slips status and strips unknown keys'
);

console.log(`\n--- WP-15 Verification Summary: ${passed}/${total} tests passed ---`);

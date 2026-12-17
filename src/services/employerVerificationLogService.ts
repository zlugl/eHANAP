import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { EmployerVerificationLog } from '../types';

const LOCAL_LOGS_KEY = 'ehanap_employer_verification_logs_v1';

function readLocalLogs(): EmployerVerificationLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLogs(logs: EmployerVerificationLog[]): void {
  try {
    localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(logs.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

function mapRowToLog(row: any): EmployerVerificationLog {
  return {
    id: row.id,
    employerId: row.employer_id,
    actorUserId: row.actor_user_id || undefined,
    actorName: row.actor_name || undefined,
    actorRole: row.actor_role || undefined,
    action: row.action,
    previousStatus: row.previous_status || undefined,
    newStatus: row.new_status || undefined,
    previousExpiresAt: row.previous_expires_at || undefined,
    newExpiresAt: row.new_expires_at || undefined,
    notes: row.notes || undefined,
    createdAt: row.created_at,
  };
}

export async function fetchEmployerVerificationLogs(
  employerId?: string
): Promise<EmployerVerificationLog[]> {
  const local = readLocalLogs();
  if (!isSupabaseConfigured() || !supabase) {
    return employerId ? local.filter((l) => l.employerId === employerId) : local;
  }

  try {
    let query = supabase
      .from('employer_verification_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (employerId) {
      query = query.eq('employer_id', employerId);
    }
    const { data, error } = await query;
    if (error || !data) {
      return employerId ? local.filter((l) => l.employerId === employerId) : local;
    }
    return data.map(mapRowToLog);
  } catch {
    return employerId ? local.filter((l) => l.employerId === employerId) : local;
  }
}

export async function insertEmployerVerificationLog(
  entry: Omit<EmployerVerificationLog, 'id' | 'createdAt'>
): Promise<EmployerVerificationLog> {
  const created: EmployerVerificationLog = {
    ...entry,
    id: `evl-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };

  const local = readLocalLogs();
  writeLocalLogs([created, ...local]);

  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase.from('employer_verification_logs').insert({
        id: created.id,
        employer_id: created.employerId,
        actor_user_id: created.actorUserId || null,
        actor_name: created.actorName || null,
        actor_role: created.actorRole || null,
        action: created.action,
        previous_status: created.previousStatus || null,
        new_status: created.newStatus || null,
        previous_expires_at: created.previousExpiresAt || null,
        new_expires_at: created.newExpiresAt || null,
        notes: created.notes || null,
        created_at: created.createdAt,
      });
    } catch {
      // Local fallback already persisted
    }
  }

  return created;
}

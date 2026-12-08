import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { storageAdapter } from '../lib/storageAdapter';
import {
  User,
  EmployerProfile,
  JobSeekerProfile,
  JobPost,
  Application,
  Interview,
  NotificationItem,
  AuditLog,
  SystemAnnouncement,
  JobAlertSubscription,
  PesoReferralSlip,
  LocalRecruitmentActivity,
  CandidateMatch,
  CandidateInvitation,
} from '../types';

export const SUPABASE_TABLES = {
  USERS: 'users',
  EMPLOYERS: 'employer_profiles',
  JOB_SEEKERS: 'seeker_profiles',
  JOB_POSTS: 'job_posts',
  APPLICATIONS: 'applications',
  CANDIDATE_MATCHES: 'candidate_matches',
  INVITATIONS: 'candidate_invitations',
  INTERVIEWS: 'interviews',
  LRA_EVENTS: 'lra_events',
  REFERRAL_SLIPS: 'peso_referral_slips',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'audit_logs',
  ANNOUNCEMENTS: 'system_announcements',
  JOB_SUBSCRIPTIONS: 'job_alert_subscriptions',
} as const;

export type SupabaseTableName = (typeof SUPABASE_TABLES)[keyof typeof SUPABASE_TABLES];

/**
 * Backwards compatibility alias mapping legacy collection keys to Supabase tables.
 */
export const COLLECTIONS = {
  USERS: SUPABASE_TABLES.USERS,
  EMPLOYERS: SUPABASE_TABLES.EMPLOYERS,
  JOB_SEEKERS: SUPABASE_TABLES.JOB_SEEKERS,
  JOB_POSTS: SUPABASE_TABLES.JOB_POSTS,
  APPLICATIONS: SUPABASE_TABLES.APPLICATIONS,
  INTERVIEWS: SUPABASE_TABLES.INTERVIEWS,
  NOTIFICATIONS: SUPABASE_TABLES.NOTIFICATIONS,
  AUDIT_LOGS: SUPABASE_TABLES.AUDIT_LOGS,
  ANNOUNCEMENTS: SUPABASE_TABLES.ANNOUNCEMENTS,
  JOB_SUBSCRIPTIONS: SUPABASE_TABLES.JOB_SUBSCRIPTIONS,
  REFERRAL_SLIPS: SUPABASE_TABLES.REFERRAL_SLIPS,
  LRA_EVENTS: SUPABASE_TABLES.LRA_EVENTS,
  CANDIDATE_MATCHES: SUPABASE_TABLES.CANDIDATE_MATCHES,
  INVITATIONS: SUPABASE_TABLES.INVITATIONS,
} as const;

const SNAKE_KEY_OVERRIDES: Record<string, string> = {
  bir2303No: 'bir_2303_no',
  bir2303File: 'bir_2303_file',
};

/**
 * Utility: Converts a camelCase string to snake_case.
 */
function camelToSnake(str: string): string {
  if (SNAKE_KEY_OVERRIDES[str]) return SNAKE_KEY_OVERRIDES[str];
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/**
 * Utility: Converts a snake_case string to camelCase.
 */
function snakeToCamel(str: string): string {
  return str.replace(/(_\w)/g, (match) => match[1].toUpperCase());
}

/**
 * Recursively converts object keys from camelCase to snake_case for PostgreSQL insertion.
 * Preserves arrays of primitives and JSON-structured nested objects (like education, workExperience).
 */
export function toSnakeCase<T = any>(obj: any): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => {
      // If array item is an object with primitive id/name, keep JSON objects intact or convert if appropriate
      if (typeof item === 'object' && item !== null) {
        return toSnakeCase(item);
      }
      return item;
    }) as unknown as T;
  }

  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = camelToSnake(key);
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      result[snakeKey] = toSnakeCase(value);
    } else if (Array.isArray(value)) {
      result[snakeKey] = value.map((item) => (typeof item === 'object' && item !== null ? toSnakeCase(item) : item));
    } else {
      result[snakeKey] = value;
    }
  }
  return result as T;
}

/**
 * Recursively converts object keys from snake_case to camelCase for TypeScript consumption.
 */
export function toCamelCase<T = any>(obj: any): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => (typeof item === 'object' && item !== null ? toCamelCase(item) : item)) as unknown as T;
  }

  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = snakeToCamel(key);
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      result[camelKey] = toCamelCase(value);
    } else if (Array.isArray(value)) {
      result[camelKey] = value.map((item) => (typeof item === 'object' && item !== null ? toCamelCase(item) : item));
    } else {
      result[camelKey] = value;
    }
  }
  return result as T;
}

/**
 * Tests connection health against the Supabase backend.
 */
export async function testSupabaseConnection(): Promise<{ connected: boolean; latencyMs?: number; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { connected: false, error: 'Supabase credentials are not configured or are placeholder values.' };
  }

  const startTime = Date.now();
  try {
    const { error } = await supabase.from(SUPABASE_TABLES.USERS).select('id').limit(1);
    const latencyMs = Date.now() - startTime;
    if (error) {
      return { connected: false, latencyMs, error: error.message };
    }
    return { connected: true, latencyMs };
  } catch (err: any) {
    return { connected: false, error: err?.message || 'Unknown network error' };
  }
}

/**
 * Fetches all records from a specified Supabase table with automatic camelCase transformation.
 */
export async function fetchAll<T = any>(table: SupabaseTableName): Promise<T[]> {
  if (!isSupabaseConfigured()) return [];

  try {
    const { data, error } = await supabase.from(table).select('*');
    if (error) {
      console.warn(`[Supabase] Error fetching all from ${table}:`, error.message);
      return [];
    }
    const mapped = (data || []).map((row) => toCamelCase<T>(row));
    return storageAdapter.filterOutLegacyDemoRecords(mapped);
  } catch (err) {
    console.warn(`[Supabase] Exception in fetchAll for ${table}:`, err);
    return [];
  }
}

/**
 * Fetches a single record by primary key ID.
 */
export async function fetchById<T = any>(table: SupabaseTableName, id: string): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;

  try {
    const { data, error } = await supabase.from(table).select('*').eq('id', id).maybeSingle();
    if (error) {
      console.warn(`[Supabase] Error fetching ${id} from ${table}:`, error.message);
      return null;
    }
    return data ? toCamelCase<T>(data) : null;
  } catch (err) {
    console.warn(`[Supabase] Exception in fetchById for ${table} (${id}):`, err);
    return null;
  }
}

export async function fetchUserByEmail(email: string): Promise<User | null> {
  if (!isSupabaseConfigured() || !email) return null;

  try {
    const { data, error } = await supabase
      .from(SUPABASE_TABLES.USERS)
      .select('*')
      .ilike('email', email.trim())
      .maybeSingle();
    if (error) {
      console.warn(`[Supabase] Error fetching user by email:`, error.message);
      return null;
    }
    return data ? toCamelCase<User>(data) : null;
  } catch (err) {
    console.warn(`[Supabase] Exception in fetchUserByEmail:`, err);
    return null;
  }
}

const TABLE_ALLOWED_COLUMNS: Record<SupabaseTableName, Set<string>> = {
  users: new Set([
    'id', 'email', 'role', 'name', 'avatar', 'phone',
    'is_account_verified', 'is_profile_completed', 'created_at', 'updated_at',
  ]),
  employer_profiles: new Set([
    'id', 'user_id', 'company_name', 'representative_name', 'contact_number',
    'email', 'address', 'municipality', 'barangay', 'industry',
    'company_description', 'description', 'website', 'logo_url', 'status',
    'is_profile_completed', 'profile_setup_completed_at', 'establishment_type',
    'authorized_branch_manager', 'hr_contact_person', 'hr_contact_number',
    'branch_location', 'mayors_permit_file', 'dti_sec_file', 'dti_sec_registration',
    'sanitary_permit_file', 'letter_of_intent_file', 'aitr_file', 'sedula_file',
    'barangay_clearance_file', 'environment_cert_file', 'zoning_clearance_file',
    'building_permit_file', 'tourism_clearance_file', 'payment_receipt_file',
    'fire_safety_file', 'business_permit_no', 'business_permit_file',
    'bir_2303_no', 'bir_2303_file', 'document_url', 'documents',
    'submitted_requirements', 'requirements_submitted', 'compliance_remarks',
    'verification_notes', 'accreditation_submitted_at', 'data_privacy_consent',
    'created_at', 'updated_at',
  ]),
  seeker_profiles: new Set([
    'id', 'user_id', 'first_name', 'middle_name', 'last_name', 'date_of_birth',
    'email', 'contact_number', 'address', 'barangay', 'municipality',
    'civil_status', 'sex', 'age', 'profile_picture', 'avatar_url',
    'job_title', 'preferred_job_title', 'phone', 'city_municipality', 'province',
    'bio', 'years_of_experience', 'professional_summary', 'summary',
    'educational_attainment', 'primary_degree', 'technical_skills', 'soft_skills',
    'trade_skills', 'administrative_skills', 'service_hospitality_skills',
    'sales_customer_skills', 'it_creative_skills', 'education', 'work_experience',
    'certifications', 'resumes', 'active_resume_id', 'is_account_verified',
    'is_profile_completed', 'profile_setup_completed_at', 'job_preferences',
    'data_privacy_consent', 'skill_proficiencies', 'assessments',
    'employment_status', 'current_employer', 'hired_position', 'hired_at',
    'is_walk_in', 'registration_type', 'education_category', 'practical_skills',
    'trade_certifications', 'geographic_mobility',
    'willing_to_relocate_for_visiting_companies', 'bio_data_details',
    'walk_in_assessment_notes', 'assessed_by_officer', 'assessed_at',
    'profile_completeness', 'website', 'projects', 'volunteer_experience',
    'awards', 'job_seeking_status', 'bookmarked_job_ids',
    'notification_preferences', 'language_preference', 'created_at', 'updated_at',
  ]),
  job_posts: new Set([
    'id', 'employer_id', 'company_name', 'company_logo', 'company_municipality',
    'company_verified', 'title', 'category', 'sub_category', 'department',
    'industry', 'description', 'responsibilities', 'employment_type',
    'work_setup', 'work_schedule', 'work_location', 'municipality', 'barangay',
    'vacancies_count', 'vacancies', 'positions_available', 'salary_range',
    'min_salary', 'max_salary', 'pay_frequency', 'pay_schedule',
    'is_salary_negotiable', 'salary_negotiable', 'is_urgent',
    'application_deadline', 'deadline', 'posted_date', 'status', 'review_notes',
    'compliance_remarks', 'target_applicant_type', 'deployment_location_type',
    'lra_event_id', 'min_educational_attainment', 'required_education_level',
    'accepted_education_levels', 'preferred_degree', 'preferred_courses',
    'preferred_tesda_qualifications', 'any_course_allowed', 'degree_importance',
    'degree_weight', 'career_level', 'experience_level', 'required_skills',
    'preferred_skills', 'min_experience_years', 'open_to_fresh_graduates',
    'experience_importance', 'required_licenses', 'required_certifications',
    'skills', 'evaluated_skills', 'skills_required', 'technical_skills',
    'soft_skills', 'match_weights', 'benefits', 'other_qualifications',
    'requirements', 'created_at', 'updated_at',
  ]),
  applications: new Set([
    'id', 'reference_id', 'job_id', 'job_title', 'job_seeker_id', 'employer_id',
    'applied_date', 'resume_id', 'current_status', 'match_result',
    'status_history', 'interview_details', 'offer_details', 'notes', 'cover_note',
    'match_score', 'applicant_name', 'decision_tree_outcome', 'ats_score',
    'ats_result', 'feedback', 'created_at', 'updated_at',
  ]),
  candidate_matches: new Set([
    'id', 'job_id', 'job_seeker_id', 'overall_match', 'outcome',
    'education_match_score', 'degree_alignment_score', 'skills_match_score',
    'experience_match_score', 'certifications_match_score', 'matched_reasons',
    'missing_qualifications', 'decision_reason', 'calculated_at',
  ]),
  candidate_invitations: new Set([
    'id', 'job_id', 'vacancy_id', 'employer_id', 'company_name', 'job_title',
    'job_seeker_id', 'seeker_id', 'seeker_name', 'match_score', 'message',
    'note', 'status', 'sent_at', 'responded_at', 'created_at', 'updated_at',
  ]),
  interviews: new Set([
    'id', 'application_id', 'job_id', 'vacancy_id', 'job_title', 'employer_id',
    'company_name', 'job_seeker_id', 'seeker_id', 'applicant_name',
    'interview_type', 'format', 'date', 'time', 'scheduled_date',
    'scheduled_time', 'location_or_link', 'instructions', 'notes',
    'contact_person', 'contact_phone', 'status', 'proposed_slots',
    'reschedule_notes', 'reminders_sent', 'created_at', 'updated_at',
  ]),
  lra_events: new Set([
    'id', 'company_name', 'company_origin', 'industry', 'letter_of_intent_status',
    'letter_of_intent_date', 'mayors_approval_verified', 'mayors_permit_no',
    'event_title', 'event_date', 'event_venue', 'target_positions',
    'total_vacancies', 'target_applicant_types', 'willingness_to_relocate_required',
    'status', 'announcement_published', 'registered_applicants_count',
    'hots_count', 'interviews_conducted_count', 'notes', 'nominated_candidate_ids',
    'nominated_candidates', 'event_name', 'start_date', 'end_date', 'venue',
    'vacancies', 'total_slots_available', 'target_applicant_type',
    'coordinator_name', 'coordinator_contact', 'has_letter_of_intent',
    'has_mayors_permit', 'has_dole_registration', 'is_dmw_poea_licensed',
    'is_publicly_announced', 'remarks', 'hots_applicants_count',
    'created_at', 'updated_at',
  ]),
  peso_referral_slips: new Set([
    'id', 'referral_number', 'slip_number', 'date_issued', 'valid_until',
    'job_seeker_id', 'job_seeker_name', 'job_seeker_contact', 'job_seeker_address',
    'educational_attainment', 'education_category', 'trade_certifications',
    'geographic_mobility', 'job_post_id', 'job_title', 'employer_id',
    'employer_name', 'employer_address', 'authorized_contact_person',
    'authorized_contact_number', 'matching_score', 'matching_tier',
    'decision_tree_rationale', 'interview_date', 'interview_venue',
    'issued_by_officer_name', 'issued_by_officer_position', 'status', 'remarks',
    'created_at', 'updated_at',
  ]),
  notifications: new Set([
    'id', 'recipient_id', 'recipient_role', 'title', 'message', 'type',
    'read', 'link', 'created_at',
  ]),
  audit_logs: new Set([
    'id', 'user_id', 'user_name', 'user_role', 'action', 'entity',
    'entity_id', 'details', 'timestamp',
  ]),
  system_announcements: new Set([
    'id', 'title', 'content', 'target_role', 'date_posted', 'is_important', 'created_at',
  ]),
  job_alert_subscriptions: new Set([
    'id', 'user_id', 'title', 'keywords', 'categories', 'municipalities',
    'employment_types', 'min_salary', 'is_email_alert_enabled',
    'is_toast_alert_enabled', 'is_active', 'created_at',
  ]),
};

function sanitizeSnakeRowForTable(
  table: SupabaseTableName,
  snakeRow: Record<string, any>,
  isPartialUpdate = false
): Record<string, any> {
  const allowed = TABLE_ALLOWED_COLUMNS[table];
  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(snakeRow)) {
    if (value === undefined) continue;
    if (allowed && !allowed.has(key)) continue;
    cleaned[key] = value;
  }

  // Normalize field formats / required NOT NULL defaults for full upserts
  if (table === SUPABASE_TABLES.EMPLOYERS && !isPartialUpdate) {
    cleaned.company_name = cleaned.company_name ?? '';
    cleaned.representative_name = cleaned.representative_name ?? '';
    cleaned.contact_number = cleaned.contact_number ?? '';
    cleaned.email = cleaned.email ?? '';
    cleaned.address = cleaned.address ?? '';
    cleaned.municipality = cleaned.municipality || 'Roxas';
    cleaned.industry = cleaned.industry ?? '';
  }

  if (table === SUPABASE_TABLES.JOB_SEEKERS && !isPartialUpdate) {
    cleaned.first_name = cleaned.first_name ?? '';
    cleaned.last_name = cleaned.last_name ?? '';
    cleaned.email = cleaned.email ?? '';
    cleaned.contact_number = cleaned.contact_number ?? '';
    cleaned.address = cleaned.address ?? '';
    cleaned.municipality = cleaned.municipality || 'Roxas';
    cleaned.educational_attainment = cleaned.educational_attainment ?? '';
    cleaned.primary_degree = cleaned.primary_degree ?? '';
  }

  if (table === SUPABASE_TABLES.JOB_POSTS) {
    if (cleaned.degree_importance !== undefined && typeof cleaned.degree_importance !== 'string') {
      cleaned.degree_importance = String(cleaned.degree_importance);
    }
    if (!isPartialUpdate) {
      cleaned.company_municipality = cleaned.company_municipality || cleaned.municipality || 'Roxas';
      cleaned.municipality = cleaned.municipality || 'Roxas';
      cleaned.work_location = cleaned.work_location || `${cleaned.municipality}, Oriental Mindoro`;
      cleaned.min_educational_attainment = cleaned.min_educational_attainment ?? '';
      cleaned.preferred_degree = cleaned.preferred_degree ?? '';
      cleaned.posted_date = cleaned.posted_date || new Date().toISOString().split('T')[0];
    }
  }

  if (table === SUPABASE_TABLES.APPLICATIONS && !isPartialUpdate) {
    cleaned.applied_date = cleaned.applied_date || new Date().toISOString().split('T')[0];
    cleaned.match_result = cleaned.match_result || {
      job_id: cleaned.job_id,
      job_seeker_id: cleaned.job_seeker_id,
      overall_match: cleaned.match_score ?? 0,
      outcome: cleaned.decision_tree_outcome || 'QUALIFIED',
    };
  }

  if (table === SUPABASE_TABLES.INVITATIONS && !isPartialUpdate) {
    cleaned.sent_at = cleaned.sent_at || cleaned.created_at || new Date().toISOString();
    cleaned.match_score = cleaned.match_score ?? 0;
  }

  return cleaned;
}

function extractMissingColumnFromPostgrestError(errorMessage?: string): string | null {
  if (!errorMessage) return null;
  const schemaCacheMatch = errorMessage.match(/Could not find the '([^']+)' column/i);
  if (schemaCacheMatch?.[1]) return schemaCacheMatch[1];
  const pgColumnMatch = errorMessage.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
  if (pgColumnMatch?.[1]) return pgColumnMatch[1];
  return null;
}

const EMPLOYER_PROFILE_ALLOWED_KEYS = new Set([
  'id',
  'userId',
  'companyName',
  'representativeName',
  'contactNumber',
  'email',
  'address',
  'municipality',
  'barangay',
  'industry',
  'companyDescription',
  'description',
  'website',
  'logoUrl',
  'status',
  'isProfileCompleted',
  'profileSetupCompletedAt',
  'establishmentType',
  'authorizedBranchManager',
  'hrContactPerson',
  'hrContactNumber',
  'branchLocation',
  'mayorsPermitFile',
  'dtiSecFile',
  'dtiSecRegistration',
  'sanitaryPermitFile',
  'letterOfIntentFile',
  'aitrFile',
  'sedulaFile',
  'barangayClearanceFile',
  'environmentCertFile',
  'zoningClearanceFile',
  'buildingPermitFile',
  'tourismClearanceFile',
  'paymentReceiptFile',
  'fireSafetyFile',
  'businessPermitNo',
  'businessPermitFile',
  'bir2303No',
  'bir2303File',
  'documentUrl',
  'documents',
  'submittedRequirements',
  'requirementsSubmitted',
  'complianceRemarks',
  'verificationNotes',
  'accreditationSubmittedAt',
  'dataPrivacyConsent',
  'createdAt',
  'updatedAt',
]);

const JOB_POST_ALLOWED_KEYS = new Set([
  'id',
  'employerId',
  'companyName',
  'companyLogo',
  'companyMunicipality',
  'companyVerified',
  'title',
  'category',
  'subCategory',
  'industry',
  'description',
  'responsibilities',
  'employmentType',
  'workSetup',
  'workSchedule',
  'workLocation',
  'municipality',
  'barangay',
  'vacanciesCount',
  'salaryRange',
  'minSalary',
  'maxSalary',
  'paySchedule',
  'isSalaryNegotiable',
  'isUrgent',
  'applicationDeadline',
  'postedDate',
  'status',
  'reviewNotes',
  'complianceRemarks',
  'targetApplicantType',
  'deploymentLocationType',
  'lraEventId',
  'minEducationalAttainment',
  'requiredEducationLevel',
  'acceptedEducationLevels',
  'preferredDegree',
  'preferredCourses',
  'preferredTesdaQualifications',
  'anyCourseAllowed',
  'degreeImportance',
  'careerLevel',
  'requiredSkills',
  'preferredSkills',
  'minExperienceYears',
  'openToFreshGraduates',
  'experienceImportance',
  'requiredLicenses',
  'requiredCertifications',
  'skills',
  'evaluatedSkills',
  'technicalSkills',
  'softSkills',
  'matchWeights',
  'benefits',
  'otherQualifications',
  'requirements',
  'createdAt',
  'updatedAt',
]);

const INTERVIEW_ALLOWED_KEYS = new Set([
  'id',
  'applicationId',
  'jobId',
  'jobTitle',
  'employerId',
  'companyName',
  'jobSeekerId',
  'applicantName',
  'interviewType',
  'date',
  'time',
  'locationOrLink',
  'instructions',
  'contactPerson',
  'contactPhone',
  'status',
  'proposedSlots',
  'rescheduleNotes',
  'remindersSent',
  'createdAt',
  'updatedAt',
]);

const LRA_EVENT_ALLOWED_KEYS = new Set([
  'id',
  'companyName',
  'companyOrigin',
  'industry',
  'letterOfIntentStatus',
  'letterOfIntentDate',
  'mayorsApprovalVerified',
  'mayorsPermitNo',
  'eventTitle',
  'eventDate',
  'eventVenue',
  'targetPositions',
  'totalVacancies',
  'targetApplicantTypes',
  'willingnessToRelocateRequired',
  'status',
  'announcementPublished',
  'registeredApplicantsCount',
  'hotsCount',
  'interviewsConductedCount',
  'notes',
  'nominatedCandidateIds',
  'nominatedCandidates',
  'eventName',
  'startDate',
  'endDate',
  'venue',
  'vacancies',
  'totalSlotsAvailable',
  'targetApplicantType',
  'coordinatorName',
  'coordinatorContact',
  'hasLetterOfIntent',
  'hasMayorsPermit',
  'hasDoleRegistration',
  'isDmwPoeaLicensed',
  'isPubliclyAnnounced',
  'remarks',
  'hotsApplicantsCount',
  'createdAt',
  'updatedAt',
]);

const REFERRAL_SLIP_ALLOWED_KEYS = new Set([
  'id',
  'referralNumber',
  'slipNumber',
  'dateIssued',
  'validUntil',
  'jobSeekerId',
  'jobSeekerName',
  'jobSeekerContact',
  'jobSeekerAddress',
  'educationalAttainment',
  'educationCategory',
  'tradeCertifications',
  'geographicMobility',
  'jobPostId',
  'jobTitle',
  'employerId',
  'employerName',
  'employerAddress',
  'authorizedContactPerson',
  'authorizedContactNumber',
  'matchingScore',
  'matchingTier',
  'decisionTreeRationale',
  'interviewDate',
  'interviewVenue',
  'issuedByOfficerName',
  'issuedByOfficerPosition',
  'status',
  'remarks',
  'createdAt',
  'updatedAt',
]);

const VALID_EMPLOYER_STATUSES = new Set([
  'incomplete',
  'pending_verification',
  'pending',
  'verified',
  'for_compliance',
  'rejected',
  'suspended',
]);

const VALID_JOB_STATUSES = new Set([
  'active',
  'closed',
  'pending_approval',
  'for_compliance',
  'rejected',
  'archived',
]);

const VALID_INTERVIEW_STATUSES = new Set([
  'scheduled',
  'rescheduled',
  'accepted',
  'reschedule_requested',
  'declined',
  'completed',
  'cancelled',
]);

const VALID_LRA_STATUSES = new Set([
  'pending_review',
  'approved',
  'scheduled',
  'ongoing',
  'completed',
  'cancelled',
]);

const VALID_LOI_STATUSES = new Set([
  'received',
  'under_review',
  'approved',
  'rejected',
]);

const VALID_REFERRAL_SLIP_STATUSES = new Set([
  'issued',
  'presented_to_employer',
  'interview_scheduled',
  'interviewed',
  'under_review',
  'hired',
  'hired_on_the_spot',
  'not_hired',
  'declined',
  'expired',
]);

function pickAllowedFields(source: Record<string, any>, allowedKeys: Set<string>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(source)) {
    if (allowedKeys.has(key) && value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Strips frontend-only keys and UI aliases so payloads align with PostgreSQL columns and CHECK constraints.
 */
export function sanitizeForTable<T>(table: SupabaseTableName, record: T): T {
  if (!record || typeof record !== 'object') return record;
  const raw = record as Record<string, any>;

  if (table === SUPABASE_TABLES.USERS) {
    const { password: _password, ...rest } = raw;
    return rest as T;
  }

  if (table === SUPABASE_TABLES.EMPLOYERS) {
    const normalized: Record<string, any> = { ...raw };
    if ('status' in normalized && !VALID_EMPLOYER_STATUSES.has(normalized.status)) {
      normalized.status = 'pending';
    }
    return pickAllowedFields(normalized, EMPLOYER_PROFILE_ALLOWED_KEYS) as T;
  }

  if (table === SUPABASE_TABLES.JOB_POSTS) {
    const normalized: Record<string, any> = { ...raw };
    if (normalized.subCategory === undefined && normalized.department !== undefined) {
      normalized.subCategory = normalized.department;
    }
    if (normalized.vacanciesCount === undefined) {
      normalized.vacanciesCount = normalized.vacancies ?? normalized.positionsAvailable;
    }
    if (normalized.applicationDeadline === undefined && normalized.deadline !== undefined) {
      normalized.applicationDeadline = normalized.deadline;
    }
    if (normalized.paySchedule === undefined && normalized.payFrequency !== undefined) {
      normalized.paySchedule = normalized.payFrequency;
    }
    if (normalized.isSalaryNegotiable === undefined && normalized.salaryNegotiable !== undefined) {
      normalized.isSalaryNegotiable = normalized.salaryNegotiable;
    }
    if (normalized.careerLevel === undefined && normalized.experienceLevel !== undefined) {
      normalized.careerLevel = normalized.experienceLevel;
    }
    if (normalized.requiredSkills === undefined && Array.isArray(normalized.skillsRequired)) {
      normalized.requiredSkills = normalized.skillsRequired;
    }
    if ('status' in normalized && !VALID_JOB_STATUSES.has(normalized.status)) {
      normalized.status = normalized.status === 'paused' ? 'archived' : 'pending_approval';
    }
    return pickAllowedFields(normalized, JOB_POST_ALLOWED_KEYS) as T;
  }

  if (table === SUPABASE_TABLES.INTERVIEWS) {
    const normalized: Record<string, any> = { ...raw };
    if (normalized.jobId === undefined && normalized.vacancyId !== undefined) {
      normalized.jobId = normalized.vacancyId;
    }
    if (normalized.jobSeekerId === undefined && normalized.seekerId !== undefined) {
      normalized.jobSeekerId = normalized.seekerId;
    }
    if (normalized.interviewType === undefined && normalized.format !== undefined) {
      normalized.interviewType = normalized.format;
    }
    if (normalized.instructions === undefined && normalized.notes !== undefined) {
      normalized.instructions = normalized.notes;
    }
    if ('status' in normalized && !VALID_INTERVIEW_STATUSES.has(normalized.status)) {
      normalized.status = 'scheduled';
    }
    return pickAllowedFields(normalized, INTERVIEW_ALLOWED_KEYS) as T;
  }

  if (table === SUPABASE_TABLES.LRA_EVENTS) {
    const normalized: Record<string, any> = { ...raw };
    if ('status' in normalized && !VALID_LRA_STATUSES.has(normalized.status)) {
      normalized.status = 'pending_review';
    }
    if ('letterOfIntentStatus' in normalized && !VALID_LOI_STATUSES.has(normalized.letterOfIntentStatus)) {
      normalized.letterOfIntentStatus = 'received';
    }
    return pickAllowedFields(normalized, LRA_EVENT_ALLOWED_KEYS) as T;
  }

  if (table === SUPABASE_TABLES.REFERRAL_SLIPS) {
    const normalized: Record<string, any> = { ...raw };
    if ('status' in normalized && !VALID_REFERRAL_SLIP_STATUSES.has(normalized.status)) {
      normalized.status = 'issued';
    }
    return pickAllowedFields(normalized, REFERRAL_SLIP_ALLOWED_KEYS) as T;
  }

  return record;
}

async function upsertSingleWithSchemaFallback<T extends { id: string }>(
  table: SupabaseTableName,
  record: T
): Promise<{ data: T | null; error?: string; strippedColumns?: string[] }> {
  let payload = sanitizeSnakeRowForTable(
    table,
    toSnakeCase<Record<string, any>>(sanitizeForTable(table, record)),
    false
  );
  const strippedColumns: string[] = [];

  for (let attempt = 0; attempt < 10; attempt++) {
    const { data, error } = await supabase
      .from(table)
      .upsert(payload, { onConflict: 'id' })
      .select()
      .maybeSingle();

    if (!error) {
      return { data: data ? toCamelCase<T>(data) : record, strippedColumns };
    }

    const missingCol = extractMissingColumnFromPostgrestError(error.message);
    if (missingCol && Object.prototype.hasOwnProperty.call(payload, missingCol)) {
      strippedColumns.push(missingCol);
      const { [missingCol]: _removed, ...rest } = payload;
      payload = rest;
      continue;
    }

    if (
      table === SUPABASE_TABLES.EMPLOYERS &&
      payload.status === 'incomplete' &&
      /employer_profiles_status_check|row-level security|check constraint/i.test(error.message)
    ) {
      payload = { ...payload, status: 'pending' };
      continue;
    }

    return { data: null, error: error.message, strippedColumns };
  }

  return { data: null, error: `Too many missing columns in table ${table}. Please run the latest SQL migration.`, strippedColumns };
}

/**
 * Upserts (inserts or updates on conflict of id) a record in Supabase.
 */
export async function saveRecord<T extends { id: string }>(table: SupabaseTableName, record: T): Promise<T | null> {
  if (!isSupabaseConfigured()) return record;

  try {
    const res = await upsertSingleWithSchemaFallback(table, record);
    if (res.strippedColumns && res.strippedColumns.length > 0) {
      console.warn(
        `[Supabase] Saved to ${table} after omitting unmigrated columns (${res.strippedColumns.join(', ')}). Run migration 20261205000001_sync_all_ehanap_fields.sql in Supabase SQL Editor.`
      );
    }
    if (res.error) {
      console.warn(`[Supabase] Error saving record to ${table}:`, res.error);
      return null;
    }
    return res.data;
  } catch (err) {
    console.warn(`[Supabase] Exception in saveRecord for ${table}:`, err);
    return null;
  }
}

/**
 * Batch upserts (inserts or updates on conflict of id) multiple records in Supabase.
 */
export async function saveRecords<T extends { id: string }>(table: SupabaseTableName, records: T[]): Promise<T[]> {
  if (!records || records.length === 0) return [];
  if (!isSupabaseConfigured()) return records;

  try {
    let dedupedById = Array.from(
      new Map<string, Record<string, any>>(
        records.map((record) => [
          record.id,
          sanitizeSnakeRowForTable(
            table,
            toSnakeCase<Record<string, any>>(sanitizeForTable(table, record)),
            false
          ),
        ])
      ).values()
    );

    const strippedColumns: string[] = [];
    for (let attempt = 0; attempt < 10; attempt++) {
      const { data, error } = await supabase
        .from(table)
        .upsert(dedupedById, { onConflict: 'id' })
        .select();

      if (!error) {
        if (strippedColumns.length > 0) {
          console.warn(
            `[Supabase] Batch saved to ${table} after omitting unmigrated columns (${strippedColumns.join(', ')}). Run migration 20261205000001_sync_all_ehanap_fields.sql.`
          );
        }
        return (data || []).map((row) => toCamelCase<T>(row));
      }

      const missingCol = extractMissingColumnFromPostgrestError(error.message);
      if (missingCol) {
        strippedColumns.push(missingCol);
        dedupedById = dedupedById.map((row) => {
          const { [missingCol]: _removed, ...rest } = row;
          return rest;
        });
        continue;
      }

      console.warn(`[Supabase] Error batch saving records to ${table}:`, error.message, error.details);
      return [];
    }

    return [];
  } catch (err) {
    console.warn(`[Supabase] Exception in saveRecords for ${table}:`, err);
    return [];
  }
}

/**
 * Updates specific fields on an existing record.
 */
export async function updateRecord(
  table: SupabaseTableName,
  id: string,
  updates: Record<string, any>
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  try {
    let snakeUpdates = sanitizeSnakeRowForTable(
      table,
      toSnakeCase<Record<string, any>>(sanitizeForTable(table, updates)),
      true
    );
    if (Object.keys(snakeUpdates).length === 0) return true;

    for (let attempt = 0; attempt < 8; attempt++) {
      const { error } = await supabase.from(table).update(snakeUpdates).eq('id', id);
      if (!error) return true;

      const missingCol = extractMissingColumnFromPostgrestError(error.message);
      if (missingCol && Object.prototype.hasOwnProperty.call(snakeUpdates, missingCol)) {
        const { [missingCol]: _removed, ...rest } = snakeUpdates;
        snakeUpdates = rest;
        if (Object.keys(snakeUpdates).length === 0) return true;
        continue;
      }

      console.warn(`[Supabase] Error updating record in ${table} (${id}):`, error.message);
      return false;
    }
    return false;
  } catch (err) {
    console.warn(`[Supabase] Exception in updateRecord for ${table} (${id}):`, err);
    return false;
  }
}

/**
 * Deletes a record by primary key ID.
 */
export async function deleteRecord(table: SupabaseTableName, id: string): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  try {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      console.warn(`[Supabase] Error deleting record in ${table} (${id}):`, error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn(`[Supabase] Exception in deleteRecord for ${table} (${id}):`, err);
    return false;
  }
}

/**
 * Subscribes to real-time changes on a specified Supabase table.
 * Fetches the initial snapshot, emits it, and subsequently applies real-time row mutations.
 */
export function subscribeToSupabaseTable<T extends { id: string }>(
  table: SupabaseTableName,
  onData: (data: T[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  let isSubscribed = true;
  let localCache: T[] = [];

  // Initial fetch
  fetchAll<T>(table)
    .then((initialData) => {
      if (isSubscribed) {
        localCache = initialData;
        onData(localCache);
      }
    })
    .catch((err) => {
      if (onError) onError(err);
    });

  // Subscribe to postgres_changes
  const channel = supabase
    .channel(`realtime_${table}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: table,
      },
      (payload) => {
        if (!isSubscribed) return;

        const eventType = payload.eventType;
        const newRow = payload.new ? toCamelCase<T>(payload.new) : null;
        const oldRow = payload.old ? toCamelCase<T>(payload.old) : null;

        if (eventType === 'INSERT' && newRow) {
          const index = localCache.findIndex((item) => item.id === newRow.id);
          if (index >= 0) {
            localCache[index] = newRow;
          } else {
            localCache = [...localCache, newRow];
          }
          onData(localCache);
        } else if (eventType === 'UPDATE' && newRow) {
          localCache = localCache.map((item) => (item.id === newRow.id ? { ...item, ...newRow } : item));
          onData(localCache);
        } else if (eventType === 'DELETE' && oldRow) {
          localCache = localCache.filter((item) => item.id !== oldRow.id);
          onData(localCache);
        }
      }
    )
    .subscribe((status, err) => {
      if (err && onError) {
        onError(new Error(`Realtime subscription error for ${table}: ${err.message}`));
      }
    });

  return () => {
    isSubscribed = false;
    supabase.removeChannel(channel).catch(() => {});
  };
}

/**
 * Clean-slate mode: does not auto-seed hardcoded demo accounts.
 */
export async function ensureAdminAccountExistsInSupabase(): Promise<boolean> {
  return true;
}

/**
 * Clean-slate mode: does not auto-seed demo accounts; all records are created dynamically.
 */
export async function ensureDemoAccountsExistInSupabase(): Promise<boolean> {
  return true;
}

/**
 * Clean-slate mode: no demo data is seeded.
 */
export async function seedDemoDataToSupabase(): Promise<boolean> {
  return true;
}

/**
 * Purges all records and resets the Supabase database to a clean zero-data initial state.
 */
export async function resetSupabaseDatabase(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;

  try {
    const tablesToClean: SupabaseTableName[] = [
      SUPABASE_TABLES.AUDIT_LOGS,
      SUPABASE_TABLES.NOTIFICATIONS,
      SUPABASE_TABLES.INTERVIEWS,
      SUPABASE_TABLES.INVITATIONS,
      SUPABASE_TABLES.CANDIDATE_MATCHES,
      SUPABASE_TABLES.APPLICATIONS,
      SUPABASE_TABLES.REFERRAL_SLIPS,
      SUPABASE_TABLES.JOB_POSTS,
      SUPABASE_TABLES.JOB_SEEKERS,
      SUPABASE_TABLES.EMPLOYERS,
      SUPABASE_TABLES.LRA_EVENTS,
      SUPABASE_TABLES.ANNOUNCEMENTS,
      SUPABASE_TABLES.JOB_SUBSCRIPTIONS,
      SUPABASE_TABLES.USERS,
    ];

    for (const table of tablesToClean) {
      const { error } = await supabase.from(table).delete().neq('id', '');
      if (error) {
        console.warn(`[Supabase] Error cleaning ${table}:`, error.message);
      }
    }

    return true;
  } catch (error) {
    console.warn('[Supabase] Error resetting database:', error);
    return false;
  }
}

/**
 * Supabase Auth: Register new user with email and password
 */
export async function signUpWithSupabase(
  email: string,
  password?: string,
  metadata?: Record<string, any>
): Promise<{ success: boolean; user?: any; session?: any; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      success: true,
      user: { id: `offline-${Date.now()}`, email, user_metadata: metadata },
      session: null,
    };
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: password || 'eHANAP@2026',
      options: {
        data: metadata || {},
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      user: data.user,
      session: data.session,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Supabase authentication failed.' };
  }
}

/**
 * Supabase Auth: Sign in user with email and password
 */
export async function signInWithSupabase(
  email: string,
  password?: string
): Promise<{ success: boolean; user?: any; session?: any; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      success: true,
      user: { id: `offline-${Date.now()}`, email },
      session: null,
    };
  }

  if (!password) {
    return { success: false, error: 'Password is required.' };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      user: data.user,
      session: data.session,
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Supabase login failed.' };
  }
}

/**
 * Supabase Auth: Sign out active user
 */
export async function signOutWithSupabase(): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true };
  }

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Supabase logout failed.' };
  }
}

/**
 * Supabase Auth: Retrieve active session
 */
export async function getSupabaseSession(): Promise<any | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return null;
    return data.session;
  } catch {
    return null;
  }
}

/**
 * Supabase Auth: Retrieve active user
 */
export async function getSupabaseUser(): Promise<any | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

/**
 * Supabase Auth: Subscribe to auth state changes
 */
export function onSupabaseAuthStateChange(
  callback: (event: string, session: any | null) => void
): { unsubscribe: () => void } {
  if (!isSupabaseConfigured()) {
    return { unsubscribe: () => {} };
  }

  try {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return {
      unsubscribe: () => {
        data.subscription.unsubscribe();
      },
    };
  } catch {
    return { unsubscribe: () => {} };
  }
}

/**
 * Supabase Auth: Sign in or register via OAuth provider (Google)
 */
export async function signInWithSupabaseOAuth(
  provider: 'google' = 'google',
  options?: { redirectTo?: string; queryParams?: Record<string, string> }
): Promise<{ success: boolean; data?: any; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      success: true,
      data: {
        provider,
        url: null,
        user: {
          id: `offline-oauth-${Date.now()}`,
          email: 'google.user@example.com',
          user_metadata: {
            full_name: 'Google User',
            avatar_url: '',
          },
        },
      },
    };
  }

  try {
    const redirectTo = options?.redirectTo || (typeof window !== 'undefined' ? window.location.origin : undefined);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        ...(options?.queryParams ? { queryParams: options.queryParams } : {}),
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Supabase OAuth authentication failed.' };
  }
}

export const RESUME_STORAGE_BUCKET = 'resume-assets';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a Job Seeker's 2x2 resume ID photo (PNG, JPG, WEBP) to Supabase Storage
 * (`resume-assets` bucket) and returns its public URL, falling back gracefully to an
 * embedded Data URL if offline or if Storage bucket policies block direct uploads.
 */
export async function uploadResumeIdPhotoToSupabase(
  ownerId: string,
  file: File
): Promise<{ success: boolean; url?: string; storageMode?: 'supabase' | 'inline'; error?: string }> {
  const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
  const lowerName = (file.name || '').toLowerCase();
  const hasAllowedExt = /\.(png|jpe?g|webp)$/i.test(lowerName);

  if (!allowedTypes.has(file.type.toLowerCase()) && !hasAllowedExt) {
    return { success: false, error: 'Please upload a PNG, JPG, or WEBP image for your 2x2 ID photo.' };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { success: false, error: 'Image must be 5 MB or smaller.' };
  }

  if (isSupabaseConfigured()) {
    try {
      const ext = (lowerName.split('.').pop() || 'png').replace(/[^a-z0-9]/g, '') || 'png';
      const safeOwner = (ownerId || 'seeker').replace(/[^a-zA-Z0-9_-]/g, '_');
      const objectPath = `id-photos/${safeOwner}/id-2x2-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(RESUME_STORAGE_BUCKET)
        .upload(objectPath, file, {
          upsert: true,
          contentType: file.type || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        });

      if (!uploadErr) {
        const { data: pub } = supabase.storage
          .from(RESUME_STORAGE_BUCKET)
          .getPublicUrl(objectPath);
        if (pub?.publicUrl) {
          return { success: true, url: pub.publicUrl, storageMode: 'supabase' };
        }
      } else {
        console.warn('[Supabase Storage] 2x2 photo upload fell back to inline storage:', uploadErr.message);
      }
    } catch (err) {
      console.warn('[Supabase Storage] 2x2 photo upload exception, using inline fallback:', err);
    }
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    return { success: true, url: dataUrl, storageMode: 'inline' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Unable to process the selected image.' };
  }
}

export interface TableSyncSummary {
  table: SupabaseTableName;
  localCount: number;
  syncedCount: number;
  strippedColumns?: string[];
  error?: string;
}

export interface LocalToSupabaseSyncResult {
  success: boolean;
  configured: boolean;
  connected: boolean;
  totalLocal: number;
  totalSynced: number;
  perTable: Record<string, TableSyncSummary>;
  errors: string[];
  requiresAuthHint: boolean;
  requiresMigrationHint: boolean;
  syncedAt: string;
}

export interface LocalSyncSnapshotInput {
  users?: User[];
  employers?: EmployerProfile[];
  jobSeekers?: JobSeekerProfile[];
  jobPosts?: JobPost[];
  applications?: Application[];
  candidateMatches?: CandidateMatch[];
  invitations?: CandidateInvitation[];
  interviews?: Interview[];
  lraEvents?: LocalRecruitmentActivity[];
  referralSlips?: PesoReferralSlip[];
  notifications?: NotificationItem[];
  auditLogs?: AuditLog[];
  announcements?: SystemAnnouncement[];
  jobSubscriptions?: JobAlertSubscription[];
  bookmarks?: string[];
  activeSeekerId?: string | null;
}

function mergeById<T extends { id: string }>(...lists: Array<T[] | undefined>): T[] {
  const map = new Map<string, T>();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of storageAdapter.filterOutLegacyDemoRecords(list)) {
      if (item && typeof item === 'object' && item.id) {
        const existing = map.get(item.id);
        map.set(item.id, existing ? { ...existing, ...item } : item);
      }
    }
  }
  return Array.from(map.values());
}

async function syncTableRecords<T extends { id: string }>(
  table: SupabaseTableName,
  records: T[]
): Promise<TableSyncSummary> {
  const cleanRecords = mergeById(records);
  if (cleanRecords.length === 0) {
    return { table, localCount: 0, syncedCount: 0 };
  }

  let dedupedRows = cleanRecords.map((record) =>
    sanitizeSnakeRowForTable(
      table,
      toSnakeCase<Record<string, any>>(sanitizeForTable(table, record)),
      false
    )
  );
  const strippedColumns: string[] = [];

  // Attempt fast batch upsert first (with missing-column schema fallback)
  for (let attempt = 0; attempt < 10; attempt++) {
    const { data, error } = await supabase
      .from(table)
      .upsert(dedupedRows, { onConflict: 'id' })
      .select('id');

    if (!error) {
      return {
        table,
        localCount: cleanRecords.length,
        syncedCount: data ? data.length : cleanRecords.length,
        strippedColumns: strippedColumns.length > 0 ? strippedColumns : undefined,
      };
    }

    const missingCol = extractMissingColumnFromPostgrestError(error.message);
    if (missingCol) {
      strippedColumns.push(missingCol);
      dedupedRows = dedupedRows.map((row) => {
        const { [missingCol]: _removed, ...rest } = row;
        return rest;
      });
      continue;
    }

    // If batch fails (e.g., table missing, partial RLS scope, or single invalid row),
    // try per-record upsert so every authorized/valid record still persists.
    if (/relation .* does not exist|Could not find the table/i.test(error.message)) {
      return {
        table,
        localCount: cleanRecords.length,
        syncedCount: 0,
        strippedColumns: strippedColumns.length > 0 ? strippedColumns : undefined,
        error: error.message,
      };
    }

    let syncedCount = 0;
    let firstError = error.message;
    const perRowStripped = new Set<string>(strippedColumns);

    for (const rec of cleanRecords) {
      const singleRes = await upsertSingleWithSchemaFallback(table, rec);
      if (singleRes.strippedColumns) {
        singleRes.strippedColumns.forEach((col) => perRowStripped.add(col));
      }
      if (singleRes.data && !singleRes.error) {
        syncedCount += 1;
      } else if (singleRes.error && !firstError) {
        firstError = singleRes.error;
      }
    }

    return {
      table,
      localCount: cleanRecords.length,
      syncedCount,
      strippedColumns: perRowStripped.size > 0 ? Array.from(perRowStripped) : undefined,
      error: syncedCount < cleanRecords.length ? firstError : undefined,
    };
  }

  return {
    table,
    localCount: cleanRecords.length,
    syncedCount: 0,
    strippedColumns: strippedColumns.length > 0 ? strippedColumns : undefined,
    error: `Schema mismatch on ${table}. Please run migration 20261205000001_sync_all_ehanap_fields.sql.`,
  };
}

/**
 * Reads all persisted eHANAP collections from browser localStorage (merged with optional
 * live in-memory React state) and upserts them into Supabase in strict foreign-key order.
 */
export async function syncAllLocalStorageToSupabase(
  options?: { snapshot?: LocalSyncSnapshotInput }
): Promise<LocalToSupabaseSyncResult> {
  const syncedAt = new Date().toISOString();
  const perTable: Record<string, TableSyncSummary> = {};
  const errors: string[] = [];

  if (!isSupabaseConfigured()) {
    return {
      success: false,
      configured: false,
      connected: false,
      totalLocal: 0,
      totalSynced: 0,
      perTable,
      errors: ['Supabase credentials (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) are not configured.'],
      requiresAuthHint: false,
      requiresMigrationHint: false,
      syncedAt,
    };
  }

  const conn = await testSupabaseConnection();
  if (!conn.connected) {
    return {
      success: false,
      configured: true,
      connected: false,
      totalLocal: 0,
      totalSynced: 0,
      perTable,
      errors: [conn.error || 'Unable to reach Supabase database.'],
      requiresAuthHint: false,
      requiresMigrationHint: false,
      syncedAt,
    };
  }

  const snap = options?.snapshot;

  // Gather and merge localStorage + optional live state snapshot
  const users = mergeById(storageAdapter.getStoredUsers([]), snap?.users).map((u) => {
    const isCompleted = Boolean(
      u.isProfileCompleted ||
        (u.role === 'employer'
          ? storageAdapter.isEmployerCompletedInStorage(u.id) ||
            (u.email && storageAdapter.isEmployerCompletedInStorage(u.email))
          : storageAdapter.isProfileCompletedInStorage(u.id) ||
            (u.email && storageAdapter.isProfileCompletedInStorage(u.email)))
    );
    return { ...u, isProfileCompleted: isCompleted };
  });

  const employers = mergeById(storageAdapter.getStoredEmployers([]), snap?.employers).map((e) => {
    const isCompleted = Boolean(
      e.isProfileCompleted ||
        storageAdapter.isEmployerCompletedInStorage(e.id) ||
        (e.userId && storageAdapter.isEmployerCompletedInStorage(e.userId)) ||
        (e.email && storageAdapter.isEmployerCompletedInStorage(e.email))
    );
    return { ...e, isProfileCompleted: isCompleted };
  });

  const storedBookmarks = Array.from(
    new Set([...storageAdapter.getBookmarks([]), ...(snap?.bookmarks || [])])
  );
  const rawSeekers = mergeById(storageAdapter.getStoredJobSeekers([]), snap?.jobSeekers);
  const jobSeekers = rawSeekers.map((s) => {
    const isCompleted = Boolean(
      s.isProfileCompleted ||
        storageAdapter.isProfileCompletedInStorage(s.id) ||
        (s.userId && storageAdapter.isProfileCompletedInStorage(s.userId)) ||
        (s.email && storageAdapter.isProfileCompletedInStorage(s.email))
    );
    const shouldAttachBookmarks =
      storedBookmarks.length > 0 &&
      (snap?.activeSeekerId ? s.id === snap.activeSeekerId : rawSeekers.length === 1);
    const mergedBookmarks = shouldAttachBookmarks
      ? Array.from(new Set([...(s.bookmarkedJobIds || []), ...storedBookmarks]))
      : s.bookmarkedJobIds;
    return {
      ...s,
      isProfileCompleted: isCompleted,
      ...(mergedBookmarks ? { bookmarkedJobIds: mergedBookmarks } : {}),
    };
  });

  const jobPosts = mergeById(storageAdapter.getStoredJobPosts([]), snap?.jobPosts);
  const applications = mergeById(storageAdapter.getStoredApplications([]), snap?.applications);
  const candidateMatches = mergeById(
    storageAdapter.getStoredCandidateMatches([]),
    snap?.candidateMatches
  );
  const invitations = mergeById(storageAdapter.getStoredInvitations([]), snap?.invitations);
  const interviews = mergeById(storageAdapter.getStoredInterviews([]), snap?.interviews);
  const lraEvents = mergeById(storageAdapter.getStoredLraEvents([]), snap?.lraEvents);
  const referralSlips = mergeById(storageAdapter.getStoredReferralSlips([]), snap?.referralSlips);
  const notifications = mergeById(storageAdapter.getStoredNotifications([]), snap?.notifications);
  const auditLogs = mergeById(storageAdapter.getStoredAuditLogs([]), snap?.auditLogs);
  const announcements = mergeById(storageAdapter.getStoredAnnouncements([]), snap?.announcements);
  const jobSubscriptions = mergeById(snap?.jobSubscriptions);

  // Sync in strict foreign-key dependency order
  const orderedJobs: Array<{ table: SupabaseTableName; records: Array<{ id: string }> }> = [
    { table: SUPABASE_TABLES.USERS, records: users },
    { table: SUPABASE_TABLES.EMPLOYERS, records: employers },
    { table: SUPABASE_TABLES.JOB_SEEKERS, records: jobSeekers },
    { table: SUPABASE_TABLES.JOB_POSTS, records: jobPosts },
    { table: SUPABASE_TABLES.APPLICATIONS, records: applications },
    { table: SUPABASE_TABLES.CANDIDATE_MATCHES, records: candidateMatches },
    { table: SUPABASE_TABLES.INVITATIONS, records: invitations },
    { table: SUPABASE_TABLES.INTERVIEWS, records: interviews },
    { table: SUPABASE_TABLES.LRA_EVENTS, records: lraEvents },
    { table: SUPABASE_TABLES.REFERRAL_SLIPS, records: referralSlips },
    { table: SUPABASE_TABLES.NOTIFICATIONS, records: notifications },
    { table: SUPABASE_TABLES.AUDIT_LOGS, records: auditLogs },
    { table: SUPABASE_TABLES.ANNOUNCEMENTS, records: announcements },
    { table: SUPABASE_TABLES.JOB_SUBSCRIPTIONS, records: jobSubscriptions },
  ];

  let totalLocal = 0;
  let totalSynced = 0;
  let requiresAuthHint = false;
  let requiresMigrationHint = false;

  for (const { table, records } of orderedJobs) {
    const summary = await syncTableRecords(table, records);
    perTable[table] = summary;
    totalLocal += summary.localCount;
    totalSynced += summary.syncedCount;

    if (summary.strippedColumns && summary.strippedColumns.length > 0) {
      requiresMigrationHint = true;
    }
    if (summary.error) {
      errors.push(`${table}: ${summary.error}`);
      if (/row-level security|permission denied|42501/i.test(summary.error)) {
        requiresAuthHint = true;
      }
      if (/does not exist|schema cache|check constraint|violates check/i.test(summary.error)) {
        requiresMigrationHint = true;
      }
    }
  }

  if (totalSynced > 0 || errors.length === 0) {
    storageAdapter.setItem('ehanap_last_supabase_sync_at', syncedAt);
  }

  return {
    success: errors.length === 0,
    configured: true,
    connected: true,
    totalLocal,
    totalSynced,
    perTable,
    errors,
    requiresAuthHint,
    requiresMigrationHint,
    syncedAt,
  };
}

/**
 * Supabase Auth: Send a password recovery email link/token.
 */
export async function resetPasswordWithSupabase(
  email: string,
  redirectTo?: string
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true };
  }

  try {
    const targetRedirect = redirectTo || (typeof window !== 'undefined' ? window.location.origin : undefined);
    const { error } = await supabase.auth.resetPasswordForEmail(
      email,
      targetRedirect ? { redirectTo: targetRedirect } : undefined
    );
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to dispatch password reset email.' };
  }
}

/**
 * Supabase Auth: Update password during an active PASSWORD_RECOVERY session
 * or after verifying an email recovery OTP token.
 */
export async function updatePasswordWithSupabase(
  newPassword: string,
  options?: { email?: string; token?: string }
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { success: true };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session) {
      if (!options?.email || !options?.token) {
        return {
          success: false,
          error: 'No active recovery session. Open the recovery link sent to your email or enter your 6-digit recovery code.',
        };
      }
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: options.email,
        token: options.token,
        type: 'recovery',
      });
      if (verifyError) {
        return { success: false, error: verifyError.message };
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to update password in Supabase Auth.' };
  }
}



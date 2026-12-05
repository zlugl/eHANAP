-- ==============================================================================
-- eHANAP: Schema Alignment & Complete localStorage-to-Supabase Sync Migration
-- Migration: 20261205000001_sync_all_ehanap_fields.sql
-- Description:
--   Aligns PostgreSQL tables, columns, CHECK constraints, RLS policies, and
--   Realtime publications with all client-side domain models persisted in
--   localStorage (including Application Status Tracking, Profile Hub,
--   Employer Verification Documents, Create Job Modal fields, and Scout
--   Candidate Invitations).
-- ==============================================================================

-- Helper: Safely drop any CHECK constraint on a specific table + column
CREATE OR REPLACE FUNCTION public._ehanap_drop_column_checks(target_table TEXT, target_column TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    con_rec RECORD;
BEGIN
    FOR con_rec IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
        WHERE n.nspname = 'public'
          AND t.relname = target_table
          AND a.attname = target_column
          AND c.contype = 'c'
    LOOP
        EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', target_table, con_rec.conname);
    END LOOP;
END;
$$;

-- ==============================================================================
-- 1. EMPLOYER PROFILES — Verification documents JSONB & updated status states
-- ==============================================================================
ALTER TABLE public.employer_profiles
    ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.employer_profiles
    ALTER COLUMN representative_name SET DEFAULT '',
    ALTER COLUMN contact_number SET DEFAULT '',
    ALTER COLUMN address SET DEFAULT '',
    ALTER COLUMN industry SET DEFAULT '';

SELECT public._ehanap_drop_column_checks('employer_profiles', 'status');
ALTER TABLE public.employer_profiles
    ADD CONSTRAINT employer_profiles_status_check
    CHECK (status IN ('incomplete', 'pending_verification', 'pending', 'verified', 'for_compliance', 'rejected', 'suspended'));

-- ==============================================================================
-- 2. SEEKER PROFILES — Profile Hub & public profile fields
-- ==============================================================================
ALTER TABLE public.seeker_profiles
    ADD COLUMN IF NOT EXISTS avatar_url TEXT,
    ADD COLUMN IF NOT EXISTS job_title TEXT,
    ADD COLUMN IF NOT EXISTS preferred_job_title TEXT,
    ADD COLUMN IF NOT EXISTS phone TEXT,
    ADD COLUMN IF NOT EXISTS city_municipality TEXT,
    ADD COLUMN IF NOT EXISTS province TEXT,
    ADD COLUMN IF NOT EXISTS bio TEXT,
    ADD COLUMN IF NOT EXISTS years_of_experience NUMERIC(5,2);

ALTER TABLE public.seeker_profiles
    ALTER COLUMN first_name SET DEFAULT '',
    ALTER COLUMN last_name SET DEFAULT '',
    ALTER COLUMN contact_number SET DEFAULT '',
    ALTER COLUMN address SET DEFAULT '',
    ALTER COLUMN educational_attainment SET DEFAULT '',
    ALTER COLUMN primary_degree SET DEFAULT '';

-- ==============================================================================
-- 3. JOB POSTS — Structured vacancy & matching fields + expanded constraints
-- ==============================================================================
ALTER TABLE public.job_posts
    ADD COLUMN IF NOT EXISTS sub_category TEXT,
    ADD COLUMN IF NOT EXISTS department TEXT,
    ADD COLUMN IF NOT EXISTS work_setup TEXT,
    ADD COLUMN IF NOT EXISTS work_schedule TEXT,
    ADD COLUMN IF NOT EXISTS barangay TEXT,
    ADD COLUMN IF NOT EXISTS vacancies INTEGER,
    ADD COLUMN IF NOT EXISTS positions_available INTEGER,
    ADD COLUMN IF NOT EXISTS min_salary NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS max_salary NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS pay_frequency TEXT,
    ADD COLUMN IF NOT EXISTS pay_schedule TEXT,
    ADD COLUMN IF NOT EXISTS is_salary_negotiable BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS salary_negotiable BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_urgent BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS deadline TEXT,
    ADD COLUMN IF NOT EXISTS required_education_level TEXT,
    ADD COLUMN IF NOT EXISTS accepted_education_levels TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS preferred_courses TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS preferred_tesda_qualifications TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS any_course_allowed BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS degree_weight NUMERIC(5,2),
    ADD COLUMN IF NOT EXISTS career_level TEXT,
    ADD COLUMN IF NOT EXISTS experience_level TEXT,
    ADD COLUMN IF NOT EXISTS open_to_fresh_graduates BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS required_licenses TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS skills JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS evaluated_skills JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS skills_required TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS match_weights JSONB,
    ADD COLUMN IF NOT EXISTS benefits TEXT[] DEFAULT '{}';

ALTER TABLE public.job_posts
    ALTER COLUMN work_location SET DEFAULT '',
    ALTER COLUMN min_educational_attainment SET DEFAULT '',
    ALTER COLUMN preferred_degree SET DEFAULT '';

SELECT public._ehanap_drop_column_checks('job_posts', 'employment_type');
SELECT public._ehanap_drop_column_checks('job_posts', 'degree_importance');
SELECT public._ehanap_drop_column_checks('job_posts', 'status');

ALTER TABLE public.job_posts
    ADD CONSTRAINT job_posts_status_check
    CHECK (status IN ('active', 'closed', 'paused', 'pending_approval', 'for_compliance', 'rejected', 'archived'));

-- ==============================================================================
-- 4. APPLICATIONS — Tracking reference ID, interview/offer payloads, all statuses
-- ==============================================================================
ALTER TABLE public.applications
    ADD COLUMN IF NOT EXISTS reference_id TEXT,
    ADD COLUMN IF NOT EXISTS job_title TEXT,
    ADD COLUMN IF NOT EXISTS interview_details JSONB,
    ADD COLUMN IF NOT EXISTS offer_details JSONB;

CREATE INDEX IF NOT EXISTS idx_applications_reference_id ON public.applications(reference_id);

SELECT public._ehanap_drop_column_checks('applications', 'current_status');
ALTER TABLE public.applications
    ADD CONSTRAINT applications_current_status_check
    CHECK (
        current_status IN (
            'applied', 'submitted', 'received', 'ats_screened', 'under_review', 'reviewed',
            'qualified', 'shortlisted', 'for_interview', 'interview_scheduled',
            'interview_confirmed', 'reschedule_requested', 'interview_completed',
            'for_final_review', 'offer_sent', 'offer_accepted', 'offer_declined',
            'hired', 'rejected', 'not_selected', 'withdrawn'
        )
    );

SELECT public._ehanap_drop_column_checks('applications', 'decision_tree_outcome');
ALTER TABLE public.applications
    ADD CONSTRAINT applications_decision_tree_outcome_check
    CHECK (
        decision_tree_outcome IN (
            'HIGHLY QUALIFIED', 'HIGHLY_QUALIFIED',
            'QUALIFIED',
            'MODERATELY QUALIFIED', 'MODERATELY_QUALIFIED',
            'LOW MATCH', 'LOW_MATCH',
            'NOT QUALIFIED', 'NOT_QUALIFIED'
        )
    );

-- ==============================================================================
-- 5. CANDIDATE MATCHES — Support both spaced and underscore outcome labels
-- ==============================================================================
SELECT public._ehanap_drop_column_checks('candidate_matches', 'outcome');
ALTER TABLE public.candidate_matches
    ADD CONSTRAINT candidate_matches_outcome_check
    CHECK (
        outcome IN (
            'HIGHLY QUALIFIED', 'HIGHLY_QUALIFIED',
            'QUALIFIED',
            'MODERATELY QUALIFIED', 'MODERATELY_QUALIFIED',
            'LOW MATCH', 'LOW_MATCH',
            'NOT QUALIFIED', 'NOT_QUALIFIED'
        )
    );

-- ==============================================================================
-- 6. INTERVIEWS — Extended scheduling aliases, reminders, and 'rescheduled'
-- ==============================================================================
ALTER TABLE public.interviews
    ADD COLUMN IF NOT EXISTS vacancy_id TEXT,
    ADD COLUMN IF NOT EXISTS seeker_id TEXT,
    ADD COLUMN IF NOT EXISTS format TEXT,
    ADD COLUMN IF NOT EXISTS scheduled_date TEXT,
    ADD COLUMN IF NOT EXISTS scheduled_time TEXT,
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS reminders_sent JSONB;

SELECT public._ehanap_drop_column_checks('interviews', 'status');
ALTER TABLE public.interviews
    ADD CONSTRAINT interviews_status_check
    CHECK (status IN ('scheduled', 'rescheduled', 'accepted', 'reschedule_requested', 'declined', 'completed', 'cancelled'));

-- ==============================================================================
-- 7. LRA EVENTS & PESO REFERRAL SLIPS — Expanded workflow statuses
-- ==============================================================================
SELECT public._ehanap_drop_column_checks('lra_events', 'status');
ALTER TABLE public.lra_events
    ADD CONSTRAINT lra_events_status_check
    CHECK (status IN ('pending_review', 'approved', 'scheduled', 'ongoing', 'completed', 'cancelled'));

SELECT public._ehanap_drop_column_checks('peso_referral_slips', 'status');
ALTER TABLE public.peso_referral_slips
    ADD CONSTRAINT peso_referral_slips_status_check
    CHECK (
        status IN (
            'issued', 'presented_to_employer', 'interview_scheduled', 'interviewed',
            'under_review', 'hired', 'hired_on_the_spot', 'not_hired', 'declined', 'expired'
        )
    );

-- ==============================================================================
-- 8. NEW TABLE: CANDIDATE INVITATIONS (Employer Scout Invitations)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.candidate_invitations (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES public.job_posts(id) ON DELETE CASCADE,
    vacancy_id TEXT,
    employer_id TEXT NOT NULL REFERENCES public.employer_profiles(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL,
    job_title TEXT NOT NULL,
    job_seeker_id TEXT NOT NULL REFERENCES public.seeker_profiles(id) ON DELETE CASCADE,
    seeker_id TEXT,
    seeker_name TEXT NOT NULL,
    match_score NUMERIC(5,2) NOT NULL DEFAULT 0,
    message TEXT,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    sent_at TEXT NOT NULL,
    responded_at TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_invitations_job_id ON public.candidate_invitations(job_id);
CREATE INDEX IF NOT EXISTS idx_candidate_invitations_employer_id ON public.candidate_invitations(employer_id);
CREATE INDEX IF NOT EXISTS idx_candidate_invitations_seeker_id ON public.candidate_invitations(job_seeker_id);

DROP TRIGGER IF EXISTS trg_candidate_invitations_updated_at ON public.candidate_invitations;
CREATE TRIGGER trg_candidate_invitations_updated_at
    BEFORE UPDATE ON public.candidate_invitations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 9. UPDATED RLS POLICIES (Employer onboarding statuses, Job pause, Invitations)
-- ==============================================================================
ALTER TABLE public.candidate_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Employers insert own pending or admin" ON public.employer_profiles;
CREATE POLICY "Employers insert own pending or admin" ON public.employer_profiles
    FOR INSERT WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND user_id = public.current_app_user_id()
            AND status IN ('incomplete', 'pending', 'pending_verification')
        )
    );

DROP POLICY IF EXISTS "Employers update own non-status or admin" ON public.employer_profiles;
CREATE POLICY "Employers update own non-status or admin" ON public.employer_profiles
    FOR UPDATE USING (
        public.is_peso_admin()
        OR (auth.uid() IS NOT NULL AND user_id = public.current_app_user_id())
    ) WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND user_id = public.current_app_user_id()
            AND (
                status = COALESCE(public.get_employer_status(id), 'pending')
                OR (public.get_employer_status(id) IN ('incomplete', 'for_compliance') AND status IN ('pending', 'pending_verification'))
            )
        )
    );

DROP POLICY IF EXISTS "Job posts update employer non-approve or admin" ON public.job_posts;
CREATE POLICY "Job posts update employer non-approve or admin" ON public.job_posts
    FOR UPDATE USING (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
        )
    ) WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
            AND (
                status = COALESCE(public.get_job_post_status(id), 'pending_approval')
                OR status IN ('paused', 'closed', 'archived')
            )
        )
    );

DROP POLICY IF EXISTS "Candidate invitations select participant or admin" ON public.candidate_invitations;
DROP POLICY IF EXISTS "Candidate invitations insert employer or admin" ON public.candidate_invitations;
DROP POLICY IF EXISTS "Candidate invitations update participant or admin" ON public.candidate_invitations;
DROP POLICY IF EXISTS "Candidate invitations delete employer or admin" ON public.candidate_invitations;

CREATE POLICY "Candidate invitations select participant or admin" ON public.candidate_invitations
    FOR SELECT USING (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND (
                job_seeker_id IN (SELECT id FROM public.seeker_profiles WHERE user_id = public.current_app_user_id())
                OR employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
            )
        )
    );

CREATE POLICY "Candidate invitations insert employer or admin" ON public.candidate_invitations
    FOR INSERT WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
        )
    );

CREATE POLICY "Candidate invitations update participant or admin" ON public.candidate_invitations
    FOR UPDATE USING (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND (
                job_seeker_id IN (SELECT id FROM public.seeker_profiles WHERE user_id = public.current_app_user_id())
                OR employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
            )
        )
    ) WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND (
                job_seeker_id IN (SELECT id FROM public.seeker_profiles WHERE user_id = public.current_app_user_id())
                OR employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
            )
        )
    );

CREATE POLICY "Candidate invitations delete employer or admin" ON public.candidate_invitations
    FOR DELETE USING (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id())
        )
    );

-- ==============================================================================
-- 10. REALTIME PUBLICATION — Add candidate_invitations
-- ==============================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'candidate_invitations'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.candidate_invitations;
        END IF;
    END IF;
END $$;

-- Clean up temporary helper function
DROP FUNCTION IF EXISTS public._ehanap_drop_column_checks(TEXT, TEXT);

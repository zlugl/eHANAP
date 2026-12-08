-- ==============================================================================
-- eHANAP: Enforce Strict Verified-Employer Job Visibility & Posting Gate (RLS)
-- Migration: 20261208000001_enforce_verified_employer_job_rls.sql
-- Description:
--   1. Restricts public & Job Seeker SELECT on public.job_posts strictly to
--      active vacancies owned by LGU/PESO-verified employers.
--   2. Preserves Employer Owner SELECT & UPDATE access on their own pre-posted
--      vacancies while pending verification, and full LGU/PESO Admin visibility.
--   3. Blocks unverified employers from INSERTing new job_posts at the DB layer.
--   4. Automatically synchronizes job_posts.company_verified whenever an
--      employer's verification status changes in employer_profiles.
-- ==============================================================================

ALTER TABLE public.job_posts ENABLE ROW LEVEL SECURITY;

-- Ensure SECURITY DEFINER employer status helper exists
CREATE OR REPLACE FUNCTION public.get_employer_status(emp_id TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT status FROM public.employer_profiles WHERE id = emp_id LIMIT 1;
$$;

-- 1. Strict SELECT policy:
--    - Public visitors (anon) & Job Seekers: active jobs from verified employers ONLY
--    - Employer Owners: own pre-posted & active jobs even while pending verification
--    - LGU / PESO Admins: full visibility across all employers and postings
DROP POLICY IF EXISTS "Public read access to active job posts" ON public.job_posts;
DROP POLICY IF EXISTS "Public read access to active job posts from verified employers" ON public.job_posts;
CREATE POLICY "Public read access to active job posts from verified employers" ON public.job_posts
    FOR SELECT USING (
        (
            status = 'active'
            AND public.get_employer_status(employer_id) = 'verified'
        )
        OR public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (
                SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id()
            )
        )
    );

-- 2. Strict INSERT policy (New-Post Gate):
--    Only LGU/PESO Admins or officially verified employers may create new job_posts
DROP POLICY IF EXISTS "Job posts insert employer pending or admin" ON public.job_posts;
DROP POLICY IF EXISTS "Job posts insert verified employer or admin" ON public.job_posts;
CREATE POLICY "Job posts insert verified employer or admin" ON public.job_posts
    FOR INSERT WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (
                SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id()
            )
            AND public.get_employer_status(employer_id) = 'verified'
        )
    );

-- 3. Employer Owner UPDATE policy:
--    Allows employer owners (including unverified employers with pre-posted vacancies)
--    to edit their own vacancies while preventing self-approval of non-active rows
DROP POLICY IF EXISTS "Job posts update employer non-approve or admin" ON public.job_posts;
CREATE POLICY "Job posts update employer non-approve or admin" ON public.job_posts
    FOR UPDATE USING (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (
                SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id()
            )
        )
    ) WITH CHECK (
        public.is_peso_admin()
        OR (
            auth.uid() IS NOT NULL
            AND employer_id IN (
                SELECT id FROM public.employer_profiles WHERE user_id = public.current_app_user_id()
            )
            AND (
                status = COALESCE(public.get_job_post_status(id), 'pending_approval')
                OR status IN ('closed', 'archived')
            )
        )
    );

-- 4. Keep job_posts.company_verified automatically synchronized with employer_profiles.status
CREATE OR REPLACE FUNCTION public.sync_job_posts_company_verified()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        UPDATE public.job_posts
        SET company_verified = (NEW.status = 'verified')
        WHERE employer_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_job_posts_company_verified ON public.employer_profiles;
CREATE TRIGGER trg_sync_job_posts_company_verified
    AFTER UPDATE OF status ON public.employer_profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_job_posts_company_verified();

-- 5. Align existing job_posts.company_verified flags with current employer_profiles.status
UPDATE public.job_posts j
SET company_verified = (e.status = 'verified')
FROM public.employer_profiles e
WHERE j.employer_id = e.id
  AND j.company_verified IS DISTINCT FROM (e.status = 'verified');

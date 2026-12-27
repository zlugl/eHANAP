-- ============================================================================
-- eHANAP Municipal PESO RBAC, Individual Staff Accounts & Append-Only Audit Logs
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Individual PESO Staff Profiles Table
CREATE TABLE IF NOT EXISTS public.peso_staff_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  role text NOT NULL CHECK (role IN ('peso_head', 'peso_staff')),
  sub_role text NOT NULL CHECK (
    sub_role IN ('super_admin', 'verification_officer', 'intake_staff', 'analyst_viewer')
  ),
  is_active boolean NOT NULL DEFAULT true,
  invited_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_peso_staff_profiles_active
  ON public.peso_staff_profiles (is_active, role, sub_role);

-- 2. Ensure audit_logs supports structured RBAC metadata and is append-only
ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS actor_id uuid NULL,
  ADD COLUMN IF NOT EXISTS actor_name text NULL,
  ADD COLUMN IF NOT EXISTS actor_role text NULL,
  ADD COLUMN IF NOT EXISTS target_type text NULL,
  ADD COLUMN IF NOT EXISTS target_id text NULL,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- 3. Non-Recursive SECURITY DEFINER RBAC Helpers (JWT app_metadata + active DB row)
CREATE OR REPLACE FUNCTION private.is_active_peso_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.peso_staff_profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.is_active = true
      AND COALESCE((SELECT auth.jwt()) -> 'app_metadata' ->> 'role', '') IN ('peso_head', 'peso_staff', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION private.is_peso_head()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.peso_staff_profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.is_active = true
      AND p.role = 'peso_head'
      AND COALESCE((SELECT auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'peso_head'
  );
$$;

CREATE OR REPLACE FUNCTION private.current_peso_sub_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.sub_role
  FROM public.peso_staff_profiles p
  WHERE p.user_id = (SELECT auth.uid())
    AND p.is_active = true
    AND COALESCE((SELECT auth.jwt()) -> 'app_metadata' ->> 'role', '') IN ('peso_head', 'peso_staff', 'admin')
  LIMIT 1;
$$;

-- Update legacy private.is_peso_admin() so all existing RLS policies honor active RBAC staff
CREATE OR REPLACE FUNCTION private.is_peso_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT private.is_active_peso_staff();
$$;

-- 4. RLS for public.peso_staff_profiles (deny anon, job_seeker, employer)
ALTER TABLE public.peso_staff_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "peso_head_select_all_staff" ON public.peso_staff_profiles;
DROP POLICY IF EXISTS "peso_staff_select_self" ON public.peso_staff_profiles;
DROP POLICY IF EXISTS "peso_head_insert_staff" ON public.peso_staff_profiles;
DROP POLICY IF EXISTS "peso_head_update_staff" ON public.peso_staff_profiles;

CREATE POLICY "peso_head_select_all_staff"
  ON public.peso_staff_profiles
  FOR SELECT
  TO authenticated
  USING (private.is_peso_head());

CREATE POLICY "peso_staff_select_self"
  ON public.peso_staff_profiles
  FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()) AND is_active = true);

CREATE POLICY "peso_head_insert_staff"
  ON public.peso_staff_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_peso_head());

CREATE POLICY "peso_head_update_staff"
  ON public.peso_staff_profiles
  FOR UPDATE
  TO authenticated
  USING (private.is_peso_head())
  WITH CHECK (private.is_peso_head());

-- 5. Append-Only RLS for public.audit_logs (no UPDATE or DELETE allowed)
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "peso_staff_select_audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "peso_staff_insert_audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_no_update" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_no_delete" ON public.audit_logs;

CREATE POLICY "peso_staff_select_audit_logs"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (private.is_active_peso_staff());

CREATE POLICY "peso_staff_insert_audit_logs"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_active_peso_staff());

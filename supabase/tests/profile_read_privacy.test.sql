BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'Authenticated users can view public profiles'
  ),
  'authenticated users do not have the legacy all-profiles read policy'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'school_members_can_view_scoped_profiles'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['authenticated'::name]
  ),
  'school profile reads use the authenticated relationship-aware policy'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND cmd = 'SELECT'
      AND coalesce(qual, '') = 'true'
  ),
  'no profiles SELECT policy grants unconditional row visibility'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.get_public_student_profiles(uuid[])', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.get_public_student_profiles(uuid[])', 'EXECUTE'),
  'public profile projections remain available only through the guarded RPC'
);

SELECT ok(
  position('is_profile_public' IN pg_get_functiondef('public.get_public_student_profiles(uuid[])'::regprocedure)) > 0
  AND position('profile_privacy_settings' IN pg_get_functiondef('public.get_public_student_profiles(uuid[])'::regprocedure)) > 0,
  'public profile projections enforce privacy settings'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.school_can_view_profile(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.school_can_view_profile(uuid)', 'EXECUTE'),
  'relationship-aware school profile visibility remains authenticated-only'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND coalesce(qual, '') ILIKE '%is_teacher_of_student%'
  ),
  'profile RLS does not call the revoked teacher/student relationship oracle'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'Teachers can view students in their classes'
      AND qual LIKE '%can_view_profile_scoped%'
  ),
  'legacy teacher profile visibility is routed through the scoped helper'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.can_view_profile_scoped(uuid)'::regprocedure)
  AND has_function_privilege('authenticated', 'public.can_view_profile_scoped(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.can_view_profile_scoped(uuid)', 'EXECUTE'),
  'scoped profile visibility is a guarded security-definer helper'
);

SELECT ok(
  position('class_students' IN pg_get_functiondef('public.can_view_profile_scoped(uuid)'::regprocedure)) > 0
  AND position('school_can_view_profile' IN pg_get_functiondef('public.can_view_profile_scoped(uuid)'::regprocedure)) > 0
  AND position('parent_links' IN pg_get_functiondef('public.can_view_profile_scoped(uuid)'::regprocedure)) > 0,
  'scoped profile visibility preserves legacy class, school, and linked-parent relationships'
);

SELECT * FROM finish();
ROLLBACK;

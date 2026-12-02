BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(6);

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

SELECT * FROM finish();
ROLLBACK;

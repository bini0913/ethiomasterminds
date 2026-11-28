BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(9);

SELECT ok(
  to_regprocedure('public.school_academic_director_app_analytics(uuid)') IS NOT NULL,
  'school-wide app analytics RPC exists'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_academic_director_app_analytics(uuid)', 'EXECUTE'),
  'authenticated Academic Director portal can call the guarded analytics RPC'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.school_academic_director_app_analytics(uuid)', 'EXECUTE'),
  'anonymous users cannot call school app analytics'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_academic_director_app_analytics(uuid)'::regprocedure),
  'analytics are aggregated inside a server-owned function rather than exposing private source tables'
);
SELECT ok(
  position('auth.uid()' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0
  AND position('school_leadership_has_permission' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0
  AND position('academic_director' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0,
  'analytics RPC verifies the signed-in Academic Director appointment and permission'
);
SELECT ok(
  position('view_app_analytics' IN pg_get_functiondef('public.school_force_academic_director_permissions()'::regprocedure)) > 0,
  'Academic Director appointments receive the dedicated app analytics permission'
);
SELECT ok(
  position('view_app_analytics' IN pg_get_constraintdef((
    SELECT oid FROM pg_constraint
    WHERE conrelid = 'public.school_leadership_appointments'::regclass
      AND conname = 'school_leadership_appointments_permissions_check'
  ))) > 0,
  'appointment permission allow-list accepts the dedicated app analytics permission'
);
SELECT ok(
  position('question_attempts' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0
  AND position('study_sessions' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0
  AND position('reading_progress' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0
  AND position('multiplayer_match_results' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) > 0,
  'analytics use existing verified quiz, study, reading and multiplayer records'
);
SELECT ok(
  position('answers' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) = 0
  AND position('correct_answer' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) = 0
  AND position('ai_insights' IN pg_get_functiondef('public.school_academic_director_app_analytics(uuid)'::regprocedure)) = 0,
  'analytics do not return answer payloads, answer keys or private AI interpretations'
);

SELECT * FROM finish();
ROLLBACK;

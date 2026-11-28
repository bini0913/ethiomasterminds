BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

SELECT ok(
  to_regprocedure('public.school_academic_director_teacher_performance(uuid,uuid)') IS NOT NULL,
  'Academic Director teacher performance RPC exists'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_academic_director_teacher_performance(uuid,uuid)', 'EXECUTE'),
  'authenticated users can invoke the guarded teacher performance RPC'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.school_academic_director_teacher_performance(uuid,uuid)', 'EXECUTE'),
  'anonymous users cannot invoke teacher performance analytics'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure),
  'teacher performance aggregation runs inside a server-owned security definer function'
);
SELECT ok(
  position('auth.uid()' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0
  AND position('appointment.position = ''academic_director''' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0,
  'RPC requires the signed-in user to hold an active Academic Director appointment'
);
SELECT ok(
  position('view_staff' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0
  AND position('review_results' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0,
  'RPC requires staff visibility and results oversight permissions'
);
SELECT ok(
  position('term.school_id = p_school_id' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0,
  'selected academic term is verified against the requested school'
);
SELECT ok(
  position('created_by_membership_id' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0
  AND position('entered_by_membership_id' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0,
  'assessment and mark activity is attributed to the actual recorded teacher memberships'
);
SELECT ok(
  position('result.status = ''published''' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0
  AND position('assignment.subject_name = result.subject_name' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) > 0,
  'teacher outcome averages use only published results in matching assigned subjects and sections'
);
SELECT ok(
  position('teacher_note' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) = 0
  AND position('assessment.instructions' IN pg_get_functiondef('public.school_academic_director_teacher_performance(uuid,uuid)'::regprocedure)) = 0,
  'teacher notes and private assessment instructions are not exposed'
);

SELECT * FROM finish();
ROLLBACK;

BEGIN;
SET LOCAL search_path = public, extensions;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(10);

SELECT ok(
  NOT has_function_privilege('anon', 'public.school_record_academic_intervention_event()', 'EXECUTE'),
  'anonymous users cannot invoke the academic intervention trigger function'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.school_record_academic_intervention_event()', 'EXECUTE'),
  'signed-in users cannot invoke the academic intervention trigger function directly'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.school_record_curriculum_progress_event()', 'EXECUTE'),
  'anonymous users cannot invoke the curriculum progress trigger function'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.school_record_curriculum_progress_event()', 'EXECUTE'),
  'signed-in users cannot invoke the curriculum progress trigger function directly'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.school_record_curriculum_unit_event()', 'EXECUTE'),
  'anonymous users cannot invoke the curriculum unit trigger function'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.school_record_curriculum_unit_event()', 'EXECUTE'),
  'signed-in users cannot invoke the curriculum unit trigger function directly'
);
SELECT ok(
  (SELECT count(*) = 3
   FROM pg_trigger t
   WHERE NOT t.tgisinternal
     AND t.tgfoid IN (
       'public.school_record_academic_intervention_event()'::regprocedure,
       'public.school_record_curriculum_progress_event()'::regprocedure,
       'public.school_record_curriculum_unit_event()'::regprocedure
     )),
  'all three event functions remain attached to their table triggers'
);
SELECT ok(
  has_function_privilege('service_role', 'public.school_record_academic_intervention_event()', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.school_record_curriculum_progress_event()', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.school_record_curriculum_unit_event()', 'EXECUTE'),
  'service role trigger-function grants are preserved'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.student_can_view_assigned_quiz(uuid)', 'EXECUTE'),
  'anonymous users cannot call the assigned-quiz access helper'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.student_can_view_assigned_quiz(uuid)', 'EXECUTE'),
  'signed-in users retain the self-scoped assigned-quiz access helper'
);

SELECT * FROM finish();
ROLLBACK;

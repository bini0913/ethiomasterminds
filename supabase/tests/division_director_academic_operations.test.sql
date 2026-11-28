BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(8);

SELECT ok(
  to_regprocedure('public.school_can_view_teacher_assignment(uuid)') IS NOT NULL,
  'teacher assignment visibility helper exists'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid='public.school_can_view_teacher_assignment(uuid)'::regprocedure),
  'teacher assignment visibility is evaluated by a controlled security definer'
);
SELECT ok(
  has_function_privilege('authenticated','public.school_can_view_teacher_assignment(uuid)','EXECUTE')
  AND NOT has_function_privilege('anon','public.school_can_view_teacher_assignment(uuid)','EXECUTE'),
  'only authenticated sessions can use the teacher assignment visibility helper'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid='public.school_teacher_assignments'::regclass),
  'teacher assignments remain protected by row-level security'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public'
      AND tablename='school_teacher_assignments'
      AND policyname='school_teacher_assignments_read'
      AND qual LIKE '%school_can_view_teacher_assignment%'
  ),
  'teacher assignment reads remain guarded by the visibility helper'
);
SELECT ok(
  position('school_leadership_has_permission' IN pg_get_functiondef('public.school_can_view_teacher_assignment(uuid)'::regprocedure)) > 0,
  'active appointed leaders can see teacher assignments only through leadership permission checks'
);
SELECT ok(
  position('view_staff' IN pg_get_functiondef('public.school_can_view_teacher_assignment(uuid)'::regprocedure)) > 0,
  'teacher assignment visibility requires the view_staff permission'
);
SELECT ok(
  position('section.grade_label' IN pg_get_functiondef('public.school_can_view_teacher_assignment(uuid)'::regprocedure)) > 0
  AND position('assignment.section_id' IN pg_get_functiondef('public.school_can_view_teacher_assignment(uuid)'::regprocedure)) > 0,
  'teacher assignment visibility is constrained by its actual grade and section'
);

SELECT * FROM finish();
ROLLBACK;

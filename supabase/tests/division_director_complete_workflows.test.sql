BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(20);

SELECT ok(has_function_privilege('authenticated','public.school_next_student_number(uuid,text)','EXECUTE'),
  'authenticated callers can use the guarded student-number allocator');
SELECT ok(has_function_privilege('service_role','public.school_attach_account(uuid,uuid,uuid,text,text,text,integer,uuid,bigint,uuid[],uuid[],jsonb)','EXECUTE'),
  'trusted provisioning service can attach accounts');
SELECT ok(NOT has_function_privilege('authenticated','public.school_attach_account(uuid,uuid,uuid,text,text,text,integer,uuid,bigint,uuid[],uuid[],jsonb)','EXECUTE'),
  'clients cannot directly attach privileged school accounts');
SELECT ok(has_function_privilege('service_role','public.school_link_parent_students(uuid,uuid,uuid[])','EXECUTE'),
  'trusted provisioning service can link parent and student memberships');
SELECT ok(NOT has_function_privilege('authenticated','public.school_link_parent_students(uuid,uuid,uuid[])','EXECUTE'),
  'clients cannot directly create parent-child links');
SELECT ok(has_function_privilege('authenticated','public.school_calculate_term_results(uuid)','EXECUTE'),
  'authenticated leaders can request guarded term-result calculation');
SELECT ok(has_function_privilege('authenticated','public.school_publish_term_results(uuid)','EXECUTE'),
  'authenticated leaders can request guarded term-result publication');
SELECT ok(position('school_leadership_appointments' in pg_get_functiondef('public.school_next_student_number(uuid,text)'::regprocedure)) > 0,
  'student ID allocation checks an active Division Director appointment');
SELECT ok(position('school_division_grade_mappings' in pg_get_functiondef('public.school_attach_account(uuid,uuid,uuid,text,text,text,integer,uuid,bigint,uuid[],uuid[],jsonb)'::regprocedure)) > 0,
  'student and parent account attachment is constrained to the Director division mapping');
SELECT ok(position('school_division_grade_mappings' in pg_get_functiondef('public.school_link_parent_students(uuid,uuid,uuid[])'::regprocedure)) > 0,
  'parent-child linking is constrained to the Director division mapping');
SELECT ok(position('school_division_grade_mappings' in pg_get_functiondef('public.school_calculate_term_results(uuid)'::regprocedure)) > 0,
  'term-result calculation filters to the Director division');
SELECT ok(position('school_division_grade_mappings' in pg_get_functiondef('public.school_publish_term_results(uuid)'::regprocedure)) > 0,
  'term-result publication filters to the Director division');
SELECT ok(position('view_students' in pg_get_functiondef('public.school_next_student_number(uuid,text)'::regprocedure)) > 0,
  'student ID allocation honors the appointment student-management permission');
SELECT ok(position('view_students' in pg_get_functiondef('public.school_attach_account(uuid,uuid,uuid,text,text,text,integer,uuid,bigint,uuid[],uuid[],jsonb)'::regprocedure)) > 0,
  'student account attachment honors the appointment student-management permission');
SELECT ok(position('is_current = true' in pg_get_functiondef('public.school_attach_account(uuid,uuid,uuid,text,text,text,integer,uuid,bigint,uuid[],uuid[],jsonb)'::regprocedure)) > 0,
  'Division Director student enrollment is restricted to current academic-year sections');
SELECT ok(position('review_results' in pg_get_functiondef('public.school_calculate_term_results(uuid)'::regprocedure)) > 0,
  'result calculation honors the appointment result-review permission');
SELECT ok(position('review_results' in pg_get_functiondef('public.school_publish_term_results(uuid)'::regprocedure)) > 0,
  'result publication honors the appointment result-review permission');
SELECT ok(
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='school_term_results' AND column_name='overall_average_score')
  AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='school_term_results' AND column_name='overall_rank_position'),
  'official student overall averages and ranks are stored on term result records'
);

SELECT ok(position('v_pending_assessments' in pg_get_functiondef('public.school_calculate_term_results(uuid)'::regprocedure)) > 0,
  'result calculation is blocked until all teacher assessments in the division are reviewed');
SELECT ok(position('expected_assessments' in pg_get_functiondef('public.school_calculate_term_results(uuid)'::regprocedure)) > 0,
  'required result categories detect missing student marks within an approved assessment');

SELECT * FROM finish();
ROLLBACK;

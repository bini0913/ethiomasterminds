begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select ok(to_regprocedure('public.school_validate_teacher_assessment()') is not null, 'assessment consistency trigger function exists');
select ok(exists (
  select 1 from pg_trigger
  where tgrelid = 'public.school_assessments'::regclass
    and tgname = 'school_teacher_assessment_consistency'
    and not tgisinternal
), 'assessment metadata consistency trigger is installed');
select ok(to_regprocedure('public.school_submit_assessment(uuid)') is not null, 'teacher assessment submission RPC exists');
select ok(has_function_privilege('authenticated', 'public.school_submit_assessment(uuid)', 'execute'), 'authenticated teachers can call guarded submission RPC');
select ok(not has_function_privilege('anon', 'public.school_submit_assessment(uuid)', 'execute'), 'anonymous users cannot submit assessments');
select ok(has_function_privilege('authenticated', 'public.school_review_assessment(uuid,boolean,text)', 'execute'), 'authorized school reviewers use guarded review RPC');
select ok(not has_function_privilege('anon', 'public.school_review_assessment(uuid,boolean,text)', 'execute'), 'anonymous users cannot review assessments');

select ok(position('academic_year_id' in pg_get_functiondef('public.school_validate_teacher_assessment()'::regprocedure)) > 0,
  'assessment validation checks academic year alignment');
select ok(position('grade_label' in pg_get_functiondef('public.school_validate_teacher_assessment()'::regprocedure)) > 0,
  'assessment validation checks category grade alignment');
select ok(position('school_can_teach_subject' in pg_get_functiondef('public.school_validate_teacher_assessment()'::regprocedure)) > 0,
  'assessment validation requires teacher subject assignment');
select ok(position('Complete marks for all active students' in pg_get_functiondef('public.school_submit_assessment(uuid)'::regprocedure)) > 0,
  'assessment submission enforces complete active student mark coverage');
select ok(position('mark.score > v_assessment.max_score' in pg_get_functiondef('public.school_submit_assessment(uuid)'::regprocedure)) > 0,
  'assessment submission rejects marks above maximum score');

select * from finish();
rollback;

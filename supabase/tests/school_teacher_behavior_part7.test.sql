begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

select has_table('public', 'school_behavior_followups', 'private behavior follow-up records exist');
select has_table('public', 'school_behavior_followup_history', 'follow-up audit history exists');
select has_table('public', 'school_behavior_report_review_history', 'behavior review audit history exists');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.school_behavior_followups'::regclass),
  'follow-up records enforce row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.school_behavior_followup_history'::regclass),
  'follow-up history enforces row-level security'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.school_behavior_report_review_history'::regclass),
  'review history enforces row-level security'
);

select ok(
  has_table_privilege('authenticated', 'public.school_behavior_followups', 'SELECT')
  and not has_table_privilege('authenticated', 'public.school_behavior_followups', 'INSERT')
  and not has_table_privilege('authenticated', 'public.school_behavior_followups', 'UPDATE'),
  'authenticated users can only read follow-ups; mutations require guarded RPCs'
);
select ok(
  not has_table_privilege('authenticated', 'public.school_behavior_followup_history', 'INSERT')
  and not has_table_privilege('authenticated', 'public.school_behavior_followup_history', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.school_behavior_followup_history', 'DELETE'),
  'follow-up audit history is append-only to clients'
);

select ok(
  has_function_privilege('authenticated', 'public.school_teacher_create_behavior_followup(uuid,text,date,text)', 'EXECUTE'),
  'authenticated callers can invoke scoped follow-up creation'
);
select ok(
  has_function_privilege('authenticated', 'public.school_teacher_update_behavior_followup(uuid,text,text)', 'EXECUTE'),
  'authenticated callers can invoke scoped follow-up updates'
);
select ok(
  not has_function_privilege('anon', 'public.school_teacher_create_behavior_followup(uuid,text,date,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.school_teacher_update_behavior_followup(uuid,text,text)', 'EXECUTE'),
  'anonymous callers cannot mutate student support workflows'
);

select ok(
  to_regprocedure('public.school_teacher_create_behavior_followup(uuid,text,date,text)') is not null
  and to_regprocedure('public.school_teacher_update_behavior_followup(uuid,text,text)') is not null,
  'guarded create and update RPCs exist'
);
select ok(
  pg_get_functiondef('public.school_teacher_create_behavior_followup(uuid,text,date,text)'::regprocedure)
    LIKE '%school_can_manage_behavior_followup(p_report_id)%'
  and pg_get_functiondef('public.school_teacher_create_behavior_followup(uuid,text,date,text)'::regprocedure)
    LIKE '%report.status <> ''approved''%',
  'follow-ups require an approved report in homeroom scope'
);
select ok(
  pg_get_functiondef('public.school_review_behavior_report(uuid,boolean,text)'::regprocedure)
    LIKE '%A reason of at least 3 characters is required%',
  'behavior report rejection requires a meaningful review reason'
);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.school_behavior_reports'::regclass
      and tgname = 'school_behavior_report_review_audit'
      and not tgisinternal
  )
  and exists (
    select 1 from pg_trigger
    where tgrelid = 'public.school_behavior_followups'::regclass
      and tgname = 'school_behavior_followup_audit'
      and not tgisinternal
  ),
  'behavior review and follow-up changes are audited transactionally'
);

select * from finish();
rollback;

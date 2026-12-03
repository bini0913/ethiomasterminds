BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(19);

SELECT ok(to_regclass('public.school_staff_task_events') IS NOT NULL, 'append-only school staff task history exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_staff_task_events'::regclass), 'task history has RLS');
SELECT ok(to_regprocedure('public.school_teacher_update_assigned_task(uuid,text,text)') IS NOT NULL, 'teacher task update RPC exists');
SELECT ok(has_function_privilege('authenticated','public.school_teacher_update_assigned_task(uuid,text,text)','EXECUTE'), 'authenticated teachers can use the task update RPC');
SELECT ok(NOT has_function_privilege('anon','public.school_teacher_update_assigned_task(uuid,text,text)','EXECUTE'), 'anonymous users cannot update teacher tasks');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure), 'task update RPC uses security definer');
SELECT ok(
  pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%auth.uid()%'
  AND pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%teacher.user_id = auth.uid()%'
  AND pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%teacher.school_role = ''teacher''%'
  AND pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%teacher.status = ''active''%',
  'task update requires the caller own active School Teacher membership'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%assigned_to_membership_id <> v_actor%',
  'teacher can update only tasks assigned to their own membership'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%in_progress%'
  AND pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%submitted%'
  AND pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%returned%',
  'task RPC allows only supported teacher transitions'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%char_length(v_response) > 4000%',
  'task response length is bounded server-side'
);
SELECT ok(
  pg_get_functiondef('public.school_teacher_update_assigned_task(uuid,text,text)'::regprocedure) LIKE '%char_length(v_response) < 3%',
  'task submission requires a meaningful response'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='school_staff_task_event_record' AND tgrelid='public.school_staff_tasks'::regclass AND NOT tgisinternal),
  'task creation and updates are recorded in history'
);
SELECT ok(
  pg_get_functiondef('public.school_record_staff_task_event()'::regprocedure) LIKE '%school_staff_task_events%'
  AND pg_get_functiondef('public.school_record_staff_task_event()'::regprocedure) LIKE '%school_my_membership_id%',
  'task history records the acting school membership'
);
SELECT ok(
  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_staff_task_events' AND cmd='SELECT' AND qual LIKE '%school_can_view_staff_task%'),
  'task history inherits the task visibility boundary'
);
SELECT ok(has_table_privilege('authenticated','public.school_staff_task_events','SELECT'), 'authorized users can read task history');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_task_events','INSERT'), 'clients cannot forge task history');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_task_events','UPDATE'), 'clients cannot edit task history');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_task_events','DELETE'), 'clients cannot delete task history');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_evaluations','UPDATE'), 'teacher-visible evaluations remain immutable');

SELECT * FROM finish();
ROLLBACK;

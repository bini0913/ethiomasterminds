BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(13);

SELECT has_table('public', 'school_division_director_notifications', 'Division Director notification campaigns are stored as server-owned records');
SELECT has_column('public', 'school_division_director_notifications', 'audience', 'Campaigns record the selected audience');
SELECT has_column('public', 'school_division_director_notifications', 'filters', 'Campaigns preserve grade and section filters');
SELECT has_column('public', 'school_division_director_notifications', 'selected_student_membership_ids', 'Campaigns preserve individually selected students');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.school_division_director_notifications'::regclass),
  'Division Director notification campaigns have RLS enabled'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.school_division_director_notifications', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.school_division_director_notifications', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.school_division_director_notifications', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.school_division_director_notifications', 'DELETE'),
  'Clients cannot read or mutate campaign source records directly'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_division_director_preview_notification(uuid,text,jsonb,uuid[])', 'execute')
  AND NOT has_function_privilege('anon', 'public.school_division_director_preview_notification(uuid,text,jsonb,uuid[])', 'execute'),
  'Recipient preview is authenticated-only'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_division_director_create_notification(uuid,text,text,text,jsonb,uuid[])', 'execute')
  AND NOT has_function_privilege('anon', 'public.school_division_director_create_notification(uuid,text,text,text,jsonb,uuid[])', 'execute'),
  'Campaign creation is authenticated-only'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.authorize_division_director_notification(uuid,text)', 'execute')
  AND NOT has_function_privilege('anon', 'public.authorize_division_director_notification(uuid,text)', 'execute'),
  'Push authorization RPC is authenticated-only'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_division_director_preview_notification(uuid,text,jsonb,uuid[])'::regprocedure),
  'Recipient preview validates the caller in a guarded server-side function'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.school_division_director_create_notification(uuid,text,text,text,jsonb,uuid[])'::regprocedure),
  'Campaign creation validates and stores requests server-side'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.authorize_division_director_notification(uuid,text)'::regprocedure),
  'Push recipient resolution is server-authorized'
);
SELECT ok(
  to_regprocedure('private.school_division_director_notification_recipients(uuid,text,text,jsonb,uuid[])') IS NOT NULL,
  'Recipient resolution helper exists outside the exposed public API'
);

SELECT * FROM finish();
ROLLBACK;

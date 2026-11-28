BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(13);

SELECT ok(to_regprocedure('public.school_academic_director_list_events(uuid)') IS NOT NULL, 'school academic event list RPC exists');
SELECT ok(to_regprocedure('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)') IS NOT NULL, 'school academic event save RPC exists');
SELECT ok(to_regprocedure('public.school_academic_director_event_audit(uuid,uuid)') IS NOT NULL, 'school academic event audit RPC exists');
SELECT ok(has_function_privilege('authenticated','public.school_academic_director_list_events(uuid)','execute'), 'authenticated sessions can list events through guarded RPC');
SELECT ok(NOT has_function_privilege('anon','public.school_academic_director_list_events(uuid)','execute'), 'anonymous sessions cannot list school events');
SELECT ok(NOT has_function_privilege('anon','public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)','execute'), 'anonymous sessions cannot create or update school events');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure), 'event writes run in a guarded security definer function');
SELECT ok((SELECT provolatile = 's' FROM pg_proc WHERE oid='public.school_academic_director_list_events(uuid)'::regprocedure), 'event listing is stable and read-only');
SELECT ok(pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%appointment.position = ''academic_director''%' AND pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%manage_meetings%', 'event writes require active Academic Director event-management permission');
SELECT ok(pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%school_academic_years%' AND pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%school_division_grade_mappings%', 'event academic year and grade selections are validated against the same school');
SELECT ok(pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) ILIKE '%registration window%' AND pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%Event end must be after event start%', 'event scheduling validates event and registration dates');
SELECT ok(pg_get_functiondef('public.school_academic_director_save_event(uuid,uuid,uuid,text,text,text,text[],text[],text,text,integer,timestamptz,timestamptz,timestamptz,timestamptz,text)'::regprocedure) LIKE '%school_academic_event_events%', 'event creation and updates append audit records');
SELECT ok(pg_get_functiondef('public.school_academic_director_event_audit(uuid,uuid)'::regprocedure) LIKE '%manage_meetings%' AND pg_get_functiondef('public.school_academic_director_event_audit(uuid,uuid)'::regprocedure) LIKE '%LIMIT 50%', 'event audit history is permission guarded and bounded');

SELECT * FROM finish();
ROLLBACK;

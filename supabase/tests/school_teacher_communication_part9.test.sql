BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(12);
SELECT ok(to_regprocedure('public.school_teacher_conversation_unread_counts(uuid,uuid)') IS NOT NULL,'teacher unread count RPC exists');
SELECT ok(to_regprocedure('public.school_teacher_mark_conversation_read(uuid,uuid,uuid)') IS NOT NULL,'teacher mark-read RPC exists');
SELECT ok(has_function_privilege('authenticated','public.school_teacher_conversation_unread_counts(uuid,uuid)','EXECUTE'),'authenticated can request unread counts');
SELECT ok(has_function_privilege('authenticated','public.school_teacher_mark_conversation_read(uuid,uuid,uuid)','EXECUTE'),'authenticated can mark accessible thread read');
SELECT ok(NOT has_function_privilege('anon','public.school_teacher_conversation_unread_counts(uuid,uuid)','EXECUTE'),'anonymous cannot request unread counts');
SELECT ok(NOT has_function_privilege('anon','public.school_teacher_mark_conversation_read(uuid,uuid,uuid)','EXECUTE'),'anonymous cannot mark messages read');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure),'unread counts use security definer');
SELECT ok((SELECT prosecdef FROM pg_proc WHERE oid='public.school_teacher_mark_conversation_read(uuid,uuid,uuid)'::regprocedure),'mark-read uses security definer');
SELECT ok(pg_get_functiondef('public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure) LIKE '%teacher.user_id=auth.uid()%' AND pg_get_functiondef('public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure) LIKE '%teacher.school_role=''teacher''%' AND pg_get_functiondef('public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure) LIKE '%teacher.status=''active''%','unread counts require caller own active teacher membership');
SELECT ok(pg_get_functiondef('public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure) LIKE '%school_can_access_conversation(conversation.id)%' AND pg_get_functiondef('public.school_teacher_conversation_unread_counts(uuid,uuid)'::regprocedure) LIKE '%message.sender_membership_id<>p_teacher_membership_id%','unread counts are limited to accessible threads and other senders');
SELECT ok(pg_get_functiondef('public.school_teacher_mark_conversation_read(uuid,uuid,uuid)'::regprocedure) LIKE '%school_can_access_conversation(conversation.id)%' AND pg_get_functiondef('public.school_teacher_mark_conversation_read(uuid,uuid,uuid)'::regprocedure) LIKE '%ON CONFLICT(message_id,membership_id) DO NOTHING%','mark-read is scoped and idempotent');
SELECT ok(
 NOT EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime')
 OR EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='school_messages'),
 'school messages join the realtime publication when it is available'
);
SELECT * FROM finish();
ROLLBACK;

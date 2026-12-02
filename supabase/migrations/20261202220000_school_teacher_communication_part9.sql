-- School Teacher Part 9: reliable unread counts, read receipts and realtime delivery.
-- Reuse the existing school conversation/message tables and membership RLS.
CREATE OR REPLACE FUNCTION public.school_teacher_conversation_unread_counts(p_school_id uuid,p_teacher_membership_id uuid)
RETURNS TABLE(conversation_id uuid,unread_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (
  SELECT 1 FROM public.school_memberships teacher WHERE teacher.id=p_teacher_membership_id
   AND teacher.school_id=p_school_id AND teacher.user_id=auth.uid()
   AND teacher.school_role='teacher' AND teacher.status='active'
 ) THEN RAISE EXCEPTION 'An active School Teacher membership is required'; END IF;
 RETURN QUERY
 SELECT conversation.id,count(message.id)::bigint
 FROM public.school_conversations conversation
 LEFT JOIN public.school_messages message ON message.conversation_id=conversation.id
  AND message.sender_membership_id<>p_teacher_membership_id
  AND NOT EXISTS (SELECT 1 FROM public.school_message_reads read_record
   WHERE read_record.message_id=message.id AND read_record.membership_id=p_teacher_membership_id)
 WHERE conversation.school_id=p_school_id
  AND public.school_can_access_conversation(conversation.id)
 GROUP BY conversation.id;
END; $$;

CREATE OR REPLACE FUNCTION public.school_teacher_mark_conversation_read(p_school_id uuid,p_teacher_membership_id uuid,p_conversation_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE v_marked integer:=0;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (
  SELECT 1 FROM public.school_memberships teacher WHERE teacher.id=p_teacher_membership_id
   AND teacher.school_id=p_school_id AND teacher.user_id=auth.uid()
   AND teacher.school_role='teacher' AND teacher.status='active'
 ) THEN RAISE EXCEPTION 'An active School Teacher membership is required'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.school_conversations conversation
  WHERE conversation.id=p_conversation_id AND conversation.school_id=p_school_id
   AND public.school_can_access_conversation(conversation.id)) THEN
  RAISE EXCEPTION 'Teacher cannot access this conversation';
 END IF;
 INSERT INTO public.school_message_reads(school_id,message_id,membership_id,read_at)
 SELECT p_school_id,message.id,p_teacher_membership_id,now()
 FROM public.school_messages message
 WHERE message.school_id=p_school_id AND message.conversation_id=p_conversation_id
  AND message.sender_membership_id<>p_teacher_membership_id
 ON CONFLICT(message_id,membership_id) DO NOTHING;
 GET DIAGNOSTICS v_marked=ROW_COUNT;
 RETURN v_marked;
END; $$;

REVOKE ALL ON FUNCTION public.school_teacher_conversation_unread_counts(uuid,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.school_teacher_mark_conversation_read(uuid,uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_conversation_unread_counts(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_teacher_mark_conversation_read(uuid,uuid,uuid) TO authenticated;

DO $publication$
BEGIN
 IF EXISTS(SELECT 1 FROM pg_publication WHERE pubname='supabase_realtime')
 AND NOT EXISTS(SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime'
  AND schemaname='public' AND tablename='school_messages') THEN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.school_messages;
 END IF;
END; $publication$;

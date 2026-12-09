-- Break recursive RLS evaluation in the legacy global chat membership tables.
-- Membership checks run in narrowly scoped SECURITY DEFINER helpers; table access
-- remains authenticated and membership/ownership scoped.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_chat_group_member(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
SET row_security = off
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.chat_group_members member_row
      WHERE member_row.group_id = p_group_id
        AND member_row.user_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION public.is_chat_group_creator(p_group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
SET row_security = off
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.chat_groups group_row
      WHERE group_row.id = p_group_id
        AND group_row.created_by = (SELECT auth.uid())
    );
$function$;

REVOKE ALL ON FUNCTION public.is_chat_group_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_chat_group_creator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_chat_group_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_chat_group_creator(uuid) TO authenticated;

-- Replace every legacy policy on this table: even one permissive self-querying
-- policy is enough to keep PostgreSQL's recursive-policy error alive.
DO $$
DECLARE policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'chat_group_members'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.chat_group_members', policy_row.policyname);
  END LOOP;
END;
$$;

CREATE POLICY "authenticated members read group roster"
ON public.chat_group_members
FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR public.is_chat_group_member(group_id)
  OR public.is_chat_group_creator(group_id)
);

DROP POLICY IF EXISTS "members can view group" ON public.chat_groups;
CREATE POLICY "members can view group"
ON public.chat_groups
FOR SELECT TO authenticated
USING (
  group_type IN ('public', 'class')
  OR created_by = (SELECT auth.uid())
  OR public.is_chat_group_member(id)
);

-- The original conversation_members policies queried conversation_members
-- from their own USING expressions, causing direct RLS recursion.
CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
SET row_security = off
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.conversation_members member_row
      WHERE member_row.conversation_id = p_conversation_id
        AND member_row.user_id = (SELECT auth.uid())
    );
$function$;

CREATE OR REPLACE FUNCTION public.can_manage_conversation_members(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
SET row_security = off
AS $function$
  SELECT (SELECT auth.uid()) IS NOT NULL
    AND (
      public.user_role((SELECT auth.uid())) = 'admin'
      OR EXISTS (
        SELECT 1
        FROM public.conversation_members member_row
        WHERE member_row.conversation_id = p_conversation_id
          AND member_row.user_id = (SELECT auth.uid())
          AND member_row.role::text IN ('admin', 'moderator')
      )
    );
$function$;

REVOKE ALL ON FUNCTION public.is_conversation_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_conversation_members(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_conversation_members(uuid) TO authenticated;

DO $$
DECLARE policy_row record;
BEGIN
  FOR policy_row IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversation_members'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.conversation_members', policy_row.policyname);
  END LOOP;
END;
$$;

CREATE POLICY "conversation members read roster"
ON public.conversation_members
FOR SELECT TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR public.is_conversation_member(conversation_id)
);

CREATE POLICY "conversation moderators manage roster"
ON public.conversation_members
FOR ALL TO authenticated
USING (public.can_manage_conversation_members(conversation_id))
WITH CHECK (public.can_manage_conversation_members(conversation_id));

COMMIT;

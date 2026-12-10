-- A parent's school notifications must follow the same active parent-child
-- relationship boundary as grades, attendance, invoices, payments and messages.
-- Revoking a school parent link must immediately revoke access to its notices.
CREATE OR REPLACE FUNCTION public.school_can_view_parent_notification(p_notification_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_parent_notifications notification
    JOIN public.school_memberships parent
      ON parent.id = notification.parent_membership_id
     AND parent.school_id = notification.school_id
    WHERE notification.id = p_notification_id
      AND (
        public.is_school_manager_or_admin(notification.school_id)
        OR (
          parent.user_id = auth.uid()
          AND parent.school_role = 'parent'
          AND parent.status = 'active'
          AND EXISTS (
            SELECT 1
            FROM public.school_parent_student_links link
            WHERE link.school_id = notification.school_id
              AND link.parent_membership_id = parent.id
              AND link.student_membership_id = notification.student_membership_id
              AND link.status = 'active'
          )
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.school_can_mark_parent_notification_read(p_notification_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_parent_notifications notification
    JOIN public.school_memberships parent
      ON parent.id = notification.parent_membership_id
     AND parent.school_id = notification.school_id
    WHERE notification.id = p_notification_id
      AND parent.user_id = auth.uid()
      AND parent.school_role = 'parent'
      AND parent.status = 'active'
      AND EXISTS (
        SELECT 1
        FROM public.school_parent_student_links link
        WHERE link.school_id = notification.school_id
          AND link.parent_membership_id = parent.id
          AND link.student_membership_id = notification.student_membership_id
          AND link.status = 'active'
      )
  );
$function$;

REVOKE ALL ON FUNCTION public.school_can_view_parent_notification(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_view_parent_notification(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.school_can_mark_parent_notification_read(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_mark_parent_notification_read(uuid) TO authenticated;

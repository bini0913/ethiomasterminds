-- Fix attendance-session RLS recursion by moving the attendance-record lookup
-- into a SECURITY DEFINER helper. A subquery against attendance_records inside
-- the session policy re-enters attendance_records RLS, whose policy joins the
-- session table, creating a policy cycle.
CREATE OR REPLACE FUNCTION public.school_can_view_attendance_session(p_session_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET row_security = off
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_attendance_sessions session
    WHERE session.id = p_session_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(session.school_id)
        OR public.school_is_homeroom_teacher(session.school_id, session.section_id)
        OR EXISTS (
          SELECT 1
          FROM public.school_attendance_records record
          JOIN public.school_memberships student
            ON student.id = record.student_membership_id
           AND student.school_id = record.school_id
          WHERE record.session_id = session.id
            AND (
              (student.user_id = auth.uid() AND student.status IN ('active', 'suspended'))
              OR EXISTS (
                SELECT 1
                FROM public.school_parent_student_links link
                JOIN public.school_memberships parent
                  ON parent.id = link.parent_membership_id
                 AND parent.school_id = link.school_id
                WHERE link.student_membership_id = student.id
                  AND link.school_id = session.school_id
                  AND link.status = 'active'
                  AND parent.user_id = auth.uid()
                  AND parent.school_role = 'parent'
                  AND parent.status = 'active'
              )
            )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.school_can_view_attendance_session(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.school_can_view_attendance_session(uuid) TO authenticated;

DROP POLICY IF EXISTS school_attendance_sessions_read ON public.school_attendance_sessions;
CREATE POLICY school_attendance_sessions_read
ON public.school_attendance_sessions
FOR SELECT TO authenticated
USING (public.school_can_view_attendance_session(id));

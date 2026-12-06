-- Avoid a recursive RLS evaluation when listing attendance sessions.
-- Attendance history is available to school leadership and the assigned
-- homeroom teacher. Subject-only teachers must not gain homeroom access.
DROP POLICY IF EXISTS school_attendance_sessions_read ON public.school_attendance_sessions;

CREATE POLICY school_attendance_sessions_read
ON public.school_attendance_sessions
FOR SELECT TO authenticated
USING (
  public._is_extreme_admin()
  OR public.is_school_manager_or_admin(school_id)
  OR public.school_is_homeroom_teacher(school_id, section_id)
);

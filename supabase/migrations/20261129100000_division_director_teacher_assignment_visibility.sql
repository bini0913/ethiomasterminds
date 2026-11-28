-- Give appointed academic leaders read-only visibility into teacher assignments
-- inside the grade/section scope of their active leadership appointment.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_can_view_teacher_assignment(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_teacher_assignments assignment
    JOIN public.school_sections section
      ON section.id = assignment.section_id
     AND section.school_id = assignment.school_id
    WHERE assignment.id = p_assignment_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(assignment.school_id)
        OR EXISTS (
          SELECT 1
          FROM public.school_memberships teacher
          WHERE teacher.id = assignment.teacher_membership_id
            AND teacher.user_id = auth.uid()
            AND teacher.school_role = 'teacher'
            AND teacher.status = 'active'
        )
        OR public.school_leadership_has_permission(
          assignment.school_id,
          'view_staff',
          section.grade_label,
          assignment.teacher_membership_id,
          assignment.section_id
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.school_can_view_teacher_assignment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_view_teacher_assignment(uuid) TO authenticated;

COMMIT;

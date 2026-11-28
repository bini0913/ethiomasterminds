-- Academic Director Part 1: guaranteed school-wide academic visibility.
-- This is read/oversight access only; result publication remains owned by Division Directors.
-- Keep app-level directory visibility and database RLS aligned for active appointments.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_force_academic_director_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.position = 'academic_director' THEN
    NEW.permissions := ARRAY[
      'view_students',
      'view_staff',
      'view_attendance',
      'view_academics',
      'review_assessments',
      'review_results',
      'view_curriculum',
      'view_reports',
      'publish_announcements',
      'manage_meetings'
    ]::text[];
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_force_academic_director_permissions
  ON public.school_leadership_appointments;
CREATE TRIGGER school_force_academic_director_permissions
BEFORE INSERT OR UPDATE OF position, permissions
ON public.school_leadership_appointments
FOR EACH ROW
EXECUTE FUNCTION public.school_force_academic_director_permissions();

-- Backfill existing Academic Director appointments so their access is consistent.
UPDATE public.school_leadership_appointments
SET permissions = ARRAY[
  'view_students',
  'view_staff',
  'view_attendance',
  'view_academics',
  'review_assessments',
  'review_results',
  'view_curriculum',
  'view_reports',
  'publish_announcements',
  'manage_meetings'
]::text[],
updated_at = now()
WHERE position = 'academic_director'
  AND permissions IS DISTINCT FROM ARRAY[
    'view_students',
    'view_staff',
    'view_attendance',
    'view_academics',
    'review_assessments',
    'review_results',
    'view_curriculum',
    'view_reports',
    'publish_announcements',
    'manage_meetings'
  ]::text[];

-- Academic Directors have whole-school scope, including unassigned teachers and
-- students whose grade has not yet been mapped. Other leadership roles retain
-- their existing grade, division, assignment and team boundaries.
CREATE OR REPLACE FUNCTION public.school_leadership_has_permission(
  p_school_id uuid,
  p_permission text,
  p_grade_label text DEFAULT NULL,
  p_target_membership_id uuid DEFAULT NULL,
  p_section_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    LEFT JOIN public.school_memberships target
      ON target.id = p_target_membership_id
     AND target.school_id = p_school_id
    LEFT JOIN public.school_sections requested_section
      ON requested_section.id = p_section_id
     AND requested_section.school_id = p_school_id
    WHERE appointment.school_id = p_school_id
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND p_permission = ANY(appointment.permissions)
      AND CASE
        WHEN appointment.position = 'hr_director' THEN leader.school_role = 'finance'
        WHEN appointment.position = 'main_director'
          OR (appointment.position = 'vice_director' AND appointment.division_scope IS NULL) THEN true
        WHEN appointment.position = 'academic_director' THEN true
        WHEN appointment.position IN ('kg_director', 'elementary_director', 'middle_school_director', 'high_school_director', 'vice_director') THEN
          EXISTS (
            SELECT 1
            FROM public.school_division_grade_mappings mapping
            WHERE mapping.school_id = appointment.school_id
              AND mapping.division_scope = appointment.division_scope
              AND mapping.grade_label = COALESCE(
                p_grade_label,
                target.grade_label,
                requested_section.grade_label
              )
          )
          OR (
            p_target_membership_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.school_teacher_assignments assignment
              JOIN public.school_sections section
                ON section.id = assignment.section_id
               AND section.school_id = assignment.school_id
              JOIN public.school_division_grade_mappings mapping
                ON mapping.school_id = section.school_id
               AND mapping.grade_label = section.grade_label
               AND mapping.division_scope = appointment.division_scope
              WHERE assignment.school_id = appointment.school_id
                AND assignment.teacher_membership_id = p_target_membership_id
            )
          )
          OR (
            appointment.position IN ('kg_director', 'elementary_director', 'middle_school_director', 'high_school_director')
            AND p_target_membership_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.school_leadership_appointments subordinate_appointment
              JOIN public.school_memberships subordinate_membership
                ON subordinate_membership.id = subordinate_appointment.membership_id
               AND subordinate_membership.school_id = subordinate_appointment.school_id
              WHERE subordinate_appointment.school_id = appointment.school_id
                AND subordinate_appointment.membership_id = p_target_membership_id
                AND subordinate_appointment.position IN ('vice_director', 'team_leader')
                AND subordinate_appointment.division_scope = appointment.division_scope
                AND subordinate_appointment.status = 'active'
                AND subordinate_appointment.start_date <= CURRENT_DATE
                AND (subordinate_appointment.end_date IS NULL OR subordinate_appointment.end_date >= CURRENT_DATE)
                AND subordinate_membership.status = 'active'
            )
          )
        WHEN appointment.position = 'team_leader' THEN
          EXISTS (
            SELECT 1
            FROM public.school_leadership_team_members team_member
            WHERE team_member.appointment_id = appointment.id
              AND team_member.school_id = appointment.school_id
              AND (
                (
                  team_member.membership_id = p_target_membership_id
                  AND (
                    p_section_id IS NULL
                    OR EXISTS (
                      SELECT 1
                      FROM public.school_teacher_assignments assignment
                      JOIN public.school_sections team_section
                        ON team_section.id = assignment.section_id
                       AND team_section.school_id = assignment.school_id
                      JOIN public.school_division_grade_mappings team_mapping
                        ON team_mapping.school_id = team_section.school_id
                       AND team_mapping.grade_label = team_section.grade_label
                       AND team_mapping.division_scope = appointment.division_scope
                      WHERE assignment.school_id = appointment.school_id
                        AND assignment.teacher_membership_id = team_member.membership_id
                        AND assignment.section_id = p_section_id
                    )
                  )
                )
                OR (
                  target.school_role = 'student'
                  AND target.section_id IS NOT NULL
                  AND EXISTS (
                    SELECT 1
                    FROM public.school_teacher_assignments assignment
                    JOIN public.school_sections team_section
                      ON team_section.id = assignment.section_id
                     AND team_section.school_id = assignment.school_id
                    JOIN public.school_division_grade_mappings team_mapping
                      ON team_mapping.school_id = team_section.school_id
                     AND team_mapping.grade_label = team_section.grade_label
                     AND team_mapping.division_scope = appointment.division_scope
                    WHERE assignment.school_id = appointment.school_id
                      AND assignment.teacher_membership_id = team_member.membership_id
                      AND assignment.section_id = target.section_id
                      AND (p_section_id IS NULL OR p_section_id = assignment.section_id)
                  )
                )
                OR (
                  p_target_membership_id IS NULL
                  AND p_section_id IS NOT NULL
                  AND EXISTS (
                    SELECT 1
                    FROM public.school_teacher_assignments assignment
                    JOIN public.school_sections team_section
                      ON team_section.id = assignment.section_id
                     AND team_section.school_id = assignment.school_id
                    JOIN public.school_division_grade_mappings team_mapping
                      ON team_mapping.school_id = team_section.school_id
                     AND team_mapping.grade_label = team_section.grade_label
                     AND team_mapping.division_scope = appointment.division_scope
                    WHERE assignment.school_id = appointment.school_id
                      AND assignment.teacher_membership_id = team_member.membership_id
                      AND assignment.section_id = p_section_id
                  )
                )
              )
          )
        ELSE false
      END
  );
$$;

REVOKE ALL ON FUNCTION public.school_leadership_has_permission(uuid, text, text, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_leadership_has_permission(uuid, text, text, uuid, uuid) TO authenticated;

-- Extend the existing result-read gate to the school-wide Academic Director.
CREATE OR REPLACE FUNCTION public.school_can_view_term_result(p_result_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_term_results result
    JOIN public.school_memberships student
      ON student.id = result.student_membership_id
    WHERE result.id = p_result_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(result.school_id)
        OR EXISTS (
          SELECT 1
          FROM public.school_memberships leader
          JOIN public.school_leadership_appointments appointment
            ON appointment.school_id = leader.school_id
           AND appointment.membership_id = leader.id
          JOIN public.school_division_grade_mappings mapping
            ON mapping.school_id = result.school_id
           AND mapping.division_scope = appointment.division_scope
           AND mapping.grade_label = result.grade_label
          WHERE leader.user_id = auth.uid()
            AND leader.school_id = result.school_id
            AND leader.school_role = 'teacher'
            AND leader.status = 'active'
            AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
            AND appointment.status = 'active'
            AND appointment.permissions @> ARRAY['review_results']::text[]
            AND appointment.start_date <= CURRENT_DATE
            AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
        )
        OR EXISTS (
          SELECT 1
          FROM public.school_memberships leader
          JOIN public.school_leadership_appointments appointment
            ON appointment.school_id = leader.school_id
           AND appointment.membership_id = leader.id
          JOIN public.school_division_grade_mappings mapping
            ON mapping.school_id = result.school_id
           AND mapping.grade_label = result.grade_label
          WHERE leader.user_id = auth.uid()
            AND leader.school_id = result.school_id
            AND leader.school_role = 'teacher'
            AND leader.status = 'active'
            AND appointment.position = 'academic_director'
            AND appointment.status = 'active'
            AND appointment.permissions @> ARRAY['review_results']::text[]
            AND appointment.start_date <= CURRENT_DATE
            AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
        )
        OR (
          result.status = 'published'
          AND student.user_id = auth.uid()
          AND student.status IN ('active', 'suspended')
        )
        OR (
          result.status = 'published'
          AND EXISTS (
            SELECT 1
            FROM public.school_parent_student_links link
            JOIN public.school_memberships parent
              ON parent.id = link.parent_membership_id
            WHERE link.student_membership_id = student.id
              AND link.status = 'active'
              AND parent.user_id = auth.uid()
              AND parent.status = 'active'
          )
        )
        OR EXISTS (
          SELECT 1
          FROM public.school_memberships teacher
          WHERE teacher.user_id = auth.uid()
            AND teacher.school_role = 'teacher'
            AND teacher.status = 'active'
            AND teacher.school_id = result.school_id
            AND public.school_can_teach_subject(result.school_id, result.section_id, result.subject_name)
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.school_can_view_term_result(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_view_term_result(uuid) TO authenticated;

-- Result audit events use the same permission gate, including Academic Directors.
DROP POLICY IF EXISTS school_term_result_events_leadership_read
  ON public.school_term_result_events;
CREATE POLICY school_term_result_events_leadership_read
ON public.school_term_result_events
FOR SELECT TO authenticated
USING (
  public._is_extreme_admin()
  OR public.is_school_manager_or_admin(school_id)
  OR public.school_leadership_has_permission(
    school_id,
    'review_results',
    grade_label,
    student_membership_id,
    section_id
  )
);

COMMIT;

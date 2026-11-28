BEGIN;

-- Academic Directors can coordinate school-wide support using the existing
-- manager-created intervention records. All access is scoped to an active
-- Academic Director appointment with review_results permission and mapped grades.

CREATE OR REPLACE FUNCTION public.school_academic_director_interventions(p_school_id uuid)
RETURNS TABLE (
  intervention_id uuid,
  student_membership_id uuid,
  student_name text,
  school_username text,
  grade_label text,
  section_id uuid,
  section_name text,
  academic_year_id uuid,
  academic_year_name text,
  subject_name text,
  category text,
  concern text,
  action_plan text,
  target_date date,
  status text,
  outcome text,
  created_at timestamptz,
  updated_at timestamptz,
  resolved_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND 'review_results' = ANY(COALESCE(appointment.permissions, ARRAY[]::text[]))
  ) THEN
    RAISE EXCEPTION 'Academic Director result-review permission is required';
  END IF;

  RETURN QUERY
  SELECT
    intervention.id,
    intervention.student_membership_id,
    COALESCE(NULLIF(profile.name, ''), NULLIF(student.school_username, ''), 'Student')::text,
    student.school_username,
    student.grade_label,
    intervention.section_id,
    section.section_name,
    intervention.academic_year_id,
    academic_year.name,
    intervention.subject_name,
    intervention.category,
    intervention.concern,
    intervention.action_plan,
    intervention.target_date,
    intervention.status,
    intervention.outcome,
    intervention.created_at,
    intervention.updated_at,
    intervention.resolved_at
  FROM public.school_academic_interventions intervention
  JOIN public.school_memberships student
    ON student.id = intervention.student_membership_id
   AND student.school_id = intervention.school_id
  JOIN public.school_sections section
    ON section.id = intervention.section_id
   AND section.school_id = intervention.school_id
  JOIN public.school_academic_years academic_year
    ON academic_year.id = intervention.academic_year_id
   AND academic_year.school_id = intervention.school_id
  LEFT JOIN public.profiles profile ON profile.id = student.user_id
  WHERE intervention.school_id = p_school_id
    AND public.school_leadership_has_permission(
      p_school_id, 'review_results', student.grade_label,
      student.id, intervention.section_id
    )
  ORDER BY
    CASE WHEN intervention.status IN ('open', 'in_progress') THEN 0 ELSE 1 END,
    intervention.target_date NULLS LAST,
    intervention.updated_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_academic_director_save_intervention(
  p_school_id uuid,
  p_student_membership_id uuid,
  p_section_id uuid,
  p_academic_year_id uuid,
  p_subject_name text,
  p_category text,
  p_concern text,
  p_action_plan text,
  p_target_date date,
  p_status text,
  p_outcome text DEFAULT '',
  p_intervention_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_actor uuid;
  v_student public.school_memberships%ROWTYPE;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT student.* INTO v_student
  FROM public.school_memberships student
  WHERE student.id = p_student_membership_id
    AND student.school_id = p_school_id
    AND student.school_role = 'student'
    AND student.status IN ('active', 'suspended')
    AND student.section_id = p_section_id;

  IF v_student.id IS NULL OR NOT public.school_leadership_has_permission(
    p_school_id, 'review_results', v_student.grade_label,
    v_student.id, p_section_id
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND 'review_results' = ANY(COALESCE(appointment.permissions, ARRAY[]::text[]))
  ) THEN
    RAISE EXCEPTION 'Active Academic Director result-review permission is required for this student';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.school_sections section
    WHERE section.id = p_section_id
      AND section.school_id = p_school_id
      AND section.academic_year_id = p_academic_year_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.school_academic_years year
    WHERE year.id = p_academic_year_id
      AND year.school_id = p_school_id
  ) THEN
    RAISE EXCEPTION 'Student section and academic year must belong to this school';
  END IF;

  IF trim(COALESCE(p_subject_name, '')) <> '' AND NOT EXISTS (
    SELECT 1
    FROM public.school_sections section
    JOIN public.school_subjects subject
      ON subject.school_id = section.school_id
     AND subject.academic_year_id = section.academic_year_id
     AND subject.grade_label = section.grade_label
     AND subject.active
    WHERE section.id = p_section_id
      AND section.school_id = p_school_id
      AND lower(subject.subject_name) = lower(trim(p_subject_name))
  ) THEN
    RAISE EXCEPTION 'Choose a subject configured for this student section and academic year';
  END IF;

  IF p_category NOT IN ('academic_performance', 'attendance_impact', 'homework_support', 'learning_support', 'other')
    OR length(trim(COALESCE(p_concern, ''))) NOT BETWEEN 5 AND 2000
    OR length(trim(COALESCE(p_action_plan, ''))) NOT BETWEEN 5 AND 3000
    OR p_status NOT IN ('open', 'in_progress', 'resolved', 'closed')
    OR length(COALESCE(p_outcome, '')) > 3000 THEN
    RAISE EXCEPTION 'Intervention details or status are invalid';
  END IF;

  IF p_status IN ('resolved', 'closed') AND length(trim(COALESCE(p_outcome, ''))) < 5 THEN
    RAISE EXCEPTION 'Record an outcome before resolving or closing an intervention';
  END IF;

  v_actor := public.school_my_membership_id(p_school_id);
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Active school membership required';
  END IF;

  IF p_intervention_id IS NULL THEN
    INSERT INTO public.school_academic_interventions (
      school_id, student_membership_id, section_id, academic_year_id,
      subject_name, category, concern, action_plan, target_date,
      status, outcome, created_by_membership_id, updated_by_membership_id,
      resolved_at
    ) VALUES (
      p_school_id, p_student_membership_id, p_section_id, p_academic_year_id,
      trim(COALESCE(p_subject_name, '')), p_category, trim(p_concern),
      trim(p_action_plan), p_target_date, p_status, COALESCE(p_outcome, ''),
      v_actor, v_actor,
      CASE WHEN p_status IN ('resolved', 'closed') THEN now() ELSE NULL END
    ) RETURNING id INTO v_id;
  ELSE
    UPDATE public.school_academic_interventions
    SET student_membership_id = p_student_membership_id,
        section_id = p_section_id,
        academic_year_id = p_academic_year_id,
        subject_name = trim(COALESCE(p_subject_name, '')),
        category = p_category,
        concern = trim(p_concern),
        action_plan = trim(p_action_plan),
        target_date = p_target_date,
        status = p_status,
        outcome = COALESCE(p_outcome, ''),
        updated_by_membership_id = v_actor,
        updated_at = now(),
        resolved_at = CASE
          WHEN p_status IN ('resolved', 'closed') THEN COALESCE(resolved_at, now())
          ELSE NULL
        END
    WHERE id = p_intervention_id
      AND school_id = p_school_id
      AND student_membership_id = p_student_membership_id
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Academic intervention not found for this student in this school';
    END IF;
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.school_academic_director_interventions(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_academic_director_save_intervention(uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_interventions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_academic_director_save_intervention(uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,uuid) TO authenticated;

COMMENT ON FUNCTION public.school_academic_director_interventions(uuid) IS
  'School-scoped Academic Director view of existing student support plans; requires active appointment and review_results permission.';
COMMENT ON FUNCTION public.school_academic_director_save_intervention(uuid,uuid,uuid,uuid,text,text,text,text,date,text,text,uuid) IS
  'Audited Academic Director create/update workflow for existing school academic intervention records.';

COMMIT;

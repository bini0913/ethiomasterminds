BEGIN;

CREATE OR REPLACE FUNCTION public.school_academic_director_curriculum_coverage(p_school_id uuid)
RETURNS TABLE (
  academic_year_id uuid,
  academic_year_name text,
  division_scope text,
  grade_label text,
  subject_name text,
  unit_id uuid,
  unit_code text,
  unit_title text,
  sequence_number integer,
  expected_start date,
  expected_end date,
  source_verification text,
  section_id uuid,
  section_name text,
  progress_status text,
  teacher_name text,
  progress_updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_school_id IS NULL THEN
    RAISE EXCEPTION 'A school is required';
  END IF;
  IF NOT EXISTS (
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
      AND 'view_curriculum' = ANY(appointment.permissions)
  ) THEN
    RAISE EXCEPTION 'Active Academic Director curriculum permission is required';
  END IF;

  RETURN QUERY
  SELECT
    unit.academic_year_id,
    year.name::text,
    mapping.division_scope::text,
    unit.grade_label::text,
    unit.subject_name::text,
    unit.id,
    unit.unit_code::text,
    unit.title::text,
    unit.sequence_number,
    unit.expected_start,
    unit.expected_end,
    unit.source_verification::text,
    section.id,
    section.section_name::text,
    progress.status::text,
    profile.name::text,
    progress.updated_at
  FROM public.school_curriculum_units unit
  JOIN public.school_academic_years year
    ON year.id = unit.academic_year_id
   AND year.school_id = unit.school_id
  JOIN public.school_division_grade_mappings mapping
    ON mapping.school_id = unit.school_id
   AND mapping.grade_label = unit.grade_label
  LEFT JOIN public.school_sections section
    ON section.school_id = unit.school_id
   AND section.academic_year_id = unit.academic_year_id
   AND section.grade_label = unit.grade_label
  LEFT JOIN public.school_curriculum_progress progress
    ON progress.school_id = unit.school_id
   AND progress.unit_id = unit.id
   AND progress.section_id = section.id
  LEFT JOIN public.school_memberships teacher
    ON teacher.id = progress.teacher_membership_id
   AND teacher.school_id = unit.school_id
  LEFT JOIN public.profiles profile
    ON profile.id = teacher.user_id
  WHERE unit.school_id = p_school_id
    AND unit.is_active
    AND public.school_leadership_has_permission(
      p_school_id, 'view_curriculum', unit.grade_label, NULL, section.id
    )
  ORDER BY mapping.division_scope, unit.grade_label, unit.subject_name,
    unit.sequence_number, section.section_name;
END;
$$;

REVOKE ALL ON FUNCTION public.school_academic_director_curriculum_coverage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_curriculum_coverage(uuid) TO authenticated;

COMMIT;

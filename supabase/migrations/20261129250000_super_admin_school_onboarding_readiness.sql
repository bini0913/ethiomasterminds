-- Provide a network-scoped, aggregate onboarding checklist for each school.
-- This is an oversight view only: it exposes no student or staff names, grades,
-- marks, notes, or individual records.
CREATE OR REPLACE FUNCTION public.super_admin_get_school_onboarding_readiness(p_school_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_school public.schools%ROWTYPE;
  v_manager_count integer := 0;
  v_current_year_count integer := 0;
  v_section_count integer := 0;
  v_subject_count integer := 0;
  v_teacher_count integer := 0;
  v_leadership_count integer := 0;
  v_core_ready boolean := false;
BEGIN
  IF NOT public._is_super_admin() THEN
    RAISE EXCEPTION 'Super Admin access required';
  END IF;

  SELECT s.* INTO v_school
  FROM public.schools s
  WHERE s.id = p_school_id
    AND s.network_id = public.school_network_id();

  IF NOT FOUND THEN
    RAISE EXCEPTION 'School is outside the current network';
  END IF;

  SELECT count(*)::integer INTO v_manager_count
  FROM public.school_memberships sm
  WHERE sm.school_id = p_school_id
    AND sm.school_role = 'manager'
    AND sm.status = 'active';

  SELECT count(*)::integer INTO v_current_year_count
  FROM public.school_academic_years ay
  WHERE ay.school_id = p_school_id
    AND ay.is_current = true;

  SELECT count(*)::integer INTO v_section_count
  FROM public.school_sections ss
  JOIN public.school_academic_years ay
    ON ay.id = ss.academic_year_id
   AND ay.school_id = p_school_id
   AND ay.is_current = true
  WHERE ss.school_id = p_school_id;

  SELECT count(*)::integer INTO v_subject_count
  FROM public.school_subjects subject
  JOIN public.school_academic_years ay
    ON ay.id = subject.academic_year_id
   AND ay.school_id = p_school_id
   AND ay.is_current = true
  WHERE subject.school_id = p_school_id
    AND subject.active = true;

  SELECT count(*)::integer INTO v_teacher_count
  FROM public.school_memberships sm
  WHERE sm.school_id = p_school_id
    AND sm.school_role = 'teacher'
    AND sm.status = 'active';

  SELECT count(*)::integer INTO v_leadership_count
  FROM public.school_leadership_appointments appointment
  WHERE appointment.school_id = p_school_id
    AND appointment.status = 'active'
    AND appointment.start_date <= current_date
    AND (appointment.end_date IS NULL OR appointment.end_date >= current_date);

  v_core_ready := v_manager_count > 0
    AND v_current_year_count = 1
    AND v_section_count > 0
    AND v_subject_count > 0
    AND v_teacher_count > 0;

  RETURN jsonb_build_object(
    'school_id', v_school.id,
    'school_name', v_school.name,
    'school_code', v_school.school_code,
    'school_status', v_school.status,
    'readiness_status', CASE WHEN v_core_ready THEN 'ready' ELSE 'setup_needed' END,
    'manager_count', v_manager_count,
    'current_academic_year_count', v_current_year_count,
    'current_section_count', v_section_count,
    'active_subject_count', v_subject_count,
    'active_teacher_count', v_teacher_count,
    'active_leadership_appointment_count', v_leadership_count,
    'checks', jsonb_build_array(
      jsonb_build_object(
        'key', 'manager',
        'label', 'Active School Manager',
        'complete', v_manager_count > 0,
        'detail', CASE WHEN v_manager_count > 0
          THEN v_manager_count::text || ' active Manager membership(s)'
          ELSE 'Assign or provision a School Manager'
        END
      ),
      jsonb_build_object(
        'key', 'academic_year',
        'label', 'Current academic year',
        'complete', v_current_year_count = 1,
        'detail', CASE WHEN v_current_year_count = 1
          THEN 'Exactly one current academic year is configured'
          WHEN v_current_year_count = 0
          THEN 'The School Manager must activate the academic year'
          ELSE 'Review the school setup: multiple academic years are marked current'
        END
      ),
      jsonb_build_object(
        'key', 'sections',
        'label', 'Current-year classes and sections',
        'complete', v_section_count > 0,
        'detail', v_section_count::text || ' section(s) in the current academic year'
      ),
      jsonb_build_object(
        'key', 'subjects',
        'label', 'Active curriculum subjects',
        'complete', v_subject_count > 0,
        'detail', v_subject_count::text || ' active subject(s) in the current academic year'
      ),
      jsonb_build_object(
        'key', 'teachers',
        'label', 'Active teaching staff',
        'complete', v_teacher_count > 0,
        'detail', v_teacher_count::text || ' active teacher membership(s)'
      ),
      jsonb_build_object(
        'key', 'leadership',
        'label', 'Active school leadership appointments',
        'complete', v_leadership_count > 0,
        'detail', v_leadership_count::text || ' active appointment(s); review leadership coverage in the school portal'
      )
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_get_school_onboarding_readiness(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_get_school_onboarding_readiness(uuid) TO authenticated;

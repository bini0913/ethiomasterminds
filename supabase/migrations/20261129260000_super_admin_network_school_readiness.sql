-- Network-wide school onboarding readiness for Super Admin oversight.
-- Returns aggregate school setup indicators only; no individual records or marks.
CREATE OR REPLACE FUNCTION public.super_admin_get_network_school_readiness()
RETURNS TABLE (
  school_id uuid,
  school_name text,
  school_code text,
  school_status text,
  readiness_status text,
  manager_count integer,
  current_academic_year_count integer,
  current_section_count integer,
  active_subject_count integer,
  active_teacher_count integer,
  active_leadership_appointment_count integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NOT public._is_super_admin() THEN
    RAISE EXCEPTION 'Super Admin access required';
  END IF;

  RETURN QUERY
  SELECT
    s.id,
    s.name::text,
    s.school_code::text,
    s.status::text,
    CASE WHEN readiness.manager_count > 0
      AND readiness.current_year_count = 1
      AND readiness.section_count > 0
      AND readiness.subject_count > 0
      AND readiness.teacher_count > 0
      THEN 'ready'::text ELSE 'setup_needed'::text END,
    readiness.manager_count,
    readiness.current_year_count,
    readiness.section_count,
    readiness.subject_count,
    readiness.teacher_count,
    readiness.leadership_count
  FROM public.schools s
  CROSS JOIN LATERAL (
    SELECT
      (SELECT count(*)::integer FROM public.school_memberships sm
       WHERE sm.school_id = s.id AND sm.school_role = 'manager' AND sm.status = 'active') AS manager_count,
      (SELECT count(*)::integer FROM public.school_academic_years ay
       WHERE ay.school_id = s.id AND ay.is_current = true) AS current_year_count,
      (SELECT count(*)::integer FROM public.school_sections ss
       JOIN public.school_academic_years ay
         ON ay.id = ss.academic_year_id AND ay.school_id = s.id AND ay.is_current = true
       WHERE ss.school_id = s.id) AS section_count,
      (SELECT count(*)::integer FROM public.school_subjects subject
       JOIN public.school_academic_years ay
         ON ay.id = subject.academic_year_id AND ay.school_id = s.id AND ay.is_current = true
       WHERE subject.school_id = s.id AND subject.active = true) AS subject_count,
      (SELECT count(*)::integer FROM public.school_memberships sm
       WHERE sm.school_id = s.id AND sm.school_role = 'teacher' AND sm.status = 'active') AS teacher_count,
      (SELECT count(*)::integer FROM public.school_leadership_appointments appointment
       WHERE appointment.school_id = s.id AND appointment.status = 'active'
         AND appointment.start_date <= current_date
         AND (appointment.end_date IS NULL OR appointment.end_date >= current_date)) AS leadership_count
  ) AS readiness
  WHERE s.network_id = public.school_network_id()
  ORDER BY s.name, s.school_code;
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_get_network_school_readiness() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_get_network_school_readiness() TO authenticated;

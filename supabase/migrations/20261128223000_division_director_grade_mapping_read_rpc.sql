-- Provide an appointment-guarded read path for Division Directors' mapped grade options.
-- Appointment authority, not the underlying staff membership role, determines access.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_list_division_grade_mappings(p_school_id uuid)
RETURNS TABLE(id uuid, grade_label text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT mapping.id, mapping.grade_label
  FROM public.school_division_grade_mappings AS mapping
  WHERE mapping.school_id = p_school_id
    AND auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.school_leadership_appointments AS appointment
      JOIN public.school_memberships AS director
        ON director.id = appointment.membership_id
       AND director.school_id = appointment.school_id
      WHERE appointment.school_id = mapping.school_id
        AND director.user_id = auth.uid()
        AND director.status = 'active'
        AND appointment.position IN (
          'kg_director', 'elementary_director',
          'middle_school_director', 'high_school_director'
        )
        AND appointment.division_scope = mapping.division_scope
        AND appointment.status = 'active'
        AND appointment.permissions @> ARRAY['view_students']::text[]
        AND appointment.start_date <= CURRENT_DATE
        AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
    )
  ORDER BY mapping.grade_label;
$$;

REVOKE ALL ON FUNCTION public.school_list_division_grade_mappings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_list_division_grade_mappings(uuid) TO authenticated;

COMMIT;

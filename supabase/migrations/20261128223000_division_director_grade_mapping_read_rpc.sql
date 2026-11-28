-- Provide an appointment-guarded read path for Division Directors' mapped grade options.
-- This avoids relying on broad school-membership visibility for enrollment controls.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_list_division_grade_mappings(p_school_id uuid)
RETURNS TABLE(id uuid, grade_label text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT mapping.id, mapping.grade_label
  FROM public.school_division_grade_mappings mapping
  WHERE mapping.school_id = p_school_id
    AND EXISTS (
      SELECT 1
      FROM public.school_memberships director
      JOIN public.school_leadership_appointments appointment
        ON appointment.school_id = director.school_id
       AND appointment.membership_id = director.id
      WHERE director.school_id = p_school_id
        AND director.user_id = auth.uid()
        AND director.school_role = 'teacher'
        AND director.status = 'active'
        AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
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

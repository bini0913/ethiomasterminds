-- Provide an appointment-guarded read path for Division Directors' mapped grade options.
-- Reuse the canonical leadership permission evaluator so this read path has the
-- same appointment, date, membership, permission, and grade-scope semantics as
-- the rest of the school leadership RLS policies.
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
        AND appointment.status = 'active'
        AND appointment.position IN (
          'kg_director', 'elementary_director',
          'middle_school_director', 'high_school_director'
        )
        AND appointment.division_scope = mapping.division_scope
        AND public.school_leadership_has_permission(
          p_school_id,
          'view_students',
          mapping.grade_label,
          NULL,
          NULL
        )
    )
  ORDER BY mapping.grade_label;
$$;

REVOKE ALL ON FUNCTION public.school_list_division_grade_mappings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_list_division_grade_mappings(uuid) TO authenticated;

COMMIT;

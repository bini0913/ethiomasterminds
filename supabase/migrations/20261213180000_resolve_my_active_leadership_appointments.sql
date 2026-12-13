-- Resolve leadership appointments against the database calendar and only for the
-- authenticated user's active school memberships. This avoids browser timezone
-- differences and keeps appointment discovery within a narrow security boundary.
CREATE OR REPLACE FUNCTION public.school_get_my_active_leadership_appointments()
RETURNS TABLE (
  id uuid,
  school_id uuid,
  membership_id uuid,
  "position" text,
  division_scope text,
  team_name text,
  permissions text[],
  status text,
  start_date date,
  end_date date
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    appointment.id,
    appointment.school_id,
    appointment.membership_id,
    appointment.position,
    appointment.division_scope,
    appointment.team_name,
    appointment.permissions,
    appointment.status,
    appointment.start_date,
    appointment.end_date
  FROM public.school_leadership_appointments AS appointment
  JOIN public.school_memberships AS membership
    ON membership.id = appointment.membership_id
   AND membership.school_id = appointment.school_id
  WHERE membership.user_id = auth.uid()
    AND membership.status = 'active'
    AND appointment.status = 'active'
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ORDER BY appointment.start_date DESC, appointment.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.school_get_my_active_leadership_appointments() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.school_get_my_active_leadership_appointments() TO authenticated;

-- HR Director appointments use a Finance membership for their read-only
-- oversight scope, but that appointment must not grant payment operations.
-- HR read access remains available through school_hr_director_has_finance_permission.

CREATE OR REPLACE FUNCTION public.school_is_finance(p_school_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
  SELECT public._is_extreme_admin()
    OR EXISTS (
      SELECT 1
      FROM public.school_memberships finance_membership
      WHERE finance_membership.school_id = p_school_id
        AND finance_membership.user_id = auth.uid()
        AND finance_membership.school_role = 'finance'
        AND finance_membership.status = 'active'
        AND NOT EXISTS (
          SELECT 1
          FROM public.school_leadership_appointments appointment
          WHERE appointment.school_id = finance_membership.school_id
            AND appointment.membership_id = finance_membership.id
            AND appointment.position = 'hr_director'
            AND appointment.status = 'active'
            AND appointment.start_date <= CURRENT_DATE
            AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
        )
    );
$function$;

REVOKE ALL ON FUNCTION public.school_is_finance(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_is_finance(uuid) TO authenticated;

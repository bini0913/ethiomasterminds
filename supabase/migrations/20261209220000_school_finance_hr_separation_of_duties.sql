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


-- A parent reminder must not reveal an unpublished invoice. Resolve the active
-- parent account at send time so revoked/inactive links never receive notices.
CREATE OR REPLACE FUNCTION public.school_send_fee_reminder(
  p_invoice_id uuid, p_message text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice public.school_student_invoices%ROWTYPE;
  v_count integer;
BEGIN
  SELECT * INTO v_invoice
  FROM public.school_student_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF v_invoice.id IS NULL OR NOT public.school_is_finance(v_invoice.school_id) THEN
    RAISE EXCEPTION 'School Finance permission required';
  END IF;
  IF v_invoice.published_at IS NULL THEN
    RAISE EXCEPTION 'Invoice must be published before parent reminders can be sent';
  END IF;
  IF v_invoice.balance <= 0 THEN
    RAISE EXCEPTION 'This invoice has no outstanding balance';
  END IF;

  INSERT INTO public.school_parent_notifications(
    school_id, parent_membership_id, student_membership_id,
    notification_type, title, message
  )
  SELECT link.school_id, link.parent_membership_id, v_invoice.student_membership_id,
         'fee', 'School fee payment reminder',
         coalesce(nullif(trim(p_message), ''),
           'Reminder: invoice ' || v_invoice.invoice_number || ' has an outstanding balance of ' ||
           v_invoice.currency || ' ' || v_invoice.balance::text || '.')
  FROM public.school_parent_student_links link
  JOIN public.school_memberships parent
    ON parent.id = link.parent_membership_id
   AND parent.school_id = link.school_id
   AND parent.school_role = 'parent'
   AND parent.status = 'active'
  WHERE link.school_id = v_invoice.school_id
    AND link.student_membership_id = v_invoice.student_membership_id
    AND link.status = 'active';

  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'No active linked parent account is available for this published invoice';
  END IF;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.school_send_fee_reminder(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_send_fee_reminder(uuid, text) TO authenticated;

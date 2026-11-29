-- HR Director review and publication of Finance-prepared parent invoices.
-- Historical invoices are grandfathered as published so existing parent access is preserved.
ALTER TABLE public.school_student_invoices
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

UPDATE public.school_student_invoices
SET published_at = created_at,
    published_by = created_by
WHERE published_at IS NULL;

CREATE INDEX IF NOT EXISTS school_student_invoices_publication_idx
  ON public.school_student_invoices(school_id, published_at, created_at DESC);

CREATE OR REPLACE FUNCTION public.school_hr_director_has_finance_permission(p_school_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $hr_finance_access$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'hr_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.school_role = 'finance'
      AND leader.status = 'active'
      AND 'view_finance_summary' = ANY(appointment.permissions)
  );
$hr_finance_access$;

CREATE OR REPLACE FUNCTION public.school_can_view_school_finance(p_school_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public._is_extreme_admin()
    OR public.is_school_manager_or_admin(p_school_id)
    OR public.school_is_finance(p_school_id)
    OR public.school_hr_director_has_finance_permission(p_school_id);
$$;

CREATE OR REPLACE FUNCTION public.school_can_view_invoice(p_invoice_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_student_invoices invoice
    JOIN public.school_memberships student ON student.id = invoice.student_membership_id
    WHERE invoice.id = p_invoice_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(invoice.school_id)
        OR public.school_is_finance(invoice.school_id)
        OR public.school_hr_director_has_finance_permission(invoice.school_id)
        OR (
          invoice.published_at IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM public.school_parent_student_links link
            JOIN public.school_memberships parent ON parent.id = link.parent_membership_id
            WHERE link.school_id = invoice.school_id
              AND link.student_membership_id = student.id
              AND link.status = 'active'
              AND parent.school_id = invoice.school_id
              AND parent.user_id = auth.uid()
              AND parent.school_role = 'parent'
              AND parent.status = 'active'
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.school_can_view_payment(p_payment_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_fee_payments payment
    JOIN public.school_student_invoices invoice ON invoice.id = payment.invoice_id
    JOIN public.school_memberships student ON student.id = invoice.student_membership_id
    WHERE payment.id = p_payment_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(payment.school_id)
        OR public.school_is_finance(payment.school_id)
        OR public.school_hr_director_has_finance_permission(payment.school_id)
        OR (
          invoice.published_at IS NOT NULL
          AND EXISTS (
            SELECT 1
            FROM public.school_parent_student_links link
            JOIN public.school_memberships parent ON parent.id = link.parent_membership_id
            WHERE link.school_id = payment.school_id
              AND link.student_membership_id = student.id
              AND link.status = 'active'
              AND parent.school_id = payment.school_id
              AND parent.user_id = auth.uid()
              AND parent.school_role = 'parent'
              AND parent.status = 'active'
          )
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.school_notify_parent_invoice_published()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $invoice_publish_notify$
BEGIN
  IF OLD.published_at IS NULL AND NEW.published_at IS NOT NULL THEN
    INSERT INTO public.school_parent_notifications(
      school_id, parent_membership_id, student_membership_id, notification_type, title, message
    )
    SELECT link.school_id, link.parent_membership_id, NEW.student_membership_id,
           'fee', 'School fee invoice published',
           'Invoice ' || NEW.invoice_number || ' is now available. Amount due: ' ||
           NEW.currency || ' ' || NEW.balance::text ||
           CASE WHEN NEW.due_date IS NOT NULL THEN '. Due date: ' || NEW.due_date::text ELSE '.' END
    FROM public.school_parent_student_links link
    JOIN public.school_memberships parent
      ON parent.id = link.parent_membership_id
     AND parent.school_id = link.school_id
     AND parent.school_role = 'parent'
     AND parent.status = 'active'
    WHERE link.school_id = NEW.school_id
      AND link.student_membership_id = NEW.student_membership_id
      AND link.status = 'active';

    -- Payments accepted before publication are also surfaced to parents now that
    -- the invoice becomes visible; subsequent payments notify through the ledger trigger.
    INSERT INTO public.school_parent_notifications(
      school_id, parent_membership_id, student_membership_id, notification_type, title, message
    )
    SELECT link.school_id, link.parent_membership_id, NEW.student_membership_id,
           'fee', 'School payment recorded',
           'Payment receipt ' || payment.receipt_number || ' for ' ||
           NEW.currency || ' ' || payment.amount::text || ' was recorded.'
    FROM public.school_fee_payments payment
    JOIN public.school_parent_student_links link
      ON link.school_id = NEW.school_id
     AND link.student_membership_id = NEW.student_membership_id
     AND link.status = 'active'
    JOIN public.school_memberships parent
      ON parent.id = link.parent_membership_id
     AND parent.school_id = link.school_id
     AND parent.school_role = 'parent'
     AND parent.status = 'active'
    WHERE payment.invoice_id = NEW.id
      AND payment.school_id = NEW.school_id
      AND payment.status = 'confirmed';
  END IF;
  RETURN NEW;
END;
$invoice_publish_notify$;
CREATE OR REPLACE FUNCTION public.school_notify_parent_payment_recorded()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $payment_notify$
DECLARE
  v_invoice public.school_student_invoices%ROWTYPE;
  v_notify boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_notify := NEW.status = 'confirmed';
  ELSIF TG_OP = 'UPDATE' THEN
    v_notify := NEW.status = 'confirmed' AND OLD.status IS DISTINCT FROM NEW.status;
  END IF;

  IF v_notify THEN
    SELECT * INTO v_invoice
    FROM public.school_student_invoices
    WHERE id = NEW.invoice_id AND school_id = NEW.school_id;

    IF v_invoice.published_at IS NOT NULL THEN
      INSERT INTO public.school_parent_notifications(
        school_id, parent_membership_id, student_membership_id, notification_type, title, message
      )
      SELECT link.school_id, link.parent_membership_id, v_invoice.student_membership_id,
             'fee', 'School payment recorded',
             'Payment receipt ' || NEW.receipt_number || ' for ' ||
             v_invoice.currency || ' ' || NEW.amount::text || ' was recorded.'
      FROM public.school_parent_student_links link
      JOIN public.school_memberships parent
        ON parent.id = link.parent_membership_id
       AND parent.school_id = link.school_id
       AND parent.school_role = 'parent'
       AND parent.status = 'active'
      WHERE link.school_id = v_invoice.school_id
        AND link.student_membership_id = v_invoice.student_membership_id
        AND link.status = 'active';
    END IF;
  END IF;
  RETURN NEW;
END;
$payment_notify$;
CREATE OR REPLACE FUNCTION public.school_record_invoice_publication_audit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.published_at IS NULL AND NEW.published_at IS NOT NULL THEN
    INSERT INTO public.school_finance_audit_events(
      school_id, actor_id, entity_type, entity_id, event_type, details
    )
    VALUES (
      NEW.school_id, NEW.published_by, 'invoice', NEW.id, 'invoice_published',
      jsonb_build_object(
        'invoice_number', NEW.invoice_number,
        'published_at', NEW.published_at,
        'parent_notifications_created', (
          SELECT count(*)
          FROM public.school_parent_notifications notification
          WHERE notification.school_id = NEW.school_id
            AND notification.student_membership_id = NEW.student_membership_id
            AND notification.notification_type = 'fee'
            AND notification.title = 'School fee invoice published'
            AND notification.message LIKE '%' || NEW.invoice_number || '%'
        )
      )
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_hr_publish_student_invoice(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_invoice public.school_student_invoices%ROWTYPE;
  v_parent_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  SELECT * INTO v_invoice
  FROM public.school_student_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF v_invoice.id IS NULL THEN
    RAISE EXCEPTION 'Invoice not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = v_invoice.school_id
      AND appointment.position = 'hr_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.school_role = 'finance'
      AND leader.status = 'active'
      AND 'view_finance_summary' = ANY(appointment.permissions)
  ) THEN
    RAISE EXCEPTION 'An active HR Director appointment with finance oversight permission is required';
  END IF;

  IF v_invoice.published_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'invoice_id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'published', true,
      'already_published', true,
      'published_at', v_invoice.published_at
    );
  END IF;

  SELECT count(*) INTO v_parent_count
  FROM public.school_parent_student_links link
  JOIN public.school_memberships parent
    ON parent.id = link.parent_membership_id
   AND parent.school_id = link.school_id
   AND parent.school_role = 'parent'
   AND parent.status = 'active'
  WHERE link.school_id = v_invoice.school_id
    AND link.student_membership_id = v_invoice.student_membership_id
    AND link.status = 'active';

  IF v_parent_count = 0 THEN
    RAISE EXCEPTION 'This student has no active linked parent account. Ask the School Manager to verify the parent link before publishing';
  END IF;

  UPDATE public.school_student_invoices
  SET published_at = now(),
      published_by = auth.uid(),
      updated_at = now()
  WHERE id = v_invoice.id
    AND published_at IS NULL
  RETURNING * INTO v_invoice;

  RETURN jsonb_build_object(
    'invoice_id', v_invoice.id,
    'invoice_number', v_invoice.invoice_number,
    'published', true,
    'already_published', false,
    'published_at', v_invoice.published_at,
    'parent_count', v_parent_count
  );
END;
$$;

DROP TRIGGER IF EXISTS school_invoice_notify_parent ON public.school_student_invoices;
DROP TRIGGER IF EXISTS school_invoice_notify_parent_published ON public.school_student_invoices;
CREATE TRIGGER school_invoice_notify_parent_published
AFTER UPDATE OF published_at ON public.school_student_invoices
FOR EACH ROW EXECUTE FUNCTION public.school_notify_parent_invoice_published();

DROP TRIGGER IF EXISTS school_invoice_publication_audit ON public.school_student_invoices;
CREATE TRIGGER school_invoice_publication_audit
AFTER UPDATE OF published_at ON public.school_student_invoices
FOR EACH ROW EXECUTE FUNCTION public.school_record_invoice_publication_audit();

DROP POLICY IF EXISTS school_finance_audit_read ON public.school_finance_audit_events;
CREATE POLICY school_finance_audit_read ON public.school_finance_audit_events
FOR SELECT TO authenticated
USING (
  public._is_extreme_admin()
  OR public.is_school_manager_or_admin(school_id)
  OR public.school_is_finance(school_id)
  OR public.school_hr_director_has_finance_permission(school_id)
);

CREATE OR REPLACE FUNCTION public.school_hr_get_invoice_publication_queue(p_school_id uuid)
RETURNS TABLE (
  id uuid,
  student_membership_id uuid,
  invoice_number text,
  description text,
  amount numeric,
  paid_amount numeric,
  balance numeric,
  currency text,
  due_date date,
  status text,
  published_at timestamptz,
  published_by uuid,
  created_at timestamptz,
  student_display_name text,
  grade_label text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $hr_queue$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'hr_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.school_role = 'finance'
      AND leader.status = 'active'
      AND 'view_finance_summary' = ANY(appointment.permissions)
  ) THEN
    RAISE EXCEPTION 'An active HR Director appointment with finance oversight permission is required';
  END IF;

  RETURN QUERY
  SELECT invoice.id, invoice.student_membership_id, invoice.invoice_number,
         invoice.description, invoice.amount, invoice.paid_amount, invoice.balance,
         invoice.currency, invoice.due_date, invoice.status, invoice.published_at,
         invoice.published_by, invoice.created_at,
         COALESCE(NULLIF(profile.name, ''), student.school_username, 'Student') AS student_display_name,
         student.grade_label
  FROM public.school_student_invoices invoice
  JOIN public.school_memberships student
    ON student.id = invoice.student_membership_id
   AND student.school_id = invoice.school_id
  LEFT JOIN public.profiles profile ON profile.id = student.user_id
  WHERE invoice.school_id = p_school_id
  ORDER BY invoice.created_at DESC
  LIMIT 1000;
END;
$hr_queue$;
REVOKE ALL ON FUNCTION public.school_hr_director_has_finance_permission(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_hr_director_has_finance_permission(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.school_notify_parent_payment_recorded() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_notify_parent_invoice_published() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_record_invoice_publication_audit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_hr_publish_student_invoice(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_hr_get_invoice_publication_queue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_hr_publish_student_invoice(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_hr_get_invoice_publication_queue(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.school_can_view_school_finance(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_can_view_invoice(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_can_view_payment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_can_view_school_finance(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_can_view_invoice(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_can_view_payment(uuid) TO authenticated;

-- Invoice edits are only allowed through guarded finance/publication RPCs.
REVOKE UPDATE ON public.school_student_invoices FROM authenticated;

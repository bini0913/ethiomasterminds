-- HR Director Part 11: staff leave self-service and separation of duties.
BEGIN;

CREATE OR REPLACE FUNCTION public.school_hr_review_staff_leave(
  p_request_id uuid,p_approve boolean,p_note text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_request public.school_staff_leave_requests%ROWTYPE;
  v_actor public.school_memberships%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_request FROM public.school_staff_leave_requests WHERE id=p_request_id FOR UPDATE;
  IF v_request.id IS NULL OR v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Pending leave request not found';
  END IF;
  SELECT * INTO v_actor FROM public.school_memberships
  WHERE school_id=v_request.school_id AND user_id=auth.uid()
    AND school_role='finance' AND status='active' LIMIT 1;
  IF v_actor.id IS NULL OR NOT public.school_leadership_has_permission(v_request.school_id,'review_staff_leave') THEN
    RAISE EXCEPTION 'Active HR Director leave-review permission is required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.school_memberships own_membership WHERE own_membership.id=v_request.staff_membership_id AND own_membership.user_id=auth.uid()) THEN
    RAISE EXCEPTION 'HR Directors cannot review their own leave requests';
  END IF;
  IF length(coalesce(p_note,'')) > 1000 THEN RAISE EXCEPTION 'Review note is too long'; END IF;
  UPDATE public.school_staff_leave_requests
  SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      reviewed_by_membership_id=v_actor.id,reviewed_at=now(),review_note=nullif(trim(p_note),'')
  WHERE id=p_request_id;
  RETURN true;
END;
$$;

COMMIT;

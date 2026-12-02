-- School Teacher Part 7: private behavior review history and homeroom support follow-ups.
-- All writes are performed through guarded RPCs; the browser never writes audit rows.

ALTER TABLE public.school_behavior_reports
  ADD CONSTRAINT school_behavior_reports_review_note_length
  CHECK (review_note IS NULL OR length(trim(review_note)) <= 1000);

CREATE TABLE public.school_behavior_report_review_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  report_id uuid NOT NULL REFERENCES public.school_behavior_reports(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status text NOT NULL,
  new_status text NOT NULL,
  previous_review_note text,
  new_review_note text,
  changed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (previous_status IN ('pending', 'approved', 'rejected')),
  CHECK (new_status IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX school_behavior_report_review_history_report_idx
  ON public.school_behavior_report_review_history(report_id, changed_at DESC);

CREATE TABLE public.school_behavior_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  report_id uuid NOT NULL REFERENCES public.school_behavior_reports(id) ON DELETE RESTRICT,
  student_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  section_id uuid NOT NULL REFERENCES public.school_sections(id) ON DELETE RESTRICT,
  assigned_to_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  follow_up_type text NOT NULL CHECK (follow_up_type IN ('check_in', 'parent_meeting', 'learning_support', 'counseling_referral', 'monitoring')),
  due_date date NOT NULL,
  notes text NOT NULL CHECK (length(trim(notes)) BETWEEN 3 AND 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  outcome text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (outcome IS NULL OR length(trim(outcome)) <= 2000),
  CHECK ((status = 'completed') = (completed_at IS NOT NULL))
);

CREATE INDEX school_behavior_followups_assignee_idx
  ON public.school_behavior_followups(school_id, assigned_to_membership_id, status, due_date);

CREATE TABLE public.school_behavior_followup_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  followup_id uuid NOT NULL REFERENCES public.school_behavior_followups(id) ON DELETE RESTRICT,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_status text,
  new_status text NOT NULL,
  previous_outcome text,
  new_outcome text,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX school_behavior_followup_history_followup_idx
  ON public.school_behavior_followup_history(followup_id, changed_at DESC);

ALTER TABLE public.school_behavior_report_review_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_behavior_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_behavior_followup_history ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.school_can_manage_behavior_followup(p_report_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.school_behavior_reports report
    WHERE report.id = p_report_id
      AND report.status = 'approved'
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(report.school_id)
        OR public.school_is_homeroom_teacher(report.school_id, report.section_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.school_can_view_behavior_followup(p_followup_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_behavior_followups followup
    WHERE followup.id = p_followup_id
      AND (
        public._is_extreme_admin()
        OR public.is_school_manager_or_admin(followup.school_id)
        OR public.school_is_homeroom_teacher(followup.school_id, followup.section_id)
      )
  );
$$;

CREATE POLICY school_behavior_report_review_history_leadership_read
  ON public.school_behavior_report_review_history
  FOR SELECT TO authenticated
  USING (public._is_extreme_admin() OR public.is_school_manager_or_admin(school_id));

CREATE POLICY school_behavior_followups_scoped_read
  ON public.school_behavior_followups
  FOR SELECT TO authenticated
  USING (public.school_can_view_behavior_followup(id));

CREATE POLICY school_behavior_followup_history_scoped_read
  ON public.school_behavior_followup_history
  FOR SELECT TO authenticated
  USING (
    public._is_extreme_admin()
    OR public.is_school_manager_or_admin(school_id)
    OR EXISTS (
      SELECT 1 FROM public.school_behavior_followups followup
      WHERE followup.id = followup_id
        AND public.school_is_homeroom_teacher(followup.school_id, followup.section_id)
    )
  );

CREATE OR REPLACE FUNCTION public.school_audit_behavior_report_review()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.review_note IS DISTINCT FROM OLD.review_note THEN
    INSERT INTO public.school_behavior_report_review_history(
      school_id, report_id, actor_user_id, previous_status, new_status,
      previous_review_note, new_review_note
    ) VALUES (
      NEW.school_id, NEW.id, auth.uid(), OLD.status, NEW.status,
      OLD.review_note, NEW.review_note
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER school_behavior_report_review_audit
AFTER UPDATE ON public.school_behavior_reports
FOR EACH ROW EXECUTE FUNCTION public.school_audit_behavior_report_review();

CREATE OR REPLACE FUNCTION public.school_audit_behavior_followup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.school_behavior_followup_history(
    school_id, followup_id, actor_user_id, previous_status, new_status,
    previous_outcome, new_outcome
  ) VALUES (
    NEW.school_id, NEW.id, auth.uid(),
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.status END,
    NEW.status,
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.outcome END,
    NEW.outcome
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER school_behavior_followup_audit
AFTER INSERT OR UPDATE ON public.school_behavior_followups
FOR EACH ROW EXECUTE FUNCTION public.school_audit_behavior_followup();

CREATE OR REPLACE FUNCTION public.school_teacher_create_behavior_followup(
  p_report_id uuid,
  p_follow_up_type text,
  p_due_date date,
  p_notes text
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_report public.school_behavior_reports%ROWTYPE;
  v_assignee uuid;
  v_followup_id uuid;
BEGIN
  SELECT * INTO v_report
  FROM public.school_behavior_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF v_report.id IS NULL OR v_report.status <> 'approved'
     OR NOT public.school_can_manage_behavior_followup(p_report_id) THEN
    RAISE EXCEPTION 'An approved report in your homeroom scope is required';
  END IF;
  IF p_follow_up_type NOT IN ('check_in', 'parent_meeting', 'learning_support', 'counseling_referral', 'monitoring') THEN
    RAISE EXCEPTION 'Invalid behavior follow-up type';
  END IF;
  IF p_due_date IS NULL OR p_due_date < current_date THEN
    RAISE EXCEPTION 'Follow-up due date cannot be in the past';
  END IF;
  IF p_notes IS NULL OR length(trim(p_notes)) NOT BETWEEN 3 AND 2000 THEN
    RAISE EXCEPTION 'Follow-up notes must be between 3 and 2000 characters';
  END IF;

  SELECT teacher.id INTO v_assignee
  FROM public.school_teacher_assignments assignment
  JOIN public.school_memberships teacher
    ON teacher.id = assignment.teacher_membership_id
   AND teacher.school_id = assignment.school_id
  WHERE assignment.school_id = v_report.school_id
    AND assignment.section_id = v_report.section_id
    AND assignment.assignment_kind = 'homeroom'
    AND teacher.school_role = 'teacher'
    AND teacher.status = 'active'
  ORDER BY teacher.id
  LIMIT 1;

  IF v_assignee IS NULL THEN
    RAISE EXCEPTION 'No active homeroom teacher is assigned to this section';
  END IF;

  INSERT INTO public.school_behavior_followups(
    school_id, report_id, student_membership_id, section_id,
    assigned_to_membership_id, created_by, follow_up_type, due_date, notes
  ) VALUES (
    v_report.school_id, v_report.id, v_report.student_membership_id, v_report.section_id,
    v_assignee, auth.uid(), p_follow_up_type, p_due_date, trim(p_notes)
  ) RETURNING id INTO v_followup_id;

  RETURN v_followup_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_teacher_update_behavior_followup(
  p_followup_id uuid,
  p_status text,
  p_outcome text DEFAULT NULL
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_followup public.school_behavior_followups%ROWTYPE;
  v_actor_membership uuid;
BEGIN
  SELECT * INTO v_followup
  FROM public.school_behavior_followups
  WHERE id = p_followup_id
  FOR UPDATE;

  IF v_followup.id IS NULL
     OR NOT public.school_can_view_behavior_followup(p_followup_id) THEN
    RAISE EXCEPTION 'Behavior follow-up is outside your authorized scope';
  END IF;

  SELECT id INTO v_actor_membership
  FROM public.school_memberships
  WHERE user_id = auth.uid()
    AND school_id = v_followup.school_id
    AND school_role = 'teacher'
    AND status = 'active'
  LIMIT 1;

  IF NOT (
    public._is_extreme_admin()
    OR public.is_school_manager_or_admin(v_followup.school_id)
    OR v_actor_membership = v_followup.assigned_to_membership_id
  ) THEN
    RAISE EXCEPTION 'Only the assigned homeroom teacher or school leadership can update this follow-up';
  END IF;
  IF p_status NOT IN ('open', 'in_progress', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid behavior follow-up status';
  END IF;
  IF p_outcome IS NOT NULL AND length(trim(p_outcome)) > 2000 THEN
    RAISE EXCEPTION 'Follow-up outcome cannot exceed 2000 characters';
  END IF;
  IF p_status = 'completed' AND (p_outcome IS NULL OR length(trim(p_outcome)) < 3) THEN
    RAISE EXCEPTION 'A meaningful outcome is required to complete a follow-up';
  END IF;
  IF v_followup.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Completed or cancelled follow-ups are locked';
  END IF;

  UPDATE public.school_behavior_followups
  SET status = p_status,
      outcome = nullif(trim(p_outcome), ''),
      completed_at = CASE WHEN p_status = 'completed' THEN now() ELSE NULL END,
      updated_at = now()
  WHERE id = p_followup_id;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_review_behavior_report(
  p_report_id uuid, p_approve boolean, p_review_note text DEFAULT NULL
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school_id uuid;
BEGIN
  SELECT school_id INTO v_school_id
  FROM public.school_behavior_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF v_school_id IS NULL OR NOT public.school_can_review_behavior_report(p_report_id) THEN
    RAISE EXCEPTION 'Homeroom teacher or School Admin review is required';
  END IF;
  IF p_review_note IS NOT NULL AND length(trim(p_review_note)) > 1000 THEN
    RAISE EXCEPTION 'Review note cannot exceed 1000 characters';
  END IF;
  IF NOT p_approve AND length(trim(coalesce(p_review_note, ''))) < 3 THEN
    RAISE EXCEPTION 'A reason of at least 3 characters is required when rejecting a behavior report';
  END IF;

  PERFORM set_config('app.school_behavior_review', 'true', true);
  UPDATE public.school_behavior_reports
  SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      reviewed_by = auth.uid(), reviewed_at = now(),
      review_note = nullif(trim(p_review_note), '')
  WHERE id = p_report_id AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only pending behavior reports can be reviewed';
  END IF;

  PERFORM set_config('app.school_behavior_review', '', true);
  RETURN true;
END;
$$;

REVOKE ALL ON public.school_behavior_report_review_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_behavior_followup_history FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_behavior_followups FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.school_behavior_report_review_history TO authenticated;
GRANT SELECT ON public.school_behavior_followup_history TO authenticated;
GRANT SELECT ON public.school_behavior_followups TO authenticated;

REVOKE ALL ON FUNCTION public.school_can_manage_behavior_followup(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_can_view_behavior_followup(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_audit_behavior_report_review() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_audit_behavior_followup() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_teacher_create_behavior_followup(uuid,text,date,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_teacher_update_behavior_followup(uuid,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_review_behavior_report(uuid,boolean,text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.school_can_manage_behavior_followup(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_can_view_behavior_followup(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_teacher_create_behavior_followup(uuid,text,date,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_teacher_update_behavior_followup(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_review_behavior_report(uuid,boolean,text) TO authenticated;

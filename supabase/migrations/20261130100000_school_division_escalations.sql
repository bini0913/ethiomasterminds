-- Vice Director structured escalation and Division Director handoff tracking.
BEGIN;
CREATE TABLE IF NOT EXISTS public.school_division_escalations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
 division_scope text NOT NULL CHECK (division_scope IN ('kg','elementary','middle_school','high_school')),
 created_by_membership_id uuid NOT NULL,
 target_membership_id uuid,
 category text NOT NULL CHECK (category IN ('attendance','academic','student_support','staff_followup','operations','other')),
 urgency text NOT NULL DEFAULT 'normal' CHECK (urgency IN ('normal','high')),
 subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 4 AND 180),
 summary text NOT NULL CHECK (char_length(trim(summary)) BETWEEN 10 AND 3000),
 requested_action text NOT NULL CHECK (char_length(trim(requested_action)) BETWEEN 3 AND 1500),
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','returned','resolved')),
 director_response text CHECK (director_response IS NULL OR char_length(trim(director_response)) <= 3000),
 reviewed_by_membership_id uuid, reviewed_at timestamptz, resolved_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (created_by_membership_id,school_id) REFERENCES public.school_memberships(id,school_id) ON DELETE RESTRICT,
 FOREIGN KEY (target_membership_id,school_id) REFERENCES public.school_memberships(id,school_id) ON DELETE RESTRICT,
 FOREIGN KEY (reviewed_by_membership_id,school_id) REFERENCES public.school_memberships(id,school_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS school_division_escalations_scope_idx ON public.school_division_escalations(school_id,division_scope,status,created_at DESC);
ALTER TABLE public.school_division_escalations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_division_escalations FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.school_division_escalation_actor_scope(p_school_id uuid,p_division_scope text,p_need_director boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_membership uuid;
BEGIN
 SELECT m.id INTO v_membership FROM public.school_memberships m
 JOIN public.school_leadership_appointments a ON a.school_id=m.school_id AND a.membership_id=m.id
 WHERE m.school_id=p_school_id AND m.user_id=auth.uid() AND m.status='active'
 AND a.status='active' AND a.start_date<=CURRENT_DATE AND (a.end_date IS NULL OR a.end_date>=CURRENT_DATE)
 AND a.division_scope=p_division_scope
 AND a.position IN ('vice_director','kg_director','elementary_director','middle_school_director','high_school_director')
 AND ((p_need_director AND a.position<>'vice_director') OR (NOT p_need_director AND a.position='vice_director'))
 LIMIT 1;
 RETURN v_membership;
END;$$;

CREATE OR REPLACE FUNCTION public.school_division_escalation_create(
 p_school_id uuid,p_division_scope text,p_category text,p_urgency text,p_subject text,p_summary text,p_requested_action text,p_target_membership_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_actor uuid; v_grade text; v_ok boolean; v_id uuid;
BEGIN
 v_actor:=public.school_division_escalation_actor_scope(p_school_id,p_division_scope,false);
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Active Vice Director appointment in this division required'; END IF;
 IF p_category NOT IN ('attendance','academic','student_support','staff_followup','operations','other') OR p_urgency NOT IN ('normal','high') THEN RAISE EXCEPTION 'Invalid escalation category or urgency'; END IF;
 IF char_length(trim(p_subject)) NOT BETWEEN 4 AND 180 OR char_length(trim(p_summary)) NOT BETWEEN 10 AND 3000 OR char_length(trim(p_requested_action)) NOT BETWEEN 3 AND 1500 THEN RAISE EXCEPTION 'Escalation fields are outside allowed lengths'; END IF;
 IF p_target_membership_id IS NOT NULL THEN
  SELECT grade_label INTO v_grade FROM public.school_memberships WHERE id=p_target_membership_id AND school_id=p_school_id AND status='active';
  IF v_grade IS NOT NULL THEN
   v_ok:=EXISTS(SELECT 1 FROM public.school_division_grade_mappings g WHERE g.school_id=p_school_id AND g.division_scope=p_division_scope AND g.grade_label=v_grade);
  ELSE
   v_ok:=EXISTS(SELECT 1 FROM public.school_teacher_assignments t JOIN public.school_sections s ON s.id=t.section_id AND s.school_id=t.school_id JOIN public.school_division_grade_mappings g ON g.school_id=s.school_id AND g.grade_label=s.grade_label WHERE t.school_id=p_school_id AND t.teacher_membership_id=p_target_membership_id AND g.division_scope=p_division_scope);
  END IF;
  IF NOT COALESCE(v_ok,false) THEN RAISE EXCEPTION 'Target is outside the Vice Director assigned division'; END IF;
 END IF;
 INSERT INTO public.school_division_escalations(school_id,division_scope,created_by_membership_id,target_membership_id,category,urgency,subject,summary,requested_action)
 VALUES(p_school_id,p_division_scope,v_actor,p_target_membership_id,p_category,p_urgency,trim(p_subject),trim(p_summary),trim(p_requested_action)) RETURNING id INTO v_id;
 RETURN v_id;
END;$$;

CREATE OR REPLACE FUNCTION public.school_division_escalation_list(p_school_id uuid,p_division_scope text)
RETURNS SETOF public.school_division_escalations LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT e.* FROM public.school_division_escalations e WHERE e.school_id=p_school_id AND e.division_scope=p_division_scope AND (
 e.created_by_membership_id=public.school_my_membership_id(p_school_id) OR public.school_division_escalation_actor_scope(p_school_id,p_division_scope,true) IS NOT NULL)
 ORDER BY e.created_at DESC;$$;

CREATE OR REPLACE FUNCTION public.school_division_escalation_review(p_escalation_id uuid,p_action text,p_response text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_row public.school_division_escalations%ROWTYPE; v_actor uuid;
BEGIN
 SELECT * INTO v_row FROM public.school_division_escalations WHERE id=p_escalation_id FOR UPDATE;
 IF v_row.id IS NULL THEN RAISE EXCEPTION 'Escalation not found'; END IF;
 v_actor:=public.school_division_escalation_actor_scope(v_row.school_id,v_row.division_scope,true);
 IF v_actor IS NULL THEN RAISE EXCEPTION 'Active Division Director appointment in this division required'; END IF;
 IF p_action NOT IN ('acknowledged','returned','resolved') OR char_length(trim(COALESCE(p_response,'')))>3000 THEN RAISE EXCEPTION 'Invalid review action'; END IF;
 IF v_row.status='resolved' THEN RAISE EXCEPTION 'Resolved escalation is closed'; END IF;
 UPDATE public.school_division_escalations SET status=p_action,director_response=nullif(trim(p_response,'')),reviewed_by_membership_id=v_actor,reviewed_at=now(),resolved_at=CASE WHEN p_action='resolved' THEN now() ELSE NULL END,updated_at=now() WHERE id=p_escalation_id;
 RETURN true;
END;$$;
REVOKE ALL ON FUNCTION public.school_division_escalation_actor_scope(uuid,text,boolean) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.school_division_escalation_create(uuid,text,text,text,text,text,text,uuid) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.school_division_escalation_list(uuid,text) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.school_division_escalation_review(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.school_division_escalation_actor_scope(uuid,text,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_division_escalation_create(uuid,text,text,text,text,text,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_division_escalation_list(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_division_escalation_review(uuid,text,text) TO authenticated;
COMMIT;

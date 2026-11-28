-- Part 3: auditable result publication, controlled corrections, and section-safe result identity.
BEGIN;

-- The calculation RPC already targets this four-column identity. Remove
-- any legacy three-column UNIQUE constraint by its actual column set rather
-- than relying on PostgreSQL's generated (and possibly truncated) name.
DO $$
DECLARE
  v_constraint record;
  v_term_attnum smallint;
  v_student_attnum smallint;
  v_subject_attnum smallint;
BEGIN
  SELECT attnum INTO v_term_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.school_term_results'::regclass
    AND attname = 'term_id' AND NOT attisdropped;

  SELECT attnum INTO v_student_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.school_term_results'::regclass
    AND attname = 'student_membership_id' AND NOT attisdropped;

  SELECT attnum INTO v_subject_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.school_term_results'::regclass
    AND attname = 'subject_name' AND NOT attisdropped;

  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.school_term_results'::regclass
      AND contype = 'u'
      AND cardinality(conkey) = 3
      AND conkey @> ARRAY[v_term_attnum, v_student_attnum, v_subject_attnum]::smallint[]
  LOOP
    EXECUTE format(
      'ALTER TABLE public.school_term_results DROP CONSTRAINT %I',
      v_constraint.conname
    );
  END LOOP;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS school_term_results_term_student_subject_section_uidx
  ON public.school_term_results(term_id, student_membership_id, subject_name, section_id);

CREATE TABLE IF NOT EXISTS public.school_term_result_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  result_id uuid NOT NULL REFERENCES public.school_term_results(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL,
  student_membership_id uuid NOT NULL,
  section_id uuid NOT NULL,
  grade_label text NOT NULL,
  subject_name text NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('created','calculated','published','reopened','updated')),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (term_id, school_id)
    REFERENCES public.school_terms(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (student_membership_id, school_id)
    REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (section_id, school_id)
    REFERENCES public.school_sections(id, school_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS school_term_result_events_scope_idx
  ON public.school_term_result_events(school_id, term_id, grade_label, created_at DESC);
CREATE INDEX IF NOT EXISTS school_term_result_events_result_idx
  ON public.school_term_result_events(result_id, created_at DESC);

ALTER TABLE public.school_term_result_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_term_result_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.school_term_result_events TO authenticated;

DROP POLICY IF EXISTS school_term_result_events_leadership_read ON public.school_term_result_events;
CREATE POLICY school_term_result_events_leadership_read
ON public.school_term_result_events
FOR SELECT TO authenticated
USING (
  public._is_extreme_admin()
  OR public.is_school_manager_or_admin(school_id)
  OR (
    public.school_leadership_has_permission(
      school_id, 'review_results', grade_label, student_membership_id, section_id
    )
    AND EXISTS (
      SELECT 1
      FROM public.school_leadership_appointments appointment
      JOIN public.school_memberships leader
        ON leader.id = appointment.membership_id
       AND leader.school_id = appointment.school_id
      JOIN public.school_division_grade_mappings mapping
        ON mapping.school_id = appointment.school_id
       AND mapping.division_scope = appointment.division_scope
       AND mapping.grade_label = school_term_result_events.grade_label
      WHERE appointment.school_id = school_term_result_events.school_id
        AND leader.user_id = (select auth.uid())
        AND leader.school_role = 'teacher'
        AND leader.status = 'active'
        AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
        AND appointment.status = 'active'
        AND appointment.permissions @> ARRAY['review_results']::text[]
        AND appointment.start_date <= CURRENT_DATE
        AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
    )
  )
);

CREATE OR REPLACE FUNCTION public.school_audit_term_result_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_event_type text;
  v_reason text;
BEGIN
  v_reason := nullif(current_setting('app.school_term_result_change_reason', true), '');
  IF TG_OP = 'INSERT' THEN
    v_event_type := CASE WHEN NEW.status = 'calculated' THEN 'calculated' ELSE 'created' END;
    INSERT INTO public.school_term_result_events(
      school_id,result_id,term_id,student_membership_id,section_id,grade_label,subject_name,
      event_type,actor_user_id,reason,before_data,after_data
    ) VALUES (
      NEW.school_id,NEW.id,NEW.term_id,NEW.student_membership_id,NEW.section_id,NEW.grade_label,NEW.subject_name,
      v_event_type,auth.uid(),v_reason,NULL,to_jsonb(NEW)
    );
    RETURN NEW;
  END IF;

  IF OLD.status IS DISTINCT FROM NEW.status THEN
    v_event_type := CASE
      WHEN NEW.status = 'published' THEN 'published'
      WHEN OLD.status = 'published' THEN 'reopened'
      ELSE 'updated'
    END;
  ELSE
    v_event_type := 'calculated';
  END IF;

  INSERT INTO public.school_term_result_events(
    school_id,result_id,term_id,student_membership_id,section_id,grade_label,subject_name,
    event_type,actor_user_id,reason,before_data,after_data
  ) VALUES (
    NEW.school_id,NEW.id,NEW.term_id,NEW.student_membership_id,NEW.section_id,NEW.grade_label,NEW.subject_name,
    v_event_type,auth.uid(),v_reason,to_jsonb(OLD),to_jsonb(NEW)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_term_result_audit ON public.school_term_results;
CREATE TRIGGER school_term_result_audit
AFTER INSERT OR UPDATE ON public.school_term_results
FOR EACH ROW EXECUTE FUNCTION public.school_audit_term_result_change();

CREATE OR REPLACE FUNCTION public.school_reopen_term_result(p_result_id uuid, p_reason text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result public.school_term_results%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;
  IF length(trim(coalesce(p_reason,''))) < 10 OR length(trim(p_reason)) > 1000 THEN
    RAISE EXCEPTION 'Provide a correction reason between 10 and 1000 characters';
  END IF;

  SELECT * INTO v_result
  FROM public.school_term_results
  WHERE id = p_result_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The requested result does not exist';
  END IF;
  IF v_result.status <> 'published' THEN
    RAISE EXCEPTION 'Only published results can be reopened for correction';
  END IF;
  IF NOT public.school_leadership_has_permission(
    v_result.school_id, 'review_results', v_result.grade_label,
    v_result.student_membership_id, v_result.section_id
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    JOIN public.school_division_grade_mappings mapping
      ON mapping.school_id = appointment.school_id
     AND mapping.division_scope = appointment.division_scope
     AND mapping.grade_label = v_result.grade_label
    WHERE appointment.school_id = v_result.school_id
      AND leader.user_id = (select auth.uid())
      AND leader.school_role = 'teacher'
      AND leader.status = 'active'
      AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
      AND appointment.status = 'active'
      AND appointment.permissions @> ARRAY['review_results']::text[]
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ) THEN
    RAISE EXCEPTION 'An active Division Director with result-review permission for this grade is required';
  END IF;

  PERFORM set_config('app.school_term_result_change_reason', trim(p_reason), true);
  UPDATE public.school_term_results
  SET status = 'calculated',
      published_by = NULL,
      published_at = NULL,
      updated_at = now()
  WHERE id = p_result_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_audit_term_result_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_reopen_term_result(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_reopen_term_result(uuid,text) TO authenticated;

COMMIT;

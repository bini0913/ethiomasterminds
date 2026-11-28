-- Complete the Division Director student lifecycle within the appointment's mapped grades.
-- Student identities and historical records remain immutable; only enrollment state and placement move.
BEGIN;

ALTER TABLE public.school_record_events
  DROP CONSTRAINT IF EXISTS school_record_events_event_type_check;

ALTER TABLE public.school_record_events
  ADD CONSTRAINT school_record_events_event_type_check
  CHECK (event_type IN (
    'enrolled', 'grade_changed', 'section_changed',
    'transferred', 'graduated', 'deactivated', 'reactivated'
  ));

CREATE OR REPLACE FUNCTION public.school_record_membership_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.school_role = 'student' THEN
      INSERT INTO public.school_record_events(school_id, membership_id, event_type, details, actor_id)
      VALUES (
        NEW.school_id, NEW.id, 'enrolled',
        jsonb_build_object('grade', NEW.grade_label, 'section_id', NEW.section_id),
        auth.uid()
      );
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.school_role = 'student' AND NEW.grade_label IS DISTINCT FROM OLD.grade_label THEN
    INSERT INTO public.school_record_events(school_id, membership_id, event_type, details, actor_id)
    VALUES (
      NEW.school_id, NEW.id, 'grade_changed',
      jsonb_build_object(
        'from_grade', OLD.grade_label,
        'to_grade', NEW.grade_label,
        'from_section_id', OLD.section_id,
        'to_section_id', NEW.section_id
      ),
      auth.uid()
    );
  ELSIF NEW.school_role = 'student' AND NEW.section_id IS DISTINCT FROM OLD.section_id THEN
    INSERT INTO public.school_record_events(school_id, membership_id, event_type, details, actor_id)
    VALUES (
      NEW.school_id, NEW.id, 'section_changed',
      jsonb_build_object(
        'grade', NEW.grade_label,
        'from_section_id', OLD.section_id,
        'to_section_id', NEW.section_id
      ),
      auth.uid()
    );
  END IF;

  IF NEW.school_role = 'student' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status IN ('transferred', 'graduated', 'deactivated') THEN
      INSERT INTO public.school_record_events(school_id, membership_id, event_type, details, actor_id)
      VALUES (
        NEW.school_id, NEW.id,
        CASE NEW.status WHEN 'transferred' THEN 'transferred'
                        WHEN 'graduated' THEN 'graduated'
                        ELSE 'deactivated' END,
        jsonb_build_object('reason', NEW.end_reason),
        auth.uid()
      );
    ELSIF OLD.status IN ('transferred', 'graduated', 'deactivated') AND NEW.status = 'active' THEN
      INSERT INTO public.school_record_events(school_id, membership_id, event_type, details, actor_id)
      VALUES (NEW.school_id, NEW.id, 'reactivated', '{}'::jsonb, auth.uid());
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS school_record_membership_change ON public.school_memberships;
CREATE TRIGGER school_record_membership_change
AFTER INSERT OR UPDATE OF grade_label, section_id, status ON public.school_memberships
FOR EACH ROW EXECUTE FUNCTION public.school_record_membership_change();

CREATE OR REPLACE FUNCTION public.school_division_director_update_student_status(
  p_membership_id uuid,
  p_status text,
  p_reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_student public.school_memberships%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Authentication required';
  END IF;
  IF p_status NOT IN ('transferred', 'graduated', 'deactivated') THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'Choose transferred, graduated, or deactivated';
  END IF;
  IF length(btrim(coalesce(p_reason, ''))) < 5 OR length(btrim(p_reason)) > 500 THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'A reason between 5 and 500 characters is required';
  END IF;

  SELECT * INTO v_student
  FROM public.school_memberships
  WHERE id = p_membership_id AND school_role = 'student'
  FOR UPDATE;

  IF NOT FOUND
     OR v_student.status NOT IN ('active', 'suspended')
     OR NOT public.school_is_active_division_director_for_grade(v_student.school_id, v_student.grade_label)
     OR NOT public.school_leadership_has_permission(
       v_student.school_id, 'view_students',
       v_student.grade_label, v_student.id, v_student.section_id
     ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Student not found or outside your active division authority';
  END IF;

  UPDATE public.school_memberships
  SET status = p_status,
      ended_at = now(),
      end_reason = btrim(p_reason),
      updated_at = now()
  WHERE id = v_student.id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_division_director_update_student_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_division_director_update_student_status(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.school_division_director_update_student_placement(
  p_membership_id uuid,
  p_section_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_student public.school_memberships%ROWTYPE;
  v_section public.school_sections%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Authentication required';
  END IF;

  SELECT * INTO v_student
  FROM public.school_memberships
  WHERE id = p_membership_id AND school_role = 'student'
  FOR UPDATE;

  IF NOT FOUND
     OR v_student.status NOT IN ('active', 'suspended')
     OR NOT public.school_is_active_division_director_for_grade(v_student.school_id, v_student.grade_label)
     OR NOT public.school_leadership_has_permission(
       v_student.school_id, 'view_students',
       v_student.grade_label, v_student.id, v_student.section_id
     ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Student not found or outside your active division authority';
  END IF;

  SELECT section.* INTO v_section
  FROM public.school_sections section
  JOIN public.school_academic_years academic_year
    ON academic_year.id = section.academic_year_id
   AND academic_year.school_id = section.school_id
  WHERE section.id = p_section_id
    AND section.school_id = v_student.school_id
    AND academic_year.is_current = true;

  IF v_section.id IS NULL
     OR NOT public.school_is_active_division_director_for_grade(v_student.school_id, v_section.grade_label)
     OR NOT public.school_leadership_has_permission(
       v_student.school_id, 'view_students',
       v_section.grade_label, v_student.id, p_section_id
     ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Choose a current-year section inside your own division';
  END IF;

  IF v_student.section_id = v_section.id AND v_student.grade_label = v_section.grade_label THEN
    RETURN true;
  END IF;

  UPDATE public.school_memberships
  SET section_id = v_section.id,
      grade_label = v_section.grade_label,
      updated_at = now()
  WHERE id = v_student.id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_division_director_update_student_placement(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_division_director_update_student_placement(uuid, uuid, text) TO authenticated;

COMMIT;

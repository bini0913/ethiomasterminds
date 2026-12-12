-- Fix the homework trigger's subject guard to call the current
-- school-scoped helper signature. The two-argument call predates the helper's
-- school_id parameter and aborts real teacher homework creation.
CREATE OR REPLACE FUNCTION public.school_validate_homework_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_actor uuid;
BEGIN
  v_actor := public.school_my_membership_id(COALESCE(NEW.school_id, OLD.school_id));

  IF TG_OP = 'INSERT' THEN
    IF v_actor IS NULL
       OR NEW.teacher_membership_id <> v_actor
       OR NOT public.school_can_teach_subject(NEW.school_id, NEW.section_id, NEW.subject_name) THEN
      RAISE EXCEPTION 'Homework must be created by the assigned teacher for the selected subject and section';
    END IF;
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'New homework must begin as a draft';
    END IF;
    RETURN NEW;
  END IF;

  IF current_setting('app.school_homework_edit', true) = 'true' THEN
    IF v_actor IS NULL
       OR v_actor <> OLD.teacher_membership_id
       OR OLD.status NOT IN ('draft', 'rejected')
       OR NEW.status <> OLD.status
       OR NOT public.school_can_teach_subject(OLD.school_id, OLD.section_id, OLD.subject_name) THEN
      RAISE EXCEPTION 'Only the assigned teacher can edit draft or rejected homework';
    END IF;
    RETURN NEW;
  END IF;

  IF ROW(NEW.school_id, NEW.section_id, NEW.teacher_membership_id, NEW.subject_name,
         NEW.title, NEW.instructions, NEW.due_at, NEW.total_points, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.school_id, OLD.section_id, OLD.teacher_membership_id, OLD.subject_name,
         OLD.title, OLD.instructions, OLD.due_at, OLD.total_points, OLD.created_at) THEN
    RAISE EXCEPTION 'Homework details are immutable except through the guarded draft-edit workflow';
  END IF;

  IF current_setting('app.school_homework_submit', true) = 'true' THEN
    IF v_actor <> OLD.teacher_membership_id
       OR OLD.status NOT IN ('draft', 'rejected')
       OR NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'Only the assigned teacher can submit draft or rejected homework';
    END IF;
    RETURN NEW;
  END IF;

  IF current_setting('app.school_homework_review', true) = 'true' THEN
    IF OLD.status <> 'pending' OR NEW.status NOT IN ('approved', 'rejected') THEN
      RAISE EXCEPTION 'Only pending homework can be reviewed';
    END IF;
    RETURN NEW;
  END IF;

  IF v_actor <> OLD.teacher_membership_id
     OR OLD.status NOT IN ('draft', 'rejected')
     OR NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'Only the assigned teacher can edit draft or rejected homework';
  END IF;
  RETURN NEW;
END;
$function$;

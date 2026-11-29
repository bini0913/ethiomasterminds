-- HR Director Part 7: deliver school-scoped HR activity through the existing notification inbox.
BEGIN;
CREATE OR REPLACE FUNCTION public.school_notify_hr_leave_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $hr_notify$
DECLARE v_recipient uuid; v_staff_name text; v_title text; v_body text;
BEGIN
  SELECT COALESCE(profile.name, membership.school_username, 'A staff member') INTO v_staff_name
  FROM public.school_memberships membership
  LEFT JOIN public.profiles profile ON profile.id = membership.user_id
  WHERE membership.id = NEW.staff_membership_id AND membership.school_id = NEW.school_id;
  IF TG_OP = 'INSERT' THEN
    v_title := 'New staff leave request';
    v_body := v_staff_name || ' submitted a leave request for ' || NEW.start_date::text || ' to ' || NEW.end_date::text || '.';
    FOR v_recipient IN
      SELECT DISTINCT membership.user_id
      FROM public.school_leadership_appointments appointment
      JOIN public.school_memberships membership ON membership.id=appointment.membership_id AND membership.school_id=appointment.school_id
      WHERE appointment.school_id=NEW.school_id AND appointment.position='hr_director'
        AND appointment.status='active' AND appointment.start_date<=CURRENT_DATE
        AND (appointment.end_date IS NULL OR appointment.end_date>=CURRENT_DATE)
        AND membership.school_role='finance' AND membership.status='active'
        AND 'review_staff_leave'=ANY(appointment.permissions)
    LOOP
      INSERT INTO public.notification_events(user_id,kind,title,body,data)
      VALUES (v_recipient,'school_hr_leave_request',v_title,v_body,
        jsonb_build_object('route','/notifications','school_id',NEW.school_id,'leave_request_id',NEW.id,'school_portal','hr_director','section','leave'));
    END LOOP;
  ELSIF OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN ('approved','rejected') THEN
    SELECT membership.user_id INTO v_recipient
    FROM public.school_memberships membership
    WHERE membership.id=NEW.staff_membership_id AND membership.school_id=NEW.school_id
      AND membership.status IN ('active','suspended');
    IF v_recipient IS NOT NULL THEN
      v_title := CASE WHEN NEW.status='approved' THEN 'Staff leave request approved' ELSE 'Staff leave request declined' END;
      v_body := 'Your leave request for ' || NEW.start_date::text || ' to ' || NEW.end_date::text || ' was ' || NEW.status || '.';
      INSERT INTO public.notification_events(user_id,kind,title,body,data)
      VALUES (v_recipient,'school_hr_leave_decision',v_title,v_body,
        jsonb_build_object('route','/notifications','school_id',NEW.school_id,'leave_request_id',NEW.id,'school_portal','staff'));
    END IF;
  END IF;
  RETURN NEW;
END;
$hr_notify$;
DROP TRIGGER IF EXISTS school_hr_leave_notification ON public.school_staff_leave_requests;
CREATE TRIGGER school_hr_leave_notification AFTER INSERT OR UPDATE OF status ON public.school_staff_leave_requests
FOR EACH ROW EXECUTE FUNCTION public.school_notify_hr_leave_activity();

CREATE OR REPLACE FUNCTION public.school_notify_staff_evaluation_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $hr_evaluation_notify$
DECLARE v_recipient uuid; v_staff_name text;
BEGIN
  SELECT COALESCE(profile.name,membership.school_username,'A staff member') INTO v_staff_name
  FROM public.school_memberships membership LEFT JOIN public.profiles profile ON profile.id=membership.user_id
  WHERE membership.id=NEW.target_membership_id AND membership.school_id=NEW.school_id;
  SELECT membership.user_id INTO v_recipient
  FROM public.school_memberships membership
  WHERE membership.id=NEW.target_membership_id AND membership.school_id=NEW.school_id
    AND membership.status IN ('active','suspended');
  IF v_recipient IS NOT NULL THEN
    INSERT INTO public.notification_events(user_id,kind,title,body,data)
    VALUES (v_recipient,'school_hr_performance_update','Staff performance record updated',
      'A new ' || replace(NEW.evaluation_type,'_',' ') || ' record has been added to your staff file.',
      jsonb_build_object('route','/notifications','school_id',NEW.school_id,'evaluation_id',NEW.id,'school_portal','staff'));
  END IF;
  FOR v_recipient IN
    SELECT DISTINCT membership.user_id
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships membership ON membership.id=appointment.membership_id AND membership.school_id=appointment.school_id
    WHERE appointment.school_id=NEW.school_id AND appointment.position='hr_director'
      AND appointment.status='active' AND appointment.start_date<=CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date>=CURRENT_DATE)
      AND membership.school_role='finance' AND membership.status='active'
      AND 'view_staff_evaluations'=ANY(appointment.permissions)
      AND membership.user_id IS DISTINCT FROM auth.uid()
  LOOP
    INSERT INTO public.notification_events(user_id,kind,title,body,data)
    VALUES (v_recipient,'school_hr_evaluation_recorded','Staff evaluation recorded',
      'A staff performance record was added for ' || v_staff_name || '.',
      jsonb_build_object('route','/notifications','school_id',NEW.school_id,'evaluation_id',NEW.id,'school_portal','hr_director','section','performance'));
  END LOOP;
  RETURN NEW;
END;
$hr_evaluation_notify$;
DROP TRIGGER IF EXISTS school_hr_staff_evaluation_notification ON public.school_staff_evaluations;
CREATE TRIGGER school_hr_staff_evaluation_notification AFTER INSERT ON public.school_staff_evaluations
FOR EACH ROW EXECUTE FUNCTION public.school_notify_staff_evaluation_activity();
REVOKE ALL ON FUNCTION public.school_notify_hr_leave_activity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_notify_staff_evaluation_activity() FROM PUBLIC, anon, authenticated;
COMMIT;

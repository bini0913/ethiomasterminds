-- HR Director Part 6: school-scoped staff attendance and leave review.
BEGIN;

ALTER TABLE public.school_leadership_appointments
  DROP CONSTRAINT IF EXISTS school_leadership_appointments_permissions_check;
ALTER TABLE public.school_leadership_appointments
  ADD CONSTRAINT school_leadership_appointments_permissions_check
  CHECK (permissions <@ ARRAY[
    'view_students', 'view_staff', 'view_attendance', 'review_attendance',
    'view_academics', 'review_assessments', 'review_results', 'view_curriculum',
    'manage_team_tasks', 'assign_team_tasks', 'view_reports', 'publish_announcements',
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations',
    'manage_meetings', 'view_app_analytics', 'manage_staff_attendance', 'review_staff_leave'
  ]::text[]);

CREATE OR REPLACE FUNCTION public.school_appoint_leader(p_target_membership_id uuid, p_position text, p_division_scope text DEFAULT NULL::text, p_team_name text DEFAULT NULL::text, p_permissions text[] DEFAULT ARRAY[]::text[], p_start_date date DEFAULT CURRENT_DATE, p_end_date date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_target public.school_memberships%ROWTYPE;
  v_actor public.school_memberships%ROWTYPE;
  v_appointment_id uuid;
  v_allowed_permissions text[] := ARRAY[
    'view_students', 'view_staff', 'view_attendance', 'review_attendance',
    'view_academics', 'review_assessments', 'review_results', 'view_curriculum',
    'manage_team_tasks', 'assign_team_tasks', 'view_reports', 'publish_announcements',
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations', 'manage_meetings', 'view_app_analytics', 'manage_staff_attendance', 'review_staff_leave'
  ]::text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO v_target
  FROM public.school_memberships
  WHERE id = p_target_membership_id
    AND status = 'active'
    AND school_role IN ('admin', 'teacher', 'finance');
  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'Choose an active Admin, Teacher, or Finance membership in a school you manage';
  END IF;

  SELECT * INTO v_actor
  FROM public.school_memberships
  WHERE school_id = v_target.school_id
    AND user_id = auth.uid()
    AND school_role = 'manager'
    AND status = 'active'
  LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'An active School Manager membership in the target school is required'; END IF;
  IF v_target.user_id = auth.uid() THEN RAISE EXCEPTION 'The School Manager cannot appoint themselves'; END IF;
  IF p_position = 'main_director' AND v_target.school_role <> 'admin' THEN
    RAISE EXCEPTION 'The Main Director must use the existing School Admin membership';
  END IF;
  IF p_position <> 'main_director' AND v_target.school_role = 'admin' THEN
    RAISE EXCEPTION 'Only the Main Director may use the School Admin membership; appoint other leaders from Teacher or Finance accounts';
  END IF;

  IF p_position NOT IN (
    'main_director', 'vice_director', 'kg_director', 'elementary_director',
    'middle_school_director', 'high_school_director', 'team_leader', 'academic_director', 'hr_director'
  ) THEN RAISE EXCEPTION 'Invalid leadership position'; END IF;

  IF p_position = 'kg_director' AND p_division_scope IS DISTINCT FROM 'kg'
    OR p_position = 'elementary_director' AND p_division_scope IS DISTINCT FROM 'elementary'
    OR p_position = 'middle_school_director' AND p_division_scope IS DISTINCT FROM 'middle_school'
    OR p_position = 'high_school_director' AND p_division_scope IS DISTINCT FROM 'high_school' THEN
    RAISE EXCEPTION 'Select the division that matches the director position';
  END IF;
  IF p_position IN ('main_director', 'academic_director', 'hr_director') AND p_division_scope IS NOT NULL THEN
    RAISE EXCEPTION 'Main Director and Academic Director are school-wide positions';
  END IF;
  IF p_position = 'vice_director' AND (p_division_scope IS NULL OR p_division_scope NOT IN ('kg', 'elementary', 'middle_school', 'high_school')) THEN
    RAISE EXCEPTION 'Vice Directors must be assigned to one of the four school divisions';
  END IF;
  IF p_position = 'team_leader' AND (
    p_division_scope NOT IN ('kg', 'elementary', 'middle_school', 'high_school')
    OR nullif(trim(p_team_name), '') IS NULL
  ) THEN RAISE EXCEPTION 'Team Leaders require a valid division and team name'; END IF;

  IF p_position = 'hr_director' AND v_target.school_role <> 'finance' THEN
    RAISE EXCEPTION 'The HR Director / Business Manager must use an active Finance membership';
  END IF;

  IF p_position = 'hr_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_staff', 'view_staff_evaluations', 'manage_team_tasks',
      'view_reports', 'view_finance_summary', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'HR Director permissions are limited to school HR and finance operations';
  END IF;

  IF p_position <> 'hr_director' AND 'view_staff_evaluations' = ANY(COALESCE(p_permissions, ARRAY[]::text[])) THEN
    RAISE EXCEPTION 'Staff evaluation access is reserved for the HR Director';
  END IF;

  IF p_position = 'academic_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_students', 'view_staff', 'view_attendance', 'view_academics',
      'review_assessments', 'review_results', 'view_curriculum',
      'view_reports', 'publish_announcements', 'manage_meetings', 'view_app_analytics'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'Academic Director permissions are limited to school-wide academic oversight';
  END IF;

  IF p_end_date IS NOT NULL AND p_end_date < COALESCE(p_start_date, CURRENT_DATE) THEN
    RAISE EXCEPTION 'Appointment end date cannot precede its start date';
  END IF;
  IF NOT (COALESCE(p_permissions, ARRAY[]::text[]) <@ v_allowed_permissions) THEN
    RAISE EXCEPTION 'One or more permissions are not supported';
  END IF;

  INSERT INTO public.school_leadership_appointments (
    school_id, membership_id, position, division_scope, team_name,
    permissions, status, start_date, end_date, appointed_by_membership_id
  ) VALUES (
    v_actor.school_id, v_target.id, p_position, p_division_scope,
    CASE WHEN p_position = 'team_leader' THEN trim(p_team_name) ELSE NULL END,
    COALESCE(p_permissions, ARRAY[]::text[]), 'active',
    COALESCE(p_start_date, CURRENT_DATE), p_end_date, v_actor.id
  ) RETURNING id INTO v_appointment_id;

  RETURN v_appointment_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_update_leadership_permissions(
  p_appointment_id uuid,
  p_permissions text[],
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_appointment public.school_leadership_appointments%ROWTYPE;
  v_actor public.school_memberships%ROWTYPE;
  v_allowed_permissions text[] := ARRAY[
    'view_students', 'view_staff', 'view_attendance', 'review_attendance',
    'view_academics', 'review_assessments', 'review_results', 'view_curriculum',
    'manage_team_tasks', 'assign_team_tasks', 'view_reports', 'publish_announcements',
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
  ]::text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_appointment
  FROM public.school_leadership_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;
  IF v_appointment.id IS NULL THEN RAISE EXCEPTION 'Leadership appointment not found'; END IF;

  SELECT * INTO v_actor
  FROM public.school_memberships
  WHERE school_id = v_appointment.school_id
    AND user_id = auth.uid()
    AND school_role = 'manager'
    AND status = 'active'
  LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'Only the School Manager can change leadership permissions'; END IF;
  IF v_appointment.position = 'main_director' THEN
    RAISE EXCEPTION 'Legacy Main Director appointments are retired; suspend or end the appointment to revoke access';
  END IF;
  IF v_appointment.status = 'ended' THEN
    RAISE EXCEPTION 'Ended appointments are historical; create a new appointment to change permissions';
  END IF;
  IF NOT (COALESCE(p_permissions, ARRAY[]::text[]) <@ v_allowed_permissions) THEN
    RAISE EXCEPTION 'One or more permissions are not supported';
  END IF;

  IF v_appointment.position = 'hr_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_staff', 'view_staff_evaluations', 'manage_team_tasks',
      'view_reports', 'view_finance_summary', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'HR Director permissions are limited to school HR and finance operations';
  END IF;

  IF v_appointment.position <> 'hr_director' AND 'view_staff_evaluations' = ANY(COALESCE(p_permissions, ARRAY[]::text[])) THEN
    RAISE EXCEPTION 'Staff evaluation access is reserved for the HR Director';
  END IF;

  IF v_appointment.position = 'academic_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_students', 'view_staff', 'view_attendance', 'view_academics',
      'review_assessments', 'review_results', 'view_curriculum',
      'view_reports', 'publish_announcements', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'Academic Director permissions are limited to school-wide academic oversight';
  END IF;
  IF nullif(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required when changing leadership permissions';
  END IF;

  UPDATE public.school_leadership_appointments
  SET permissions = COALESCE(p_permissions, ARRAY[]::text[]),
      change_reason = trim(p_reason),
      updated_at = now()
  WHERE id = p_appointment_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_update_leadership_permissions(
  p_appointment_id uuid,
  p_permissions text[],
  p_reason text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_appointment public.school_leadership_appointments%ROWTYPE;
  v_actor public.school_memberships%ROWTYPE;
  v_allowed_permissions text[] := ARRAY[
    'view_students', 'view_staff', 'view_attendance', 'review_attendance',
    'view_academics', 'review_assessments', 'review_results', 'view_curriculum',
    'manage_team_tasks', 'assign_team_tasks', 'view_reports', 'publish_announcements',
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
  ]::text[];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_appointment
  FROM public.school_leadership_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;
  IF v_appointment.id IS NULL THEN RAISE EXCEPTION 'Leadership appointment not found'; END IF;

  SELECT * INTO v_actor
  FROM public.school_memberships
  WHERE school_id = v_appointment.school_id
    AND user_id = auth.uid()
    AND school_role = 'manager'
    AND status = 'active'
  LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'Only the School Manager can change leadership permissions'; END IF;
  IF v_appointment.position = 'main_director' THEN
    RAISE EXCEPTION 'The Main Director retains the full School Admin authority; suspend or end the appointment to revoke access';
  END IF;
  IF v_appointment.status = 'ended' THEN
    RAISE EXCEPTION 'Ended appointments are historical; create a new appointment to change permissions';
  END IF;
  IF NOT (COALESCE(p_permissions, ARRAY[]::text[]) <@ v_allowed_permissions) THEN
    RAISE EXCEPTION 'One or more permissions are not supported';
  END IF;

  IF v_appointment.position = 'hr_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_staff', 'view_staff_evaluations', 'manage_team_tasks',
      'view_reports', 'view_finance_summary', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'HR Director permissions are limited to school HR and finance operations';
  END IF;

  IF v_appointment.position <> 'hr_director' AND 'view_staff_evaluations' = ANY(COALESCE(p_permissions, ARRAY[]::text[])) THEN
    RAISE EXCEPTION 'Staff evaluation access is reserved for the HR Director';
  END IF;

  IF v_appointment.position = 'academic_director' AND NOT (
    COALESCE(p_permissions, ARRAY[]::text[]) <@ ARRAY[
      'view_students', 'view_staff', 'view_attendance', 'view_academics',
      'review_assessments', 'review_results', 'view_curriculum',
      'view_reports', 'publish_announcements', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave'
    ]::text[]
  ) THEN
    RAISE EXCEPTION 'Academic Director permissions are limited to school-wide academic oversight';
  END IF;
  IF nullif(trim(p_reason), '') IS NULL THEN
    RAISE EXCEPTION 'A reason is required when changing leadership permissions';
  END IF;

  UPDATE public.school_leadership_appointments
  SET permissions = COALESCE(p_permissions, ARRAY[]::text[]),
      change_reason = trim(p_reason),
      updated_at = now()
  WHERE id = p_appointment_id;
  RETURN true;
END;
$$;

CREATE TABLE IF NOT EXISTS public.school_staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  staff_membership_id uuid NOT NULL,
  attendance_date date NOT NULL,
  attendance_status text NOT NULL CHECK (attendance_status IN ('present','absent','late','excused')),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  recorded_by_membership_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (staff_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (recorded_by_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  UNIQUE (school_id, staff_membership_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS public.school_staff_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  staff_membership_id uuid NOT NULL,
  leave_type text NOT NULL CHECK (leave_type IN ('annual','sick','personal','maternity_paternity','unpaid','other')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 3000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','cancelled')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  review_note text,
  FOREIGN KEY (staff_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (reviewed_by_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS school_staff_attendance_date_idx
  ON public.school_staff_attendance(school_id, attendance_date DESC, staff_membership_id);
CREATE INDEX IF NOT EXISTS school_staff_leave_queue_idx
  ON public.school_staff_leave_requests(school_id, status, start_date, submitted_at DESC);

CREATE OR REPLACE FUNCTION public.school_hr_record_staff_attendance(
  p_staff_membership_id uuid, p_attendance_date date, p_status text, p_note text DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_staff public.school_memberships%ROWTYPE;
  v_actor public.school_memberships%ROWTYPE;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_staff FROM public.school_memberships
  WHERE id = p_staff_membership_id AND school_role IN ('admin','teacher','finance')
    AND status = 'active';
  IF v_staff.id IS NULL THEN RAISE EXCEPTION 'Choose an active staff member in this school'; END IF;
  IF p_attendance_date IS NULL OR p_attendance_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Attendance date cannot be in the future';
  END IF;
  IF p_status NOT IN ('present','absent','late','excused') THEN RAISE EXCEPTION 'Invalid attendance status'; END IF;
  IF length(coalesce(p_note,'')) > 1000 THEN RAISE EXCEPTION 'Attendance note is too long'; END IF;
  SELECT * INTO v_actor FROM public.school_memberships
  WHERE school_id = v_staff.school_id AND user_id = auth.uid()
    AND school_role = 'finance' AND status = 'active' LIMIT 1;
  IF v_actor.id IS NULL OR NOT public.school_leadership_has_permission(v_staff.school_id,'manage_staff_attendance') THEN
    RAISE EXCEPTION 'Active HR Director attendance permission is required';
  END IF;
  INSERT INTO public.school_staff_attendance(
    school_id,staff_membership_id,attendance_date,attendance_status,note,recorded_by_membership_id
  ) VALUES (v_staff.school_id,v_staff.id,p_attendance_date,p_status,nullif(trim(p_note),''),v_actor.id)
  ON CONFLICT (school_id,staff_membership_id,attendance_date)
  DO UPDATE SET attendance_status=EXCLUDED.attendance_status,note=EXCLUDED.note,
    recorded_by_membership_id=EXCLUDED.recorded_by_membership_id,updated_at=now()
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_staff_submit_leave_request(
  p_school_id uuid,p_leave_type text,p_start_date date,p_end_date date,p_reason text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_actor public.school_memberships%ROWTYPE; v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_actor FROM public.school_memberships
  WHERE school_id=p_school_id AND user_id=auth.uid()
    AND school_role IN ('admin','teacher','finance') AND status='active' LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'An active staff membership is required'; END IF;
  IF p_leave_type NOT IN ('annual','sick','personal','maternity_paternity','unpaid','other')
    OR p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date
    OR p_reason IS NULL OR char_length(trim(p_reason)) NOT BETWEEN 3 AND 3000 THEN
    RAISE EXCEPTION 'Provide a valid leave type, date range and reason';
  END IF;
  INSERT INTO public.school_staff_leave_requests(
    school_id,staff_membership_id,leave_type,start_date,end_date,reason
  ) VALUES (p_school_id,v_actor.id,p_leave_type,p_start_date,p_end_date,trim(p_reason))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_hr_review_staff_leave(
  p_request_id uuid,p_approve boolean,p_note text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_request public.school_staff_leave_requests%ROWTYPE; v_actor public.school_memberships%ROWTYPE;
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
  IF length(coalesce(p_note,'')) > 1000 THEN RAISE EXCEPTION 'Review note is too long'; END IF;
  UPDATE public.school_staff_leave_requests
  SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
      reviewed_by_membership_id=v_actor.id,reviewed_at=now(),review_note=nullif(trim(p_note),'')
  WHERE id=p_request_id;
  RETURN true;
END;
$$;

ALTER TABLE public.school_staff_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_staff_leave_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY school_staff_attendance_read ON public.school_staff_attendance
FOR SELECT TO authenticated USING (
  staff_membership_id=public.school_my_membership_id(school_id)
  OR public.school_leadership_has_permission(school_id,'manage_staff_attendance')
);
CREATE POLICY school_staff_leave_read ON public.school_staff_leave_requests
FOR SELECT TO authenticated USING (
  staff_membership_id=public.school_my_membership_id(school_id)
  OR public.school_leadership_has_permission(school_id,'review_staff_leave')
);

REVOKE ALL ON public.school_staff_attendance FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.school_staff_leave_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.school_staff_attendance TO authenticated;
GRANT SELECT ON public.school_staff_leave_requests TO authenticated;

REVOKE ALL ON FUNCTION public.school_hr_record_staff_attendance(uuid,date,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_staff_submit_leave_request(uuid,text,date,date,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_hr_review_staff_leave(uuid,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_hr_record_staff_attendance(uuid,date,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_staff_submit_leave_request(uuid,text,date,date,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_hr_review_staff_leave(uuid,boolean,text) TO authenticated;

CREATE TABLE IF NOT EXISTS public.school_staff_hr_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  actor_membership_id uuid NOT NULL,
  subject_membership_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('attendance_recorded','attendance_updated','leave_submitted','leave_approved','leave_rejected')),
  record_id uuid NOT NULL,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (actor_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT,
  FOREIGN KEY (subject_membership_id, school_id) REFERENCES public.school_memberships(id, school_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS school_staff_hr_audit_school_idx
  ON public.school_staff_hr_audit_events(school_id, created_at DESC);
ALTER TABLE public.school_staff_hr_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_staff_hr_audit_read ON public.school_staff_hr_audit_events
FOR SELECT TO authenticated USING (
  public.school_leadership_has_permission(school_id,'manage_staff_attendance')
  OR public.school_leadership_has_permission(school_id,'review_staff_leave')
);
REVOKE ALL ON public.school_staff_hr_audit_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.school_staff_hr_audit_events TO authenticated;

CREATE OR REPLACE FUNCTION public.school_log_staff_attendance_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $audit$
BEGIN
  INSERT INTO public.school_staff_hr_audit_events(
    school_id,actor_membership_id,subject_membership_id,event_type,record_id,old_data,new_data
  ) VALUES (
    NEW.school_id,NEW.recorded_by_membership_id,NEW.staff_membership_id,
    CASE WHEN TG_OP='INSERT' THEN 'attendance_recorded' ELSE 'attendance_updated' END,
    NEW.id,
    CASE WHEN TG_OP='UPDATE' THEN jsonb_build_object('status',OLD.attendance_status,'note',OLD.note) ELSE NULL END,
    jsonb_build_object('date',NEW.attendance_date,'status',NEW.attendance_status,'note',NEW.note)
  );
  RETURN NEW;
END;
$audit$;
CREATE OR REPLACE FUNCTION public.school_log_staff_leave_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $audit$
DECLARE v_actor uuid;
BEGIN
  v_actor := CASE WHEN TG_OP='INSERT' THEN NEW.staff_membership_id ELSE NEW.reviewed_by_membership_id END;
  INSERT INTO public.school_staff_hr_audit_events(
    school_id,actor_membership_id,subject_membership_id,event_type,record_id,old_data,new_data
  ) VALUES (
    NEW.school_id,v_actor,NEW.staff_membership_id,
    CASE WHEN TG_OP='INSERT' THEN 'leave_submitted'
      WHEN NEW.status='approved' THEN 'leave_approved' ELSE 'leave_rejected' END,
    NEW.id,
    CASE WHEN TG_OP='UPDATE' THEN jsonb_build_object('status',OLD.status) ELSE NULL END,
    jsonb_build_object('leave_type',NEW.leave_type,'start_date',NEW.start_date,'end_date',NEW.end_date,'status',NEW.status,'review_note',NEW.review_note)
  );
  RETURN NEW;
END;
$audit$;
DROP TRIGGER IF EXISTS school_staff_attendance_audit ON public.school_staff_attendance;
CREATE TRIGGER school_staff_attendance_audit AFTER INSERT OR UPDATE ON public.school_staff_attendance
FOR EACH ROW EXECUTE FUNCTION public.school_log_staff_attendance_change();
DROP TRIGGER IF EXISTS school_staff_leave_audit ON public.school_staff_leave_requests;
CREATE TRIGGER school_staff_leave_audit AFTER INSERT OR UPDATE ON public.school_staff_leave_requests
FOR EACH ROW EXECUTE FUNCTION public.school_log_staff_leave_change();
REVOKE ALL ON FUNCTION public.school_log_staff_attendance_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_log_staff_leave_change() FROM PUBLIC, anon, authenticated;

COMMIT;

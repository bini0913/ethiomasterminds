-- HR Director Part 8: private staff document storage and guarded metadata.
BEGIN;

ALTER TABLE public.school_leadership_appointments
  DROP CONSTRAINT IF EXISTS school_leadership_appointments_permissions_check;
ALTER TABLE public.school_leadership_appointments
  ADD CONSTRAINT school_leadership_appointments_permissions_check
  CHECK (permissions <@ ARRAY[
    'view_students','view_staff','view_attendance','review_attendance',
    'view_academics','review_assessments','review_results','view_curriculum',
    'manage_team_tasks','assign_team_tasks','view_reports','publish_announcements',
    'view_discipline','review_discipline','view_finance_summary','view_staff_evaluations',
    'manage_meetings','view_app_analytics','manage_staff_attendance','review_staff_leave',
    'manage_staff_documents'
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
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations', 'manage_meetings', 'view_app_analytics', 'manage_staff_attendance', 'review_staff_leave', 'manage_staff_documents'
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
      'view_reports', 'view_finance_summary', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave', 'manage_staff_documents'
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
    'view_discipline', 'review_discipline', 'view_finance_summary', 'view_staff_evaluations', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave', 'manage_staff_documents'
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
      'view_reports', 'view_finance_summary', 'manage_meetings', 'manage_staff_attendance', 'review_staff_leave', 'manage_staff_documents'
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
      'view_reports', 'publish_announcements', 'manage_meetings', 'view_app_analytics'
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

CREATE OR REPLACE FUNCTION public.school_hr_has_document_permission(p_school_id text, p_staff_membership_id text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $document_access$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id=appointment.membership_id AND leader.school_id=appointment.school_id
    JOIN public.school_memberships subject
      ON subject.id::text=p_staff_membership_id AND subject.school_id=appointment.school_id
    WHERE appointment.school_id::text=p_school_id
      AND appointment.position='hr_director'
      AND appointment.status='active'
      AND appointment.start_date<=CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date>=CURRENT_DATE)
      AND leader.user_id=auth.uid()
      AND leader.school_role='finance'
      AND leader.status='active'
      AND subject.school_role IN ('admin','teacher','finance')
      AND subject.status IN ('active','suspended')
      AND 'manage_staff_documents'=ANY(appointment.permissions)
  );
$document_access$;
REVOKE ALL ON FUNCTION public.school_hr_has_document_permission(text,text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.school_hr_has_document_permission(text,text) TO authenticated;

ALTER TABLE public.school_staff_hr_audit_events
  DROP CONSTRAINT IF EXISTS school_staff_hr_audit_events_event_type_check;
ALTER TABLE public.school_staff_hr_audit_events
  ADD CONSTRAINT school_staff_hr_audit_events_event_type_check
  CHECK (event_type IN (
    'attendance_recorded','attendance_updated','leave_submitted','leave_approved','leave_rejected',
    'staff_document_uploaded','staff_document_archived'
  ));
DROP POLICY IF EXISTS school_staff_hr_audit_read ON public.school_staff_hr_audit_events;
CREATE POLICY school_staff_hr_audit_read ON public.school_staff_hr_audit_events
FOR SELECT TO authenticated USING (
  public.school_leadership_has_permission(school_id,'manage_staff_attendance')
  OR public.school_leadership_has_permission(school_id,'review_staff_leave')
  OR public.school_hr_has_document_permission(school_id::text,subject_membership_id::text)
);

CREATE TABLE IF NOT EXISTS public.school_hr_staff_documents (
  id uuid PRIMARY KEY,
  school_id uuid NOT NULL,
  staff_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  uploaded_by_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  document_type text NOT NULL CHECK (document_type IN ('employment_contract','appointment_letter','qualification','other')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  original_filename text NOT NULL CHECK (char_length(original_filename) BETWEEN 1 AND 180),
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  file_size_bytes bigint NOT NULL CHECK (file_size_bytes BETWEEN 1 AND 20971520),
  effective_date date,
  expiry_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archived_by_membership_id uuid REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  CONSTRAINT school_hr_staff_documents_dates_check CHECK (expiry_date IS NULL OR effective_date IS NULL OR expiry_date>=effective_date),
  CONSTRAINT school_hr_staff_documents_archive_check CHECK (
    (status='active' AND archived_at IS NULL AND archived_by_membership_id IS NULL)
    OR (status='archived' AND archived_at IS NOT NULL AND archived_by_membership_id IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS school_hr_staff_documents_school_staff_idx
  ON public.school_hr_staff_documents(school_id,staff_membership_id,status,created_at DESC);
ALTER TABLE public.school_hr_staff_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_hr_staff_documents FROM anon, authenticated;
GRANT SELECT ON public.school_hr_staff_documents TO authenticated;
DROP POLICY IF EXISTS "HR Directors can view permitted staff documents" ON public.school_hr_staff_documents;
CREATE POLICY "HR Directors can view permitted staff documents"
  ON public.school_hr_staff_documents FOR SELECT TO authenticated
  USING (public.school_hr_has_document_permission(school_id::text,staff_membership_id::text));

CREATE OR REPLACE FUNCTION public.school_hr_register_staff_document(
  p_document_id uuid,
  p_staff_membership_id uuid,
  p_document_type text,
  p_title text,
  p_original_filename text,
  p_storage_path text,
  p_mime_type text,
  p_file_size_bytes bigint,
  p_effective_date date DEFAULT NULL,
  p_expiry_date date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=public,pg_temp
AS $register_document$
DECLARE v_actor public.school_memberships%ROWTYPE; v_school_id uuid; v_expected_prefix text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT leader.* INTO v_actor
  FROM public.school_leadership_appointments appointment
  JOIN public.school_memberships leader ON leader.id=appointment.membership_id AND leader.school_id=appointment.school_id
  WHERE appointment.position='hr_director' AND appointment.status='active'
    AND appointment.start_date<=CURRENT_DATE AND (appointment.end_date IS NULL OR appointment.end_date>=CURRENT_DATE)
    AND leader.user_id=auth.uid() AND leader.school_role='finance' AND leader.status='active'
    AND 'manage_staff_documents'=ANY(appointment.permissions)
  ORDER BY appointment.created_at DESC LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'An active HR Director appointment with staff-document permission is required'; END IF;
  v_school_id:=v_actor.school_id;
  IF NOT EXISTS (SELECT 1 FROM public.school_memberships subject WHERE subject.id=p_staff_membership_id
    AND subject.school_id=v_school_id AND subject.school_role IN ('admin','teacher','finance')
    AND subject.status IN ('active','suspended')) THEN
    RAISE EXCEPTION 'Choose a staff member in the HR Director school';
  END IF;
  IF p_document_id IS NULL OR p_document_type NOT IN ('employment_contract','appointment_letter','qualification','other')
    OR p_mime_type NOT IN ('application/pdf','image/jpeg','image/png')
    OR p_file_size_bytes NOT BETWEEN 1 AND 20971520
    OR nullif(trim(p_title),'') IS NULL OR char_length(trim(p_title))>120
    OR p_original_filename IS NULL OR char_length(p_original_filename) NOT BETWEEN 1 AND 180
    OR p_storage_path IS NULL
    OR p_expiry_date IS NOT NULL AND p_effective_date IS NOT NULL AND p_expiry_date<p_effective_date THEN
    RAISE EXCEPTION 'Document details are invalid or exceed the supported file limits';
  END IF;
  v_expected_prefix:=v_school_id::text||'/'||p_staff_membership_id::text||'/'||p_document_id::text||'/';
  IF p_storage_path NOT LIKE v_expected_prefix||'%' OR position('..' in p_storage_path)>0 THEN
    RAISE EXCEPTION 'Document storage path does not match its school, staff member and document record';
  END IF;
  INSERT INTO public.school_hr_staff_documents(
    id,school_id,staff_membership_id,uploaded_by_membership_id,document_type,title,original_filename,
    storage_path,mime_type,file_size_bytes,effective_date,expiry_date
  ) VALUES (
    p_document_id,v_school_id,p_staff_membership_id,v_actor.id,p_document_type,trim(p_title),p_original_filename,
    p_storage_path,p_mime_type,p_file_size_bytes,p_effective_date,p_expiry_date
  );
  INSERT INTO public.school_staff_hr_audit_events(school_id,actor_membership_id,subject_membership_id,event_type,record_id,old_data,new_data)
  VALUES (v_school_id,v_actor.id,p_staff_membership_id,'staff_document_uploaded',p_document_id,'{}'::jsonb,
    jsonb_build_object('document_type',p_document_type,'mime_type',p_mime_type,'file_size_bytes',p_file_size_bytes));
  RETURN p_document_id;
END;
$register_document$;

CREATE OR REPLACE FUNCTION public.school_hr_archive_staff_document(p_document_id uuid,p_reason text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path=public,pg_temp
AS $archive_document$
DECLARE v_document public.school_hr_staff_documents%ROWTYPE; v_actor public.school_memberships%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR nullif(trim(p_reason),'') IS NULL THEN RAISE EXCEPTION 'Authentication and an archive reason are required'; END IF;
  SELECT * INTO v_document FROM public.school_hr_staff_documents WHERE id=p_document_id FOR UPDATE;
  IF v_document.id IS NULL OR NOT public.school_hr_has_document_permission(v_document.school_id::text,v_document.staff_membership_id::text) THEN
    RAISE EXCEPTION 'Document not found or access denied';
  END IF;
  SELECT leader.* INTO v_actor FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader ON leader.id=appointment.membership_id AND leader.school_id=appointment.school_id
    WHERE appointment.school_id=v_document.school_id AND appointment.position='hr_director'
      AND appointment.status='active' AND appointment.start_date<=CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date>=CURRENT_DATE)
      AND leader.user_id=auth.uid() AND leader.school_role='finance' AND leader.status='active'
      AND 'manage_staff_documents'=ANY(appointment.permissions) LIMIT 1;
  IF v_actor.id IS NULL THEN RAISE EXCEPTION 'An active HR Director appointment is required'; END IF;
  IF v_document.status='archived' THEN RETURN true; END IF;
  UPDATE public.school_hr_staff_documents SET status='archived',archived_at=now(),archived_by_membership_id=v_actor.id
    WHERE id=p_document_id;
  INSERT INTO public.school_staff_hr_audit_events(school_id,actor_membership_id,subject_membership_id,event_type,record_id,old_data,new_data)
  VALUES (v_document.school_id,v_actor.id,v_document.staff_membership_id,'staff_document_archived',p_document_id,
    jsonb_build_object('status',v_document.status,'document_type',v_document.document_type),
    jsonb_build_object('status','archived','reason',trim(p_reason)));
  RETURN true;
END;
$archive_document$;

REVOKE ALL ON FUNCTION public.school_hr_register_staff_document(uuid,uuid,text,text,text,text,text,bigint,date,date) FROM PUBLIC,anon;
REVOKE ALL ON FUNCTION public.school_hr_archive_staff_document(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.school_hr_register_staff_document(uuid,uuid,text,text,text,text,text,bigint,date,date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_hr_archive_staff_document(uuid,text) TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('school-hr-documents','school-hr-documents',false,20971520,ARRAY['application/pdf','image/jpeg','image/png'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=20971520,allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "HR Directors upload permitted staff documents" ON storage.objects;
CREATE POLICY "HR Directors upload permitted staff documents" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id='school-hr-documents'
    AND split_part(name,'/',1) ~* '^[0-9a-f-]{36}$'
    AND split_part(name,'/',2) ~* '^[0-9a-f-]{36}$'
    AND split_part(name,'/',3) ~* '^[0-9a-f-]{36}$'
    AND public.school_hr_has_document_permission(split_part(name,'/',1),split_part(name,'/',2))
  );
DROP POLICY IF EXISTS "HR Directors read permitted staff documents" ON storage.objects;
CREATE POLICY "HR Directors read permitted staff documents" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id='school-hr-documents'
    AND EXISTS (SELECT 1 FROM public.school_hr_staff_documents document
      WHERE document.storage_path=objects.name
        AND document.school_id::text=split_part(objects.name,'/',1)
        AND document.staff_membership_id::text=split_part(objects.name,'/',2)
        AND public.school_hr_has_document_permission(document.school_id::text,document.staff_membership_id::text))
  );
DROP POLICY IF EXISTS "HR Directors clean up unregistered staff documents" ON storage.objects;
CREATE POLICY "HR Directors clean up unregistered staff documents" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id='school-hr-documents'
    AND public.school_hr_has_document_permission(split_part(name,'/',1),split_part(name,'/',2))
    AND NOT EXISTS (SELECT 1 FROM public.school_hr_staff_documents document WHERE document.storage_path=objects.name)
  );

COMMIT;

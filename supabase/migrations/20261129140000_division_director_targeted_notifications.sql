BEGIN;

-- A Division Director announcement is a durable source record. Recipients are
-- resolved again on the server when the push function runs; clients never send
-- arbitrary user IDs to the push service.
CREATE TABLE IF NOT EXISTS public.school_division_director_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  division_scope text NOT NULL CHECK (division_scope IN ('kg','elementary','middle_school','high_school')),
  audience text NOT NULL CHECK (audience IN ('students','parents','team_members','selected_students')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1200),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(filters) = 'object'),
  selected_student_membership_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS school_division_director_notifications_school_created_idx
  ON public.school_division_director_notifications(school_id, created_at DESC);

ALTER TABLE public.school_division_director_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.school_division_director_notifications FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.school_division_director_notification_recipients(
  p_school_id uuid,
  p_division_scope text,
  p_audience text,
  p_filters jsonb,
  p_selected_student_membership_ids uuid[]
)
RETURNS TABLE(user_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
  WITH scoped_students AS (
    SELECT student.id, student.user_id
    FROM public.school_memberships student
    JOIN public.school_division_grade_mappings mapping
      ON mapping.school_id = student.school_id
     AND mapping.division_scope = p_division_scope
     AND mapping.grade_label = student.grade_label
    WHERE student.school_id = p_school_id
      AND student.school_role = 'student'
      AND student.status = 'active'
      AND (nullif(p_filters ->> 'grade_label','') IS NULL OR student.grade_label = p_filters ->> 'grade_label')
      AND (nullif(p_filters ->> 'section_id','') IS NULL OR student.section_id = (p_filters ->> 'section_id')::uuid)
  ),
  selected_students AS (
    SELECT scoped.id, scoped.user_id
    FROM scoped_students scoped
    WHERE p_audience <> 'selected_students'
       OR scoped.id = ANY(coalesce(p_selected_student_membership_ids, '{}'::uuid[]))
  ),
  recipients AS (
    SELECT student.user_id
    FROM selected_students student
    WHERE p_audience IN ('students','selected_students')

    UNION

    SELECT parent.user_id
    FROM selected_students student
    JOIN public.school_parent_student_links link
      ON link.school_id = p_school_id
     AND link.student_membership_id = student.id
    JOIN public.school_memberships parent
      ON parent.id = link.parent_membership_id
     AND parent.school_id = p_school_id
     AND parent.school_role = 'parent'
     AND parent.status = 'active'
    WHERE p_audience = 'parents'

    UNION

    SELECT member.user_id
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships member
      ON member.id = appointment.membership_id
     AND member.school_id = p_school_id
     AND member.status = 'active'
    WHERE p_audience = 'team_members'
      AND appointment.school_id = p_school_id
      AND appointment.division_scope = p_division_scope
      AND appointment.position IN ('vice_director','team_leader')
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)

    UNION

    SELECT teacher.user_id
    FROM public.school_teacher_assignments assignment
    JOIN public.school_sections section
      ON section.id = assignment.section_id
     AND section.school_id = p_school_id
    JOIN public.school_division_grade_mappings mapping
      ON mapping.school_id = p_school_id
     AND mapping.division_scope = p_division_scope
     AND mapping.grade_label = section.grade_label
    JOIN public.school_academic_years academic_year
      ON academic_year.id = section.academic_year_id
     AND academic_year.school_id = p_school_id
     AND academic_year.is_current = true
    JOIN public.school_memberships teacher
      ON teacher.id = assignment.teacher_membership_id
     AND teacher.school_id = p_school_id
     AND teacher.school_role = 'teacher'
     AND teacher.status = 'active'
    WHERE p_audience = 'team_members'
  )
  SELECT DISTINCT recipients.user_id
  FROM recipients
  WHERE recipients.user_id IS NOT NULL;
$function$;

REVOKE ALL ON FUNCTION private.school_division_director_notification_recipients(uuid,text,text,jsonb,uuid[]) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.school_division_director_preview_notification(
  p_school_id uuid,
  p_audience text,
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_selected_student_membership_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_scope text;
  v_required_permission text;
  v_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Authentication required';
  END IF;
  IF p_audience NOT IN ('students','parents','team_members','selected_students') THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'Unsupported notification audience';
  END IF;
  IF jsonb_typeof(coalesce(p_filters, '{}'::jsonb)) <> 'object'
     OR (p_filters ? 'grade_label' AND length(p_filters ->> 'grade_label') > 100)
     OR (p_filters ? 'section_id' AND nullif(p_filters ->> 'section_id','') IS NOT NULL
         AND (p_filters ->> 'section_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'Invalid notification filters';
  END IF;
  IF cardinality(coalesce(p_selected_student_membership_ids, '{}'::uuid[])) > 500 THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'Select no more than 500 students at a time';
  END IF;

  SELECT appointment.division_scope INTO v_scope
  FROM public.school_memberships director
  JOIN public.school_leadership_appointments appointment
    ON appointment.school_id = director.school_id
   AND appointment.membership_id = director.id
  WHERE director.school_id = p_school_id
    AND director.user_id = auth.uid()
    AND director.school_role = 'teacher'
    AND director.status = 'active'
    AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
    AND appointment.status = 'active'
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ORDER BY appointment.created_at DESC
  LIMIT 1;

  IF v_scope IS NULL THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'An active Division Director appointment is required';
  END IF;

  v_required_permission := CASE WHEN p_audience = 'team_members' THEN 'view_staff' ELSE 'view_students' END;
  IF NOT EXISTS (
    SELECT 1 FROM public.school_memberships director
    JOIN public.school_leadership_appointments appointment
      ON appointment.school_id = director.school_id
     AND appointment.membership_id = director.id
    WHERE director.school_id = p_school_id
      AND director.user_id = auth.uid()
      AND director.status = 'active'
      AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND appointment.permissions @> ARRAY[v_required_permission]::text[]
      AND appointment.division_scope = v_scope
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Your appointment does not permit this notification audience';
  END IF;

  IF nullif(p_filters ->> 'grade_label','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.school_division_grade_mappings mapping
    WHERE mapping.school_id = p_school_id
      AND mapping.division_scope = v_scope
      AND mapping.grade_label = p_filters ->> 'grade_label'
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'The selected grade is outside your division';
  END IF;
  IF nullif(p_filters ->> 'section_id','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.school_sections section
    JOIN public.school_division_grade_mappings mapping
      ON mapping.school_id = section.school_id
     AND mapping.division_scope = v_scope
     AND mapping.grade_label = section.grade_label
    WHERE section.id = (p_filters ->> 'section_id')::uuid
      AND section.school_id = p_school_id
      AND (nullif(p_filters ->> 'grade_label','') IS NULL OR section.grade_label = p_filters ->> 'grade_label')
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'The selected class section is outside your division';
  END IF;

  SELECT count(*)::integer INTO v_count
  FROM private.school_division_director_notification_recipients(
    p_school_id, v_scope, p_audience, coalesce(p_filters, '{}'::jsonb),
    coalesce(p_selected_student_membership_ids, '{}'::uuid[])
  ) recipients;
  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_division_director_create_notification(
  p_school_id uuid,
  p_audience text,
  p_title text,
  p_body text,
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_selected_student_membership_ids uuid[] DEFAULT '{}'::uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_scope text;
  v_count integer;
  v_notification_id uuid;
BEGIN
  IF length(btrim(coalesce(p_title,''))) NOT BETWEEN 1 AND 160
     OR length(btrim(coalesce(p_body,''))) NOT BETWEEN 1 AND 1200 THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'Enter a title (1–160 characters) and message (1–1200 characters)';
  END IF;
  v_count := public.school_division_director_preview_notification(
    p_school_id, p_audience, p_filters, p_selected_student_membership_ids
  );
  IF v_count < 1 THEN
    RAISE EXCEPTION USING errcode = '22023', message = 'There are no eligible recipients for this audience and filter';
  END IF;

  SELECT appointment.division_scope INTO v_scope
  FROM public.school_memberships director
  JOIN public.school_leadership_appointments appointment
    ON appointment.school_id = director.school_id
   AND appointment.membership_id = director.id
  WHERE director.school_id = p_school_id
    AND director.user_id = auth.uid()
    AND director.status = 'active'
    AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
    AND appointment.status = 'active'
    AND appointment.start_date <= CURRENT_DATE
    AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ORDER BY appointment.created_at DESC
  LIMIT 1;

  INSERT INTO public.school_division_director_notifications(
    school_id, created_by, division_scope, audience, title, body, filters,
    selected_student_membership_ids
  )
  VALUES (
    p_school_id, auth.uid(), v_scope, p_audience, btrim(p_title), btrim(p_body),
    coalesce(p_filters, '{}'::jsonb), coalesce(p_selected_student_membership_ids, '{}'::uuid[])
  )
  RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.authorize_division_director_notification(
  p_source_id uuid,
  p_kind text
)
RETURNS TABLE(
  recipient_id uuid,
  notification_kind text,
  notification_title text,
  notification_body text,
  notification_data jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, private
AS $function$
DECLARE
  v_notification public.school_division_director_notifications%ROWTYPE;
  v_permission text;
BEGIN
  IF auth.uid() IS NULL OR p_kind <> 'division_director_announcement' THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Invalid notification authorization request';
  END IF;

  SELECT * INTO v_notification
  FROM public.school_division_director_notifications notification
  WHERE notification.id = p_source_id
    AND notification.created_by = auth.uid();

  IF NOT FOUND THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Notification source not found or not owned by caller';
  END IF;

  v_permission := CASE WHEN v_notification.audience = 'team_members' THEN 'view_staff' ELSE 'view_students' END;
  IF NOT EXISTS (
    SELECT 1
    FROM public.school_memberships director
    JOIN public.school_leadership_appointments appointment
      ON appointment.school_id = director.school_id
     AND appointment.membership_id = director.id
    WHERE director.school_id = v_notification.school_id
      AND director.user_id = auth.uid()
      AND director.school_role = 'teacher'
      AND director.status = 'active'
      AND appointment.position IN ('kg_director','elementary_director','middle_school_director','high_school_director')
      AND appointment.division_scope = v_notification.division_scope
      AND appointment.status = 'active'
      AND appointment.permissions @> ARRAY[v_permission]::text[]
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
  ) THEN
    RAISE EXCEPTION USING errcode = '42501', message = 'Division Director authority is no longer active';
  END IF;

  RETURN QUERY
  SELECT recipients.user_id, p_kind, v_notification.title, v_notification.body,
    jsonb_build_object('route','/notifications','school_notification_id',v_notification.id,
      'school_id',v_notification.school_id,'division_scope',v_notification.division_scope)
  FROM private.school_division_director_notification_recipients(
    v_notification.school_id, v_notification.division_scope, v_notification.audience,
    v_notification.filters, v_notification.selected_student_membership_ids
  ) recipients;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_division_director_preview_notification(uuid,text,jsonb,uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_division_director_create_notification(uuid,text,text,text,jsonb,uuid[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.authorize_division_director_notification(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_division_director_preview_notification(uuid,text,jsonb,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_division_director_create_notification(uuid,text,text,text,jsonb,uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.authorize_division_director_notification(uuid,text) TO authenticated;

COMMIT;

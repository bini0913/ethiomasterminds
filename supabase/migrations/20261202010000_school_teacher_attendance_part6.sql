-- School Teacher Part 6: atomic homeroom attendance submission and audited leadership corrections.

CREATE TABLE IF NOT EXISTS public.school_attendance_correction_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  session_id uuid NOT NULL REFERENCES public.school_attendance_sessions(id) ON DELETE RESTRICT,
  attendance_record_id uuid NOT NULL REFERENCES public.school_attendance_records(id) ON DELETE RESTRICT,
  student_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  corrected_by_membership_id uuid REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  corrected_by_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  previous_status text NOT NULL CHECK (previous_status IN ('present','absent','late','excused')),
  new_status text NOT NULL CHECK (new_status IN ('present','absent','late','excused')),
  previous_note text,
  new_note text,
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 3 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS school_attendance_correction_history_session_idx
  ON public.school_attendance_correction_history(session_id, created_at DESC);
ALTER TABLE public.school_attendance_correction_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_attendance_correction_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.school_attendance_correction_history TO authenticated;
DROP POLICY IF EXISTS school_attendance_correction_history_leadership_read ON public.school_attendance_correction_history;
CREATE POLICY school_attendance_correction_history_leadership_read
ON public.school_attendance_correction_history FOR SELECT TO authenticated
USING (public._is_extreme_admin() OR public.is_school_manager_or_admin(school_id));

-- Keep the record trigger strict for teachers; the only bypass is the guarded
-- manager/admin correction RPC below, which validates every identity itself.
CREATE OR REPLACE FUNCTION public.school_validate_attendance_record()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_session public.school_attendance_sessions%ROWTYPE;
  v_student public.school_memberships%ROWTYPE;
  v_recorder public.school_memberships%ROWTYPE;
BEGIN
  -- Preserve the existing appointed-leader correction pathway. The trigger
  -- independently rechecks the active leader's exact attendance permission
  -- and grade/section/student scope instead of trusting the RPC flag alone.
  IF TG_OP = 'UPDATE'
     AND current_setting('app.school_attendance_leadership_review', true) = 'true' THEN
    SELECT * INTO v_session FROM public.school_attendance_sessions WHERE id = NEW.session_id;
    SELECT * INTO v_student FROM public.school_memberships WHERE id = NEW.student_membership_id;
    IF ROW(NEW.school_id, NEW.session_id, NEW.student_membership_id, NEW.recorded_by_membership_id, NEW.created_at)
       IS DISTINCT FROM ROW(OLD.school_id, OLD.session_id, OLD.student_membership_id, OLD.recorded_by_membership_id, OLD.created_at) THEN
      RAISE EXCEPTION 'Attendance record identity fields are immutable';
    END IF;
    IF v_session.id IS NULL OR v_student.id IS NULL
       OR v_session.school_id <> NEW.school_id
       OR v_student.school_id <> NEW.school_id
       OR v_student.section_id <> v_session.section_id
       OR NEW.attendance_status IS NULL
       OR NEW.attendance_status NOT IN ('present','absent','late','excused')
       OR NOT public.school_leadership_has_permission(
         NEW.school_id, 'review_attendance',
         (SELECT section.grade_label FROM public.school_sections section
          WHERE section.id = v_session.section_id AND section.school_id = v_session.school_id),
         NEW.student_membership_id, v_session.section_id
       ) THEN
      RAISE EXCEPTION 'An appointed school leader with attendance review permission is required';
    END IF;
    RETURN NEW;
  END IF;

  -- This separate bypass is limited to the manager/administrator correction
  -- RPC, which validates the actor and records an immutable audit entry.
  IF current_setting('app.school_attendance_correction', true) = 'true'
     AND (public._is_extreme_admin() OR public.is_school_manager_or_admin(NEW.school_id)) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO v_session FROM public.school_attendance_sessions WHERE id = NEW.session_id;
  SELECT * INTO v_student FROM public.school_memberships WHERE id = NEW.student_membership_id;
  SELECT * INTO v_recorder FROM public.school_memberships WHERE id = NEW.recorded_by_membership_id;
  IF v_session.id IS NULL OR v_student.id IS NULL OR v_recorder.id IS NULL
     OR v_session.school_id <> NEW.school_id OR v_student.school_id <> NEW.school_id
     OR v_recorder.school_id <> NEW.school_id
     OR v_student.section_id <> v_session.section_id
     OR v_student.school_role <> 'student' OR v_student.status <> 'active'
     OR v_recorder.school_role <> 'teacher' OR v_recorder.status <> 'active'
     OR NOT public.school_is_homeroom_teacher(NEW.school_id, v_session.section_id) THEN
    RAISE EXCEPTION 'Attendance must be recorded by the active assigned homeroom teacher for that section';
  END IF;
  IF TG_OP = 'INSERT' AND v_recorder.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'The signed-in homeroom teacher must record attendance';
  END IF;
  IF TG_OP = 'UPDATE' AND ROW(NEW.school_id, NEW.session_id, NEW.student_membership_id, NEW.recorded_by_membership_id, NEW.created_at)
     IS DISTINCT FROM ROW(OLD.school_id, OLD.session_id, OLD.student_membership_id, OLD.recorded_by_membership_id, OLD.created_at) THEN
    RAISE EXCEPTION 'Attendance record identity fields are immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_teacher_submit_attendance(
  p_section_id uuid,
  p_attendance_date date,
  p_records jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_school_id uuid;
  v_teacher_id uuid;
  v_session_id uuid;
  v_session public.school_attendance_sessions%ROWTYPE;
  v_roster_count integer;
  v_payload_count integer;
  v_distinct_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF p_attendance_date IS NULL OR p_attendance_date > current_date THEN
    RAISE EXCEPTION 'Attendance date cannot be in the future';
  END IF;
  IF jsonb_typeof(p_records) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Attendance must include the complete active student roster';
  END IF;
  IF jsonb_array_length(p_records) = 0 THEN
    RAISE EXCEPTION 'Attendance must include the complete active student roster';
  END IF;

  SELECT teacher.school_id, teacher.id INTO v_school_id, v_teacher_id
  FROM public.school_memberships teacher
  JOIN public.school_teacher_assignments assignment
    ON assignment.teacher_membership_id = teacher.id
   AND assignment.school_id = teacher.school_id
  WHERE teacher.user_id = auth.uid()
    AND teacher.school_role = 'teacher'
    AND teacher.status = 'active'
    AND assignment.assignment_kind = 'homeroom'
    AND assignment.section_id = p_section_id
  LIMIT 1;
  IF v_teacher_id IS NULL THEN
    RAISE EXCEPTION 'An active homeroom assignment is required for this section';
  END IF;

  SELECT count(*) INTO v_roster_count
  FROM public.school_memberships student
  WHERE student.school_id = v_school_id
    AND student.section_id = p_section_id
    AND student.school_role = 'student'
    AND student.status = 'active';
  SELECT count(*), count(DISTINCT item.student_membership_id)
    INTO v_payload_count, v_distinct_count
  FROM jsonb_to_recordset(p_records) AS item(
    student_membership_id uuid, attendance_status text, note text
  );
  IF v_roster_count = 0 OR v_payload_count <> v_roster_count OR v_distinct_count <> v_payload_count THEN
    RAISE EXCEPTION 'Attendance payload must contain each active student exactly once';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_records) AS item(
      student_membership_id uuid, attendance_status text, note text
    )
    LEFT JOIN public.school_memberships student
      ON student.id = item.student_membership_id
     AND student.school_id = v_school_id
     AND student.section_id = p_section_id
     AND student.school_role = 'student'
     AND student.status = 'active'
    WHERE student.id IS NULL
       OR item.attendance_status NOT IN ('present','absent','late','excused')
       OR length(coalesce(item.note,'')) > 500
  ) THEN
    RAISE EXCEPTION 'Attendance contains an invalid student, status, or note';
  END IF;

  INSERT INTO public.school_attendance_sessions(
    school_id, section_id, attendance_date, recorded_by_membership_id, status
  ) VALUES (v_school_id, p_section_id, p_attendance_date, v_teacher_id, 'open')
  ON CONFLICT (school_id, section_id, attendance_date) DO NOTHING;

  SELECT * INTO v_session FROM public.school_attendance_sessions
  WHERE school_id = v_school_id AND section_id = p_section_id
    AND attendance_date = p_attendance_date
  FOR UPDATE;
  IF v_session.status <> 'open' THEN
    RAISE EXCEPTION 'Attendance for this section and date has already been submitted or locked';
  END IF;
  IF v_session.recorded_by_membership_id <> v_teacher_id THEN
    RAISE EXCEPTION 'This open attendance session belongs to another homeroom teacher';
  END IF;

  INSERT INTO public.school_attendance_records(
    school_id, session_id, student_membership_id, recorded_by_membership_id,
    attendance_status, note
  )
  SELECT v_school_id, v_session.id, item.student_membership_id, v_teacher_id,
         item.attendance_status, nullif(trim(item.note),'')
  FROM jsonb_to_recordset(p_records) AS item(
    student_membership_id uuid, attendance_status text, note text
  )
  ON CONFLICT (session_id, student_membership_id) DO UPDATE
  SET attendance_status = EXCLUDED.attendance_status,
      note = EXCLUDED.note,
      updated_at = now();

  UPDATE public.school_attendance_sessions
  SET status = 'submitted'
  WHERE id = v_session.id AND status = 'open';
  IF NOT FOUND THEN RAISE EXCEPTION 'Attendance session could not be submitted'; END IF;

  INSERT INTO public.school_parent_notifications(
    school_id, parent_membership_id, student_membership_id,
    notification_type, title, message
  )
  SELECT v_school_id, link.parent_membership_id, student.id, 'attendance',
    'Attendance recorded',
    'Attendance for ' || p_attendance_date::text || ': ' || record.attendance_status || '.'
  FROM public.school_attendance_records record
  JOIN public.school_memberships student
    ON student.id = record.student_membership_id AND student.school_id = v_school_id
  JOIN public.school_parent_student_links link
    ON link.student_membership_id = student.id
   AND link.school_id = v_school_id
   AND link.status = 'active'
  WHERE record.session_id = v_session.id;
  RETURN v_session.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_manager_correct_attendance(
  p_record_id uuid,
  p_attendance_status text,
  p_note text,
  p_reason text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record public.school_attendance_records%ROWTYPE;
  v_session public.school_attendance_sessions%ROWTYPE;
  v_actor uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_record FROM public.school_attendance_records
  WHERE id = p_record_id FOR UPDATE;
  IF v_record.id IS NULL OR NOT (public._is_extreme_admin() OR public.is_school_manager_or_admin(v_record.school_id)) THEN
    RAISE EXCEPTION 'Authorized school leadership is required to correct attendance';
  END IF;
  IF p_attendance_status NOT IN ('present','absent','late','excused')
     OR length(coalesce(p_note,'')) > 500
     OR nullif(trim(p_reason),'') IS NULL OR length(trim(p_reason)) > 1000 THEN
    RAISE EXCEPTION 'Provide a valid attendance status, note and correction reason';
  END IF;
  SELECT * INTO v_session FROM public.school_attendance_sessions
  WHERE id = v_record.session_id AND school_id = v_record.school_id FOR UPDATE;
  IF v_session.id IS NULL OR v_session.status <> 'submitted' THEN
    RAISE EXCEPTION 'Only submitted attendance can be corrected';
  END IF;
  v_actor := public.school_my_membership_id(v_record.school_id);
  INSERT INTO public.school_attendance_correction_history(
    school_id, session_id, attendance_record_id, student_membership_id,
    corrected_by_membership_id, corrected_by_user_id, previous_status, new_status,
    previous_note, new_note, reason
  ) VALUES (
    v_record.school_id, v_session.id, v_record.id, v_record.student_membership_id,
    v_actor, auth.uid(), v_record.attendance_status, p_attendance_status,
    v_record.note, nullif(trim(p_note),''), trim(p_reason)
  );
  PERFORM set_config('app.school_attendance_correction','true',true);
  UPDATE public.school_attendance_records
  SET attendance_status = p_attendance_status,
      note = nullif(trim(p_note),''),
      updated_at = now()
  WHERE id = v_record.id;
  PERFORM set_config('app.school_attendance_correction','',true);

  INSERT INTO public.school_parent_notifications(
    school_id, parent_membership_id, student_membership_id,
    notification_type, title, message
  )
  SELECT v_record.school_id, link.parent_membership_id, v_record.student_membership_id,
    'attendance', 'Attendance record updated',
    'Attendance for ' || v_session.attendance_date::text || ' was updated to ' || p_attendance_status || '.'
  FROM public.school_parent_student_links link
  WHERE link.student_membership_id = v_record.student_membership_id
    AND link.school_id = v_record.school_id AND link.status = 'active';
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.school_teacher_submit_attendance(uuid,date,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_submit_attendance(uuid,date,jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.school_manager_correct_attendance(uuid,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_manager_correct_attendance(uuid,text,text,text) TO authenticated;

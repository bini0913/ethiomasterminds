-- School Teacher Part 5: guarded atomic homework creation/edit/submission and grading.
ALTER TABLE public.school_homework_assignments
  ADD COLUMN IF NOT EXISTS total_points numeric(7,2) NOT NULL DEFAULT 100;
ALTER TABLE public.school_homework_assignments
  DROP CONSTRAINT IF EXISTS school_homework_total_points_check;
ALTER TABLE public.school_homework_assignments
  ADD CONSTRAINT school_homework_total_points_check CHECK (total_points > 0 AND total_points <= 10000);

CREATE OR REPLACE FUNCTION public.school_validate_homework_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor uuid;
BEGIN
  v_actor := public.school_my_membership_id(COALESCE(NEW.school_id, OLD.school_id));
  IF TG_OP = 'INSERT' THEN
    IF v_actor IS NULL OR NEW.teacher_membership_id <> v_actor
       OR NOT public.school_can_teach_subject(NEW.section_id, NEW.subject_name) THEN
      RAISE EXCEPTION 'Homework must be created by the assigned teacher for the selected subject and section';
    END IF;
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'New homework must begin as a draft';
    END IF;
    RETURN NEW;
  END IF;

  IF current_setting('app.school_homework_edit', true) = 'true' THEN
    IF v_actor IS NULL OR v_actor <> OLD.teacher_membership_id
       OR OLD.status NOT IN ('draft','rejected') OR NEW.status <> OLD.status
       OR NOT public.school_can_teach_subject(OLD.section_id, OLD.subject_name) THEN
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
    IF v_actor <> OLD.teacher_membership_id OR OLD.status NOT IN ('draft', 'rejected') OR NEW.status <> 'pending' THEN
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

  IF v_actor <> OLD.teacher_membership_id OR OLD.status NOT IN ('draft', 'rejected')
     OR NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'Only the assigned teacher can edit draft or rejected homework';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_teacher_create_submit_homework(
  p_section_id uuid,
  p_subject_name text,
  p_title text,
  p_instructions text,
  p_due_at timestamptz,
  p_total_points numeric
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_school_id uuid;
  v_teacher_id uuid;
  v_homework_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF nullif(trim(p_title),'') IS NULL OR length(trim(p_title)) > 180 THEN
    RAISE EXCEPTION 'Title must be 2–180 characters';
  END IF;
  IF nullif(trim(p_instructions),'') IS NULL OR length(trim(p_instructions)) > 8000 THEN
    RAISE EXCEPTION 'Instructions must be 1–8000 characters';
  END IF;
  IF p_total_points IS NULL OR p_total_points <= 0 OR p_total_points > 10000 THEN
    RAISE EXCEPTION 'Maximum points must be greater than 0 and no more than 10000';
  END IF;
  SELECT membership.school_id, membership.id INTO v_school_id, v_teacher_id
  FROM public.school_memberships membership
  JOIN public.school_teacher_assignments assignment
    ON assignment.teacher_membership_id = membership.id
   AND assignment.school_id = membership.school_id
  WHERE membership.user_id = auth.uid()
    AND membership.status = 'active'
    AND membership.school_role = 'teacher'
    AND assignment.section_id = p_section_id
    AND assignment.subject_name = trim(p_subject_name)
    AND assignment.assignment_kind = 'subject'
  LIMIT 1;
  IF v_teacher_id IS NULL THEN RAISE EXCEPTION 'Active assigned subject teacher required'; END IF;

  INSERT INTO public.school_homework_assignments(
    school_id, section_id, teacher_membership_id, subject_name, title,
    instructions, due_at, total_points, status
  ) VALUES (
    v_school_id, p_section_id, v_teacher_id, trim(p_subject_name), trim(p_title),
    trim(p_instructions), p_due_at, p_total_points, 'draft'
  ) RETURNING id INTO v_homework_id;

  PERFORM set_config('app.school_homework_submit','true',true);
  UPDATE public.school_homework_assignments SET status='pending', updated_at=now()
  WHERE id=v_homework_id;
  PERFORM set_config('app.school_homework_submit','',true);
  RETURN v_homework_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_teacher_update_submit_homework(
  p_homework_id uuid,
  p_title text,
  p_instructions text,
  p_due_at timestamptz,
  p_total_points numeric
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_homework public.school_homework_assignments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF nullif(trim(p_title),'') IS NULL OR length(trim(p_title)) > 180 THEN
    RAISE EXCEPTION 'Title must be 2–180 characters';
  END IF;
  IF nullif(trim(p_instructions),'') IS NULL OR length(trim(p_instructions)) > 8000 THEN
    RAISE EXCEPTION 'Instructions must be 1–8000 characters';
  END IF;
  IF p_total_points IS NULL OR p_total_points <= 0 OR p_total_points > 10000 THEN
    RAISE EXCEPTION 'Maximum points must be greater than 0 and no more than 10000';
  END IF;
  SELECT * INTO v_homework FROM public.school_homework_assignments
  WHERE id=p_homework_id FOR UPDATE;
  IF v_homework.id IS NULL OR v_homework.teacher_membership_id <> public.school_my_membership_id(v_homework.school_id)
     OR v_homework.status NOT IN ('draft','rejected')
     OR NOT public.school_can_teach_subject(v_homework.section_id,v_homework.subject_name) THEN
    RAISE EXCEPTION 'Only the assigned teacher can edit draft or rejected homework';
  END IF;

  PERFORM set_config('app.school_homework_edit','true',true);
  UPDATE public.school_homework_assignments SET title=trim(p_title),
    instructions=trim(p_instructions), due_at=p_due_at, total_points=p_total_points, updated_at=now()
  WHERE id=p_homework_id;
  PERFORM set_config('app.school_homework_edit','',true);
  PERFORM set_config('app.school_homework_submit','true',true);
  UPDATE public.school_homework_assignments SET status='pending', review_feedback=NULL, updated_at=now()
  WHERE id=p_homework_id;
  PERFORM set_config('app.school_homework_submit','',true);
  RETURN true;
END;
$$;

-- Auditable grade history supports teacher corrections without losing prior feedback.
CREATE TABLE IF NOT EXISTS public.school_homework_grade_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  homework_submission_id uuid NOT NULL REFERENCES public.school_homework_submissions(id) ON DELETE RESTRICT,
  teacher_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  previous_grade numeric(7,2),
  previous_feedback text,
  new_grade numeric(7,2),
  new_feedback text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS school_homework_grade_history_submission_idx
  ON public.school_homework_grade_history(homework_submission_id,created_at DESC);
ALTER TABLE public.school_homework_grade_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS school_homework_grade_history_admin_read ON public.school_homework_grade_history;
CREATE POLICY school_homework_grade_history_admin_read
ON public.school_homework_grade_history FOR SELECT TO authenticated
USING (public._is_extreme_admin() OR public.is_school_manager_or_admin(school_id));
REVOKE ALL ON public.school_homework_grade_history FROM anon, authenticated;
GRANT SELECT ON public.school_homework_grade_history TO authenticated;

CREATE OR REPLACE FUNCTION public.school_teacher_grade_homework(
  p_submission_id uuid,
  p_grade numeric,
  p_feedback text
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_submission public.school_homework_submissions%ROWTYPE;
  v_homework public.school_homework_assignments%ROWTYPE;
  v_teacher_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_submission FROM public.school_homework_submissions
  WHERE id=p_submission_id FOR UPDATE;
  SELECT * INTO v_homework FROM public.school_homework_assignments
  WHERE id=v_submission.homework_id AND school_id=v_submission.school_id;
  v_teacher_id := public.school_my_membership_id(v_submission.school_id);
  IF v_submission.id IS NULL OR v_homework.id IS NULL
     OR v_teacher_id IS NULL OR v_teacher_id <> v_homework.teacher_membership_id
     OR NOT public.school_can_teach_subject(v_homework.section_id,v_homework.subject_name) THEN
    RAISE EXCEPTION 'Only the assigned subject teacher can grade this submission';
  END IF;
  IF p_grade IS NOT NULL AND (p_grade < 0 OR p_grade > v_homework.total_points) THEN
    RAISE EXCEPTION 'Grade must be between 0 and the homework maximum (%)',v_homework.total_points;
  END IF;
  IF p_feedback IS NOT NULL AND length(p_feedback)>5000 THEN RAISE EXCEPTION 'Feedback is limited to 5000 characters'; END IF;
  INSERT INTO public.school_homework_grade_history(school_id,homework_submission_id,teacher_membership_id,previous_grade,previous_feedback,new_grade,new_feedback)
  VALUES(v_submission.school_id,v_submission.id,v_teacher_id,v_submission.grade,v_submission.feedback,p_grade,nullif(trim(p_feedback),''));
  PERFORM set_config('app.school_homework_grade','true',true);
  UPDATE public.school_homework_submissions
  SET grade=p_grade, feedback=nullif(trim(p_feedback),''), updated_at=now()
  WHERE id=p_submission_id;
  PERFORM set_config('app.school_homework_grade','',true);
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.school_validate_homework_submission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_homework public.school_homework_assignments%ROWTYPE;
  v_actor uuid;
  v_student public.school_memberships%ROWTYPE;
BEGIN
  SELECT * INTO v_homework FROM public.school_homework_assignments
  WHERE id=NEW.homework_id AND school_id=NEW.school_id;
  SELECT * INTO v_student FROM public.school_memberships
  WHERE id=NEW.student_membership_id AND school_id=NEW.school_id;
  IF v_homework.id IS NULL OR v_student.id IS NULL THEN RAISE EXCEPTION 'Homework and student must belong to the same school'; END IF;
  IF NEW.attachment_path IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM storage.objects object_row
    WHERE object_row.bucket_id='school-homework-attachments'
      AND object_row.name=NEW.attachment_path
      AND (storage.foldername(object_row.name))[1]=NEW.school_id::text
      AND (storage.foldername(object_row.name))[2]=NEW.homework_id::text
      AND (storage.foldername(object_row.name))[3]=NEW.student_membership_id::text
  ) THEN
    RAISE EXCEPTION 'Homework attachment must be a private file uploaded for this student and assignment';
  END IF;
  v_actor := public.school_my_membership_id(NEW.school_id);

  IF TG_OP='INSERT' THEN
    IF v_student.user_id <> auth.uid() OR v_student.school_role <> 'student'
       OR v_student.status <> 'active' OR v_student.section_id <> v_homework.section_id
       OR v_homework.status <> 'approved' THEN
      RAISE EXCEPTION 'Only an enrolled student can submit approved homework for their section';
    END IF;
    RETURN NEW;
  END IF;

  IF v_student.user_id=auth.uid() THEN
    IF OLD.status <> 'returned' OR NEW.school_id IS DISTINCT FROM OLD.school_id
       OR NEW.homework_id IS DISTINCT FROM OLD.homework_id
       OR NEW.student_membership_id IS DISTINCT FROM OLD.student_membership_id
       OR NEW.grade IS DISTINCT FROM OLD.grade
       OR NEW.feedback IS DISTINCT FROM OLD.feedback
       OR NEW.graded_by_membership_id IS DISTINCT FROM OLD.graded_by_membership_id
       OR NEW.graded_at IS DISTINCT FROM OLD.graded_at
       OR NEW.status <> 'submitted' THEN
      RAISE EXCEPTION 'Students may resubmit only returned homework; teacher grading is protected';
    END IF;
    NEW.submitted_at:=now();
    RETURN NEW;
  END IF;

  IF v_actor IS NOT NULL AND v_actor=v_homework.teacher_membership_id
     AND public.school_can_teach_subject(v_homework.section_id,v_homework.subject_name) THEN
    IF coalesce(current_setting('app.school_homework_grade',true),'') <> 'true' THEN
      RAISE EXCEPTION 'Teacher grading changes must use the audited grading RPC';
    END IF;
    IF NEW.homework_id IS DISTINCT FROM OLD.homework_id
       OR NEW.student_membership_id IS DISTINCT FROM OLD.student_membership_id
       OR NEW.response_text IS DISTINCT FROM OLD.response_text
       OR NEW.attachment_path IS DISTINCT FROM OLD.attachment_path
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
      RAISE EXCEPTION 'Teachers can grade submissions but cannot edit student responses';
    END IF;
    IF NEW.grade IS NOT NULL AND (NEW.grade < 0 OR NEW.grade > v_homework.total_points) THEN
      RAISE EXCEPTION 'Grade must be between 0 and homework maximum';
    END IF;
    IF NEW.feedback IS NOT NULL AND length(NEW.feedback)>5000 THEN RAISE EXCEPTION 'Feedback is limited to 5000 characters'; END IF;
    NEW.graded_by_membership_id:=v_actor;
    NEW.graded_at:=now();
    NEW.status:=CASE WHEN NEW.grade IS NULL THEN 'returned' ELSE 'graded' END;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Only the student or assigned teacher can update this submission';
END;
$$;

REVOKE ALL ON FUNCTION public.school_teacher_create_submit_homework(uuid,text,text,text,timestamptz,numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_teacher_update_submit_homework(uuid,text,text,timestamptz,numeric) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_teacher_grade_homework(uuid,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_create_submit_homework(uuid,text,text,text,timestamptz,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_teacher_update_submit_homework(uuid,text,text,timestamptz,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_teacher_grade_homework(uuid,numeric,text) TO authenticated;
-- Private homework attachments with membership/assignment-scoped access.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES (
  'school-homework-attachments','school-homework-attachments',false,10485760,
  ARRAY['application/pdf','image/jpeg','image/png','image/webp','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword']
)
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=10485760,
  allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "School homework attachment read scoped" ON storage.objects;
CREATE POLICY "School homework attachment read scoped"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id='school-homework-attachments'
  AND EXISTS (
    SELECT 1 FROM public.school_homework_submissions linked_submission
    WHERE linked_submission.attachment_path=name
  )
  AND EXISTS (
    SELECT 1 FROM public.school_homework_assignments homework
    WHERE homework.id=(storage.foldername(name))[2]::uuid
      AND homework.school_id=(storage.foldername(name))[1]::uuid
      AND homework.status='approved'
      AND (
        EXISTS (
          SELECT 1 FROM public.school_memberships student
          WHERE student.id=(storage.foldername(name))[3]::uuid
            AND student.school_id=homework.school_id
            AND student.user_id=auth.uid()
            AND student.school_role='student'
            AND student.status='active'
            AND student.section_id=homework.section_id
        )
        OR EXISTS (
          SELECT 1 FROM public.school_memberships teacher
          JOIN public.school_teacher_assignments assignment
            ON assignment.teacher_membership_id=teacher.id
           AND assignment.school_id=teacher.school_id
          WHERE teacher.school_id=homework.school_id
            AND teacher.user_id=auth.uid()
            AND teacher.school_role='teacher'
            AND teacher.status='active'
            AND teacher.id=homework.teacher_membership_id
            AND assignment.section_id=homework.section_id
            AND assignment.assignment_kind='subject'
            AND assignment.subject_name=homework.subject_name
        )
      )
  )
);

DROP POLICY IF EXISTS "School students upload own homework attachments" ON storage.objects;
CREATE POLICY "School students upload own homework attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id='school-homework-attachments'
  AND EXISTS (
    SELECT 1 FROM public.school_homework_assignments homework
    JOIN public.school_memberships student
      ON student.id=(storage.foldername(name))[3]::uuid
     AND student.school_id=homework.school_id
    WHERE homework.id=(storage.foldername(name))[2]::uuid
      AND homework.school_id=(storage.foldername(name))[1]::uuid
      AND homework.status='approved'
      AND student.user_id=auth.uid()
      AND student.school_role='student'
      AND student.status='active'
      AND student.section_id=homework.section_id
  )
);

DROP POLICY IF EXISTS "School students delete unreferenced own homework attachments" ON storage.objects;
CREATE POLICY "School students delete unreferenced own homework attachments"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id='school-homework-attachments'
  AND EXISTS (
    SELECT 1 FROM public.school_memberships student
    WHERE student.id=(storage.foldername(name))[3]::uuid
      AND student.school_id=(storage.foldername(name))[1]::uuid
      AND student.user_id=auth.uid()
      AND student.school_role='student'
      AND student.status='active'
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.school_homework_submissions submission
    WHERE submission.attachment_path=name
  )
);


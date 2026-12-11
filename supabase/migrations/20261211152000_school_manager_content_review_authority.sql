-- School Admin membership is retired. Route school content approval through
-- the current School Manager role while retaining Extreme Admin oversight.
CREATE OR REPLACE FUNCTION public.school_can_review_behavior_report(p_report_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.school_behavior_reports report
    WHERE report.id = p_report_id
      AND (
        public.school_is_manager(report.school_id)
        OR public.school_is_admin(report.school_id)
        OR public.school_is_homeroom_teacher(report.school_id, report.section_id)
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.school_review_homework(
  p_homework_id uuid,
  p_approved boolean,
  p_feedback text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_homework public.school_homework_assignments%ROWTYPE;
  v_reviewer uuid;
BEGIN
  SELECT * INTO v_homework
  FROM public.school_homework_assignments
  WHERE id = p_homework_id
  FOR UPDATE;

  IF v_homework.id IS NULL
     OR v_homework.status <> 'pending'
     OR NOT (
       public.school_is_manager(v_homework.school_id)
       OR public.school_is_admin(v_homework.school_id)
     ) THEN
    RAISE EXCEPTION 'Only the School Manager or Extreme Admin can review pending homework';
  END IF;

  v_reviewer := public.school_my_membership_id(v_homework.school_id);
  PERFORM set_config('app.school_homework_review', 'true', true);
  UPDATE public.school_homework_assignments
  SET status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      review_feedback = nullif(trim(p_feedback), ''),
      reviewed_by_membership_id = v_reviewer,
      reviewed_at = now(),
      updated_at = now()
  WHERE id = p_homework_id;
  PERFORM set_config('app.school_homework_review', '', true);
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_review_library_book(
  p_book_id uuid,
  p_approved boolean,
  p_feedback text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_book public.library_books%ROWTYPE;
  v_reviewer_id uuid;
BEGIN
  SELECT * INTO v_book
  FROM public.library_books
  WHERE id = p_book_id
  FOR UPDATE;

  IF v_book.id IS NULL
     OR v_book.school_id IS NULL
     OR NOT (
       public.school_is_manager(v_book.school_id)
       OR public.school_is_admin(v_book.school_id)
     )
     OR v_book.school_review_status <> 'pending' THEN
    RAISE EXCEPTION 'Only the School Manager or Extreme Admin can review a pending school library item';
  END IF;

  SELECT id INTO v_reviewer_id
  FROM public.school_memberships
  WHERE school_id = v_book.school_id
    AND user_id = auth.uid()
    AND school_role IN ('manager', 'admin')
    AND status = 'active'
  LIMIT 1;

  IF v_reviewer_id IS NULL AND NOT public._is_extreme_admin() THEN
    RAISE EXCEPTION 'Active School Manager membership required';
  END IF;

  PERFORM set_config('app.school_book_transition', 'review', true);
  UPDATE public.library_books
  SET school_review_status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END
  WHERE id = p_book_id;
  UPDATE public.book_uploads
  SET status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      school_review_status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      moderated_by = auth.uid(),
      moderated_at = now(),
      moderation_note = nullif(trim(p_feedback), ''),
      updated_at = now()
  WHERE book_id = p_book_id;
  PERFORM set_config('app.school_book_transition', '', true);

  IF v_reviewer_id IS NOT NULL THEN
    INSERT INTO public.school_content_review_events(
      school_id, content_type, content_id, submitted_by_membership_id,
      reviewed_by_membership_id, review_status, feedback
    )
    VALUES (
      v_book.school_id, 'library_book', v_book.id, v_book.school_teacher_membership_id,
      v_reviewer_id, CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      nullif(trim(p_feedback), '')
    );
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_review_quiz(
  p_quiz_id uuid,
  p_approved boolean,
  p_feedback text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_quiz public.quizzes%ROWTYPE;
  v_reviewer_id uuid;
BEGIN
  SELECT * INTO v_quiz
  FROM public.quizzes
  WHERE id = p_quiz_id
  FOR UPDATE;

  IF v_quiz.id IS NULL
     OR v_quiz.school_id IS NULL
     OR NOT (
       public.school_is_manager(v_quiz.school_id)
       OR public.school_is_admin(v_quiz.school_id)
     )
     OR v_quiz.school_review_status <> 'pending' THEN
    RAISE EXCEPTION 'Only the School Manager or Extreme Admin can review a pending school quiz';
  END IF;

  SELECT id INTO v_reviewer_id
  FROM public.school_memberships
  WHERE school_id = v_quiz.school_id
    AND user_id = auth.uid()
    AND school_role IN ('manager', 'admin')
    AND status = 'active'
  LIMIT 1;

  IF v_reviewer_id IS NULL AND NOT public._is_extreme_admin() THEN
    RAISE EXCEPTION 'Active School Manager membership required';
  END IF;

  PERFORM set_config('app.school_quiz_transition', 'review', true);
  UPDATE public.quizzes
  SET school_review_status = CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      is_approved = p_approved,
      approved_by = auth.uid(),
      approved_at = now(),
      school_review_feedback = nullif(trim(p_feedback), '')
  WHERE id = p_quiz_id;
  PERFORM set_config('app.school_quiz_transition', '', true);

  IF v_reviewer_id IS NOT NULL THEN
    INSERT INTO public.school_content_review_events(
      school_id, content_type, content_id, submitted_by_membership_id,
      reviewed_by_membership_id, review_status, feedback
    )
    VALUES (
      v_quiz.school_id, 'quiz', v_quiz.id, v_quiz.school_teacher_membership_id,
      v_reviewer_id, CASE WHEN p_approved THEN 'approved' ELSE 'rejected' END,
      nullif(trim(p_feedback), '')
    );
  END IF;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_review_homework(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_review_homework(uuid, boolean, text) TO authenticated;
REVOKE ALL ON FUNCTION public.school_review_library_book(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_review_library_book(uuid, boolean, text) TO authenticated;
REVOKE ALL ON FUNCTION public.school_review_quiz(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_review_quiz(uuid, boolean, text) TO authenticated;

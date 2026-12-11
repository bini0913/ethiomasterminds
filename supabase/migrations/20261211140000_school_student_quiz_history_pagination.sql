-- Paginated School Student quiz history.
-- Keep the original one-argument RPC for existing clients while the portal
-- moves to a bounded, deterministic page contract.
CREATE OR REPLACE FUNCTION public.school_student_list_quiz_attempts_page(
  p_student_membership_id uuid,
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  attempt_id uuid,
  quiz_id uuid,
  quiz_title text,
  subject text,
  score_points integer,
  total_points integer,
  percentage numeric,
  correct_answers integer,
  total_questions integer,
  submitted_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_student public.school_memberships%ROWTYPE;
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_student
  FROM public.school_memberships
  WHERE id = p_student_membership_id
    AND user_id = auth.uid()
    AND school_role = 'student'
    AND status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'An active student enrollment is required';
  END IF;

  RETURN QUERY
  SELECT attempt.id, attempt.quiz_id, quiz.title, quiz.subject,
         attempt.score_points, attempt.total_points,
         round((attempt.score_points::numeric / nullif(attempt.total_points, 0)::numeric) * 100, 2),
         attempt.correct_answers, attempt.total_questions, attempt.submitted_at
  FROM public.school_student_quiz_attempts attempt
  JOIN public.quizzes quiz
    ON quiz.id = attempt.quiz_id AND quiz.school_id = attempt.school_id
  WHERE attempt.student_membership_id = v_student.id
    AND attempt.student_user_id = auth.uid()
    AND attempt.submitted_at IS NOT NULL
  ORDER BY attempt.submitted_at DESC, attempt.id DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_student_list_quiz_attempts_page(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_student_list_quiz_attempts_page(uuid, integer, integer) TO authenticated;

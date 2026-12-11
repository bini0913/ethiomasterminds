-- Secure school quiz attempts are bound to the exact active student enrollment.
-- Question prompts are returned through the existing answer-key-free RPC.
-- Scores are calculated here and stored separately from Individual Learning rewards.

CREATE TABLE IF NOT EXISTS public.school_student_quiz_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE RESTRICT,
  student_membership_id uuid NOT NULL REFERENCES public.school_memberships(id) ON DELETE RESTRICT,
  student_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_ids uuid[] NOT NULL CHECK (cardinality(question_ids) BETWEEN 1 AND 40),
  answers jsonb,
  correct_answers integer CHECK (correct_answers IS NULL OR correct_answers >= 0),
  total_questions integer NOT NULL CHECK (total_questions BETWEEN 1 AND 40),
  score_points integer CHECK (score_points IS NULL OR score_points >= 0),
  total_points integer CHECK (total_points IS NULL OR total_points >= 0),
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_student_quiz_attempts_result_check CHECK (
    (submitted_at IS NULL AND answers IS NULL AND correct_answers IS NULL AND score_points IS NULL AND total_points IS NULL)
    OR
    (submitted_at IS NOT NULL AND answers IS NOT NULL AND correct_answers IS NOT NULL AND score_points IS NOT NULL AND total_points IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS school_student_quiz_attempts_student_history_idx
  ON public.school_student_quiz_attempts(student_membership_id, submitted_at DESC)
  WHERE submitted_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS school_student_quiz_attempts_active_idx
  ON public.school_student_quiz_attempts(student_user_id, expires_at)
  WHERE submitted_at IS NULL;

ALTER TABLE public.school_student_quiz_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.school_student_quiz_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.school_student_start_quiz_attempt(
  p_student_membership_id uuid,
  p_quiz_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_student public.school_memberships%ROWTYPE;
  v_quiz public.quizzes%ROWTYPE;
  v_question_ids uuid[];
  v_questions jsonb;
  v_attempt_id uuid;
  v_started_at timestamptz := clock_timestamp();
  v_expires_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_student_membership_id IS NULL OR p_quiz_id IS NULL THEN
    RAISE EXCEPTION 'Student enrollment and quiz are required';
  END IF;

  SELECT * INTO v_student
  FROM public.school_memberships
  WHERE id = p_student_membership_id
    AND user_id = v_user_id
    AND school_role = 'student'
    AND status = 'active'
  FOR SHARE;

  IF NOT FOUND OR v_student.section_id IS NULL THEN
    RAISE EXCEPTION 'An active student enrollment is required';
  END IF;

  SELECT * INTO v_quiz
  FROM public.quizzes
  WHERE id = p_quiz_id
    AND school_id = v_student.school_id
    AND school_section_id = v_student.section_id
    AND school_review_status = 'approved'
    AND is_approved IS TRUE
    AND is_public IS FALSE;

  IF NOT FOUND OR NOT public.school_can_view_school_quiz(p_quiz_id) THEN
    RAISE EXCEPTION 'This approved quiz is not available to the selected enrollment';
  END IF;
  IF v_quiz.time_limit IS NULL OR v_quiz.time_limit < 1 OR v_quiz.time_limit > 240 THEN
    RAISE EXCEPTION 'This quiz has an invalid time limit';
  END IF;

  SELECT array_agg(q.id ORDER BY q.order_index, q.created_at)
  INTO v_question_ids
  FROM public.questions q
  WHERE q.quiz_id = p_quiz_id;

  IF coalesce(cardinality(v_question_ids), 0) < 1 OR cardinality(v_question_ids) > 40 THEN
    RAISE EXCEPTION 'This quiz does not contain a valid question set';
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'id', question.id,
    'question_text', question.question_text,
    'question_type', question.question_type,
    'options', CASE
      WHEN jsonb_typeof(question.options) = 'array' AND jsonb_array_length(question.options) >= 2
        THEN question.options
      ELSE to_jsonb(array_remove(ARRAY[question.option_a, question.option_b, question.option_c, question.option_d], NULL))
    END,
    'points', coalesce(question.points, 10),
    'order_index', question.order_index
  ) ORDER BY question.order_index, question.created_at)
  INTO v_questions
  FROM public.get_student_question_bank(ARRAY[p_quiz_id]::uuid[]) AS question;

  IF coalesce(jsonb_array_length(v_questions), 0) <> cardinality(v_question_ids) THEN
    RAISE EXCEPTION 'The approved quiz question set is unavailable';
  END IF;

  v_expires_at := v_started_at + make_interval(mins => v_quiz.time_limit);
  INSERT INTO public.school_student_quiz_attempts (
    school_id, quiz_id, student_membership_id, student_user_id,
    question_ids, total_questions, started_at, expires_at
  ) VALUES (
    v_student.school_id, p_quiz_id, v_student.id, v_user_id,
    v_question_ids, cardinality(v_question_ids), v_started_at, v_expires_at
  ) RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt_id,
    'quiz_id', p_quiz_id,
    'quiz_title', v_quiz.title,
    'time_limit', v_quiz.time_limit,
    'started_at', v_started_at,
    'expires_at', v_expires_at,
    'questions', v_questions
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_student_submit_quiz_attempt(
  p_attempt_id uuid,
  p_answers jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_attempt public.school_student_quiz_attempts%ROWTYPE;
  v_student public.school_memberships%ROWTYPE;
  v_quiz public.quizzes%ROWTYPE;
  v_question record;
  v_answer text;
  v_correct_answers integer := 0;
  v_score_points integer := 0;
  v_total_points integer := 0;
  v_processed_questions integer := 0;
  v_elapsed integer;
  v_percentage numeric(5,2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_attempt_id IS NULL OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'object' THEN
    RAISE EXCEPTION 'A valid attempt and answer object are required';
  END IF;

  SELECT * INTO v_attempt
  FROM public.school_student_quiz_attempts
  WHERE id = p_attempt_id AND student_user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz attempt not found';
  END IF;
  SELECT * INTO v_student
  FROM public.school_memberships
  WHERE id = v_attempt.student_membership_id
    AND user_id = v_user_id
    AND school_id = v_attempt.school_id
    AND school_role = 'student'
    AND status = 'active';

  IF NOT FOUND OR v_student.section_id IS NULL THEN
    RAISE EXCEPTION 'The student enrollment is no longer active';
  END IF;

  SELECT * INTO v_quiz
  FROM public.quizzes
  WHERE id = v_attempt.quiz_id
    AND school_id = v_attempt.school_id
    AND school_section_id = v_student.section_id
    AND school_review_status = 'approved'
    AND is_approved IS TRUE
    AND is_public IS FALSE;

  IF NOT FOUND OR NOT public.school_can_view_school_quiz(v_attempt.quiz_id) THEN
    RAISE EXCEPTION 'The approved quiz is no longer available to this enrollment';
  END IF;

  IF v_attempt.submitted_at IS NOT NULL THEN
    v_elapsed := greatest(0, extract(epoch FROM (v_attempt.submitted_at - v_attempt.started_at))::integer);
    RETURN jsonb_build_object(
      'attempt_id', v_attempt.id,
      'quiz_id', v_attempt.quiz_id,
      'correct_answers', v_attempt.correct_answers,
      'total_questions', v_attempt.total_questions,
      'score_points', v_attempt.score_points,
      'total_points', v_attempt.total_points,
      'percentage', round((v_attempt.score_points::numeric / nullif(v_attempt.total_points, 0)::numeric) * 100, 2),
      'time_taken_seconds', v_elapsed,
      'already_submitted', true
    );
  END IF;

  IF clock_timestamp() > v_attempt.expires_at + interval '15 seconds' THEN
    RAISE EXCEPTION 'The quiz time limit has expired';
  END IF;

  IF (SELECT count(*) FROM jsonb_object_keys(p_answers)) <> cardinality(v_attempt.question_ids) THEN
    RAISE EXCEPTION 'Submit one answer selection for every question';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_object_keys(p_answers) AS supplied(question_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM unnest(v_attempt.question_ids) AS allowed(question_id)
      WHERE allowed.question_id::text = supplied.question_id
    )
  ) THEN
    RAISE EXCEPTION 'The submission contains a question outside this attempt';
  END IF;

  FOR v_question IN
    SELECT q.id, q.correct_answer, q.options, q.option_a, q.option_b, q.option_c, q.option_d, q.points
    FROM public.questions q
    WHERE q.id = ANY(v_attempt.question_ids)
      AND q.quiz_id = v_attempt.quiz_id
  LOOP
    v_processed_questions := v_processed_questions + 1;
    v_answer := p_answers ->> v_question.id::text;
    IF v_answer IS NOT NULL AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(
        CASE
          WHEN jsonb_typeof(v_question.options) = 'array' THEN v_question.options
          ELSE to_jsonb(array_remove(ARRAY[v_question.option_a, v_question.option_b, v_question.option_c, v_question.option_d], NULL))
        END
      ) AS option_value(value)
      WHERE lower(trim(option_value.value)) = lower(trim(v_answer))
    ) THEN
      RAISE EXCEPTION 'An answer does not match an available option';
    END IF;

    v_total_points := v_total_points + greatest(coalesce(v_question.points, 10), 1);
    IF v_answer IS NOT NULL AND lower(trim(v_answer)) = lower(trim(coalesce(v_question.correct_answer, ''))) THEN
      v_correct_answers := v_correct_answers + 1;
      v_score_points := v_score_points + greatest(coalesce(v_question.points, 10), 1);
    END IF;
  END LOOP;

  IF v_processed_questions <> v_attempt.total_questions THEN
    RAISE EXCEPTION 'The quiz question set changed during this attempt';
  END IF;
  IF v_total_points < 1 THEN
    RAISE EXCEPTION 'This quiz has no scoreable questions';
  END IF;

  v_elapsed := greatest(0, extract(epoch FROM (clock_timestamp() - v_attempt.started_at))::integer);
  v_percentage := round((v_score_points::numeric / v_total_points::numeric) * 100, 2);

  UPDATE public.school_student_quiz_attempts
  SET answers = p_answers,
      correct_answers = v_correct_answers,
      score_points = v_score_points,
      total_points = v_total_points,
      submitted_at = clock_timestamp()
  WHERE id = v_attempt.id;

  RETURN jsonb_build_object(
    'attempt_id', v_attempt.id,
    'quiz_id', v_attempt.quiz_id,
    'correct_answers', v_correct_answers,
    'total_questions', v_attempt.total_questions,
    'score_points', v_score_points,
    'total_points', v_total_points,
    'percentage', v_percentage,
    'time_taken_seconds', v_elapsed,
    'already_submitted', false
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.school_student_list_quiz_attempts(
  p_student_membership_id uuid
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
  ORDER BY attempt.submitted_at DESC
  LIMIT 100;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_student_start_quiz_attempt(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_student_submit_quiz_attempt(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.school_student_list_quiz_attempts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_student_start_quiz_attempt(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_student_submit_quiz_attempt(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.school_student_list_quiz_attempts(uuid) TO authenticated;

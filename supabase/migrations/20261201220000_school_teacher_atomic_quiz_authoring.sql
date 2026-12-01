-- School Teacher Part 4: atomic quiz authoring and submission.
-- Creates the quiz, its questions, and pending-review transition in one transaction.
CREATE OR REPLACE FUNCTION public.school_teacher_create_and_submit_quiz(
  p_title text,
  p_description text,
  p_section_id uuid,
  p_subject_name text,
  p_difficulty text,
  p_time_limit integer,
  p_questions jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_school_id uuid;
  v_membership_id uuid;
  v_grade text;
  v_suspended boolean;
  v_suspension_reason text;
  v_quiz_id uuid;
  v_question jsonb;
  v_options jsonb;
  v_answer text;
  v_points integer;
  v_question_text text;
  v_count integer;
  v_index integer := 0;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF nullif(trim(p_title), '') IS NULL OR length(trim(p_title)) > 160 THEN
    RAISE EXCEPTION 'Quiz title is required and must be 160 characters or fewer';
  END IF;
  IF p_section_id IS NULL OR nullif(trim(p_subject_name), '') IS NULL THEN
    RAISE EXCEPTION 'Assigned section and subject are required';
  END IF;
  IF p_difficulty NOT IN ('easy','medium','hard','extreme') THEN
    RAISE EXCEPTION 'Unsupported quiz difficulty';
  END IF;
  IF p_time_limit IS NULL OR p_time_limit < 1 OR p_time_limit > 240 THEN
    RAISE EXCEPTION 'Quiz time limit must be between 1 and 240 minutes';
  END IF;
  IF p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array' THEN
    RAISE EXCEPTION 'Questions must be provided as a JSON array';
  END IF;
  v_count := jsonb_array_length(p_questions);
  IF v_count < 1 OR v_count > 40 THEN
    RAISE EXCEPTION 'A quiz must contain between 1 and 40 questions';
  END IF;

  SELECT assignment.school_id, assignment.teacher_membership_id, section.grade_label,
         membership.question_submission_suspended,
         membership.question_submission_suspension_reason
    INTO v_school_id, v_membership_id, v_grade, v_suspended, v_suspension_reason
  FROM public.school_teacher_assignments assignment
  JOIN public.school_sections section
    ON section.id = assignment.section_id AND section.school_id = assignment.school_id
  JOIN public.school_memberships membership
    ON membership.id = assignment.teacher_membership_id
   AND membership.school_id = assignment.school_id
   AND membership.school_role = 'teacher'
   AND membership.status = 'active'
  WHERE assignment.section_id = p_section_id
    AND assignment.subject_name = trim(p_subject_name)
    AND assignment.assignment_kind = 'subject'
    AND membership.user_id = v_user_id
    AND membership.school_id IS NOT NULL
  LIMIT 1;

  IF v_membership_id IS NULL THEN
    RAISE EXCEPTION 'Active teacher assignment for this section and subject is required';
  END IF;
  IF coalesce(v_suspended, false) THEN
    RAISE EXCEPTION 'Question submissions are suspended: %',
      coalesce(nullif(trim(v_suspension_reason), ''), 'Contact the School Admin');
  END IF;

  INSERT INTO public.quizzes (
    title, description, subject, grade, difficulty, time_limit,
    created_by, is_approved, is_public, school_id, school_section_id,
    school_teacher_membership_id, school_review_status, source_kind
  ) VALUES (
    trim(p_title), coalesce(trim(p_description), ''), trim(p_subject_name), v_grade,
    p_difficulty, p_time_limit, v_user_id, false, false, v_school_id,
    p_section_id, v_membership_id, 'draft', 'teacher_authored'
  ) RETURNING id INTO v_quiz_id;

  FOR v_question IN SELECT value FROM jsonb_array_elements(p_questions) LOOP
    v_index := v_index + 1;
    v_question_text := trim(coalesce(v_question->>'question_text', ''));
    v_options := v_question->'options';
    v_answer := trim(coalesce(v_question->>'correct_answer', ''));
    v_points := coalesce(nullif(v_question->>'points', '')::integer, 10);

    IF v_question_text = '' OR length(v_question_text) > 4000 THEN
      RAISE EXCEPTION 'Question % needs text of at most 4000 characters', v_index;
    END IF;
    IF jsonb_typeof(v_options) <> 'array' OR jsonb_array_length(v_options) < 2 OR jsonb_array_length(v_options) > 4 THEN
      RAISE EXCEPTION 'Question % must have 2 to 4 options', v_index;
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_options) AS option(value) WHERE jsonb_typeof(value) <> 'string' OR trim(value #>> '{}') = '') THEN
      RAISE EXCEPTION 'Question % contains a blank or invalid option', v_index;
    END IF;
    IF (SELECT count(DISTINCT trim(value #>> '{}')) FROM jsonb_array_elements(v_options) AS option(value)) <> jsonb_array_length(v_options) THEN
      RAISE EXCEPTION 'Question % has duplicate options', v_index;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_options) AS option(value) WHERE trim(value #>> '{}') = v_answer) THEN
      RAISE EXCEPTION 'Question % correct answer must match one of its options', v_index;
    END IF;
    IF v_points < 1 OR v_points > 100 THEN
      RAISE EXCEPTION 'Question % points must be between 1 and 100', v_index;
    END IF;

    INSERT INTO public.questions (
      quiz_id, question_text, options, correct_answer, question_type,
      points, order_index, explanation, grade, subject
    ) VALUES (
      v_quiz_id, v_question_text, v_options, v_answer, 'Multiple Choice',
      v_points, v_index - 1, nullif(trim(v_question->>'explanation'), ''), v_grade, trim(p_subject_name)
    );
  END LOOP;

  PERFORM set_config('app.school_quiz_transition', 'submit', true);
  UPDATE public.quizzes
    SET school_review_status = 'pending', is_approved = false, is_public = false
  WHERE id = v_quiz_id;
  PERFORM set_config('app.school_quiz_transition', '', true);
  RETURN v_quiz_id;
END;
$$;

REVOKE ALL ON FUNCTION public.school_teacher_create_and_submit_quiz(text,text,uuid,text,text,integer,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_teacher_create_and_submit_quiz(text,text,uuid,text,text,integer,jsonb) TO authenticated;

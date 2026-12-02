-- Separate Boss Challenge attempts from ordinary lesson-practice attempts.
-- Ordinary lesson questions remain valid mastery evidence, but cannot complete the Boss Challenge.
BEGIN;

ALTER TABLE public.learn_student_lesson_attempts
  ADD COLUMN attempt_context text NOT NULL DEFAULT 'lesson'
  CHECK (attempt_context IN ('lesson', 'challenge'));

CREATE INDEX learn_student_lesson_attempts_challenge_idx
  ON public.learn_student_lesson_attempts(user_id, topic_id, lesson_id, lesson_version, block_index)
  WHERE attempt_context = 'challenge';

CREATE OR REPLACE FUNCTION public.learn_submit_topic_challenge_answer(
  p_topic_id uuid,
  p_lesson_id uuid,
  p_block_index integer,
  p_selected_option text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := public.learn_assert_student_lesson_access(p_lesson_id);
  v_snapshot jsonb;
  v_block jsonb;
  v_topic uuid;
  v_version integer;
  v_key text;
  v_correct boolean;
  v_total_lessons integer;
  v_done_lessons integer;
  v_total_questions integer;
  v_challenge_answered integer;
  v_attempted integer;
  v_right integer;
  v_lessons_done boolean;
  v_mastered boolean;
BEGIN
  -- Re-check the prerequisite inside the answer transaction; the client gate is not trusted.
  PERFORM public.learn_assert_topic_challenge_access(p_topic_id);

  SELECT snapshot, version
  INTO v_snapshot, v_version
  FROM public.learn_content_publications
  WHERE entity_type = 'lesson'
    AND entity_id = p_lesson_id
  ORDER BY version DESC
  LIMIT 1;

  IF v_snapshot IS NULL
     OR v_snapshot->>'status' <> 'published'
     OR v_snapshot->'content'->>'schemaVersion' <> '2'
     OR p_block_index < 0
     OR p_block_index >= jsonb_array_length(v_snapshot->'content'->'blocks') THEN
    RAISE EXCEPTION 'Published challenge question not found';
  END IF;

  v_topic := (v_snapshot->>'topic_id')::uuid;
  IF v_topic <> p_topic_id THEN
    RAISE EXCEPTION 'This question does not belong to the selected topic challenge';
  END IF;

  v_block := v_snapshot->'content'->'blocks'->p_block_index;
  IF v_block->>'type' <> 'question'
     OR NOT EXISTS (
       SELECT 1
       FROM jsonb_array_elements(v_block->'options') AS options(option)
       WHERE option->>'id' = p_selected_option
     ) THEN
    RAISE EXCEPTION 'Select a valid published challenge answer option';
  END IF;

  v_key := v_block->>'answerKey';
  v_correct := p_selected_option = v_key;

  INSERT INTO public.learn_student_lesson_attempts(
    user_id, topic_id, lesson_id, lesson_version, block_index,
    selected_option, is_correct, attempt_context
  )
  VALUES (
    v_user, v_topic, p_lesson_id, v_version, p_block_index,
    p_selected_option, v_correct, 'challenge'
  );

  SELECT count(*)
  INTO v_total_lessons
  FROM public.learn_published_lessons
  WHERE topic_id = v_topic;

  SELECT count(*)
  INTO v_done_lessons
  FROM public.learn_published_lessons lesson
  JOIN public.learn_student_lesson_progress progress
    ON progress.lesson_id = lesson.id
   AND progress.lesson_version = lesson.version
   AND progress.user_id = v_user
   AND progress.completed
  WHERE lesson.topic_id = v_topic;

  IF v_total_lessons = 0 OR v_done_lessons <> v_total_lessons THEN
    RAISE EXCEPTION 'Complete every published lesson before answering Boss Challenge questions';
  END IF;

  SELECT count(*)
  INTO v_total_questions
  FROM public.learn_published_lessons lesson
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE WHEN lesson.content->>'schemaVersion' = '2'
      THEN lesson.content->'blocks' ELSE '[]'::jsonb END
  ) AS blocks(block)
  WHERE lesson.topic_id = v_topic
    AND blocks.block->>'type' = 'question';

  SELECT count(*)
  INTO v_challenge_answered
  FROM (
    SELECT DISTINCT attempt.lesson_id, attempt.lesson_version, attempt.block_index
    FROM public.learn_student_lesson_attempts attempt
    JOIN public.learn_published_lessons lesson
      ON lesson.id = attempt.lesson_id
     AND lesson.version = attempt.lesson_version
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN lesson.content->>'schemaVersion' = '2'
        THEN lesson.content->'blocks' ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS question_blocks(block, ordinal)
    WHERE attempt.user_id = v_user
      AND attempt.topic_id = v_topic
      AND attempt.attempt_context = 'challenge'
      AND question_blocks.ordinal - 1 = attempt.block_index
      AND question_blocks.block->>'type' = 'question'
  ) distinct_challenge_questions;

  -- Mastery evidence intentionally includes both lesson practice and challenge attempts.
  WITH distinct_questions AS (
    SELECT attempt.lesson_id, attempt.lesson_version, attempt.block_index,
      bool_or(attempt.is_correct) AS correct
    FROM public.learn_student_lesson_attempts attempt
    JOIN public.learn_published_lessons lesson
      ON lesson.id = attempt.lesson_id
     AND lesson.version = attempt.lesson_version
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN lesson.content->>'schemaVersion' = '2'
        THEN lesson.content->'blocks' ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS question_blocks(block, ordinal)
    WHERE attempt.user_id = v_user
      AND attempt.topic_id = v_topic
      AND question_blocks.ordinal - 1 = attempt.block_index
      AND question_blocks.block->>'type' = 'question'
    GROUP BY attempt.lesson_id, attempt.lesson_version, attempt.block_index
  )
  SELECT count(*), count(*) FILTER (WHERE correct)
  INTO v_attempted, v_right
  FROM distinct_questions;

  v_lessons_done := v_total_lessons > 0 AND v_done_lessons = v_total_lessons;
  v_mastered := v_lessons_done
    AND v_attempted >= 5
    AND v_right::numeric / NULLIF(v_attempted, 0) >= 0.8;

  INSERT INTO public.learn_student_topic_progress(
    user_id, topic_id, lessons_completed, challenge_completed, completed_at, updated_at
  )
  VALUES (
    v_user, v_topic, v_lessons_done, v_mastered,
    CASE WHEN v_mastered THEN now() END, now()
  )
  ON CONFLICT (user_id, topic_id) DO UPDATE
  SET lessons_completed = EXCLUDED.lessons_completed,
      challenge_completed = public.learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed,
      completed_at = CASE
        WHEN EXCLUDED.lessons_completed
          AND (public.learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed)
          THEN COALESCE(public.learn_student_topic_progress.completed_at, now())
        ELSE public.learn_student_topic_progress.completed_at
      END,
      updated_at = now();

  RETURN jsonb_build_object(
    'is_correct', v_correct,
    'correct_option', v_key,
    'explanation', COALESCE(v_block->>'explanation', ''),
    'boss_challenge_completed', v_total_questions > 0 AND v_challenge_answered >= v_total_questions,
    'challenge_questions_answered', v_challenge_answered,
    'challenge_questions_total', v_total_questions,
    'topic_mastered', v_mastered OR COALESCE((
      SELECT challenge_completed
      FROM public.learn_student_topic_progress
      WHERE user_id = v_user AND topic_id = v_topic
    ), false),
    'distinct_questions_answered', v_attempted,
    'distinct_questions_correct', v_right
  );
END;
$$;

REVOKE ALL ON FUNCTION public.learn_submit_topic_challenge_answer(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_submit_topic_challenge_answer(uuid, uuid, integer, text) TO authenticated;

COMMIT;

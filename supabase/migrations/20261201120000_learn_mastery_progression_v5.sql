-- Learn v5: align server-side topic mastery with the student learning-road evidence contract.
-- Mastery is awarded only after every current published lesson is completed and at least
-- five distinct current published questions have been answered with >=80% best-ever accuracy.
-- Additive function replacement only; no content, progress, or production data is seeded.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_save_lesson_progress(
  p_lesson_id uuid,
  p_lesson_version integer,
  p_current_block integer,
  p_completed boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := public.learn_assert_student_lesson_access(p_lesson_id);
  v_snapshot jsonb;
  v_topic uuid;
  v_block_count integer;
  v_total integer;
  v_done integer;
  v_attempted integer;
  v_right integer;
  v_mastered boolean;
BEGIN
  SELECT snapshot INTO v_snapshot
  FROM public.learn_content_publications
  WHERE entity_type = 'lesson' AND entity_id = p_lesson_id
  ORDER BY version DESC
  LIMIT 1;

  IF v_snapshot IS NULL
     OR v_snapshot->>'status' <> 'published'
     OR (v_snapshot->>'version')::integer <> p_lesson_version THEN
    RAISE EXCEPTION 'This is not the current published lesson version';
  END IF;

  v_topic := (v_snapshot->>'topic_id')::uuid;
  v_block_count := CASE
    WHEN v_snapshot->'content'->>'schemaVersion' = '2'
      THEN jsonb_array_length(v_snapshot->'content'->'blocks')
    ELSE 1
  END;

  IF p_current_block < 0
     OR p_current_block >= v_block_count
     OR (COALESCE(p_completed, false) AND p_current_block <> v_block_count - 1) THEN
    RAISE EXCEPTION 'Invalid lesson position';
  END IF;

  INSERT INTO public.learn_student_lesson_progress(
    user_id, lesson_id, lesson_version, current_block, completed, last_opened_at, completed_at
  )
  VALUES (
    v_user, p_lesson_id, p_lesson_version, p_current_block,
    COALESCE(p_completed, false), now(),
    CASE WHEN COALESCE(p_completed, false) THEN now() END
  )
  ON CONFLICT (user_id, lesson_id, lesson_version) DO UPDATE
  SET current_block = GREATEST(public.learn_student_lesson_progress.current_block, EXCLUDED.current_block),
      completed = public.learn_student_lesson_progress.completed OR EXCLUDED.completed,
      last_opened_at = now(),
      completed_at = COALESCE(public.learn_student_lesson_progress.completed_at, EXCLUDED.completed_at);

  SELECT count(*) INTO v_total
  FROM public.learn_published_lessons
  WHERE topic_id = v_topic;

  SELECT count(*) INTO v_done
  FROM public.learn_published_lessons l
  JOIN public.learn_student_lesson_progress p
    ON p.lesson_id = l.id
   AND p.lesson_version = l.version
   AND p.user_id = v_user
   AND p.completed
  WHERE l.topic_id = v_topic;

  WITH distinct_questions AS (
    SELECT a.lesson_id, a.lesson_version, a.block_index, bool_or(a.is_correct) AS correct
    FROM public.learn_student_lesson_attempts a
    JOIN public.learn_published_lessons l
      ON l.id = a.lesson_id AND l.version = a.lesson_version
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN l.content->>'schemaVersion' = '2'
        THEN l.content->'blocks' ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS question_blocks(block, ordinal)
    WHERE a.user_id = v_user
      AND a.topic_id = v_topic
      AND question_blocks.ordinal - 1 = a.block_index
      AND question_blocks.block->>'type' = 'question'
    GROUP BY a.lesson_id, a.lesson_version, a.block_index
  )
  SELECT count(*), count(*) FILTER (WHERE correct)
  INTO v_attempted, v_right
  FROM distinct_questions;

  v_mastered := v_total > 0
    AND v_done = v_total
    AND v_attempted >= 5
    AND v_right::numeric / NULLIF(v_attempted, 0) >= 0.8;

  INSERT INTO public.learn_student_topic_progress(
    user_id, topic_id, lessons_completed, challenge_completed, completed_at, updated_at
  )
  VALUES (
    v_user, v_topic, v_total > 0 AND v_done = v_total,
    v_mastered,
    CASE WHEN v_mastered THEN now() END,
    now()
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
    'saved', true,
    'completed', COALESCE(p_completed, false),
    'topic_lessons_completed', v_total > 0 AND v_done = v_total,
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

CREATE OR REPLACE FUNCTION public.learn_submit_lesson_answer(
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
  v_total integer;
  v_attempted integer;
  v_right integer;
  v_lessons_done boolean;
  v_mastered boolean;
BEGIN
  SELECT snapshot, version INTO v_snapshot, v_version
  FROM public.learn_content_publications
  WHERE entity_type = 'lesson' AND entity_id = p_lesson_id
  ORDER BY version DESC
  LIMIT 1;

  IF v_snapshot IS NULL
     OR v_snapshot->>'status' <> 'published'
     OR v_snapshot->'content'->>'schemaVersion' <> '2'
     OR p_block_index < 0
     OR p_block_index >= jsonb_array_length(v_snapshot->'content'->'blocks') THEN
    RAISE EXCEPTION 'Published question not found';
  END IF;

  v_block := v_snapshot->'content'->'blocks'->p_block_index;

  IF v_block->>'type' <> 'question'
     OR NOT EXISTS (
       SELECT 1
       FROM jsonb_array_elements(v_block->'options') AS options(option)
       WHERE option->>'id' = p_selected_option
     ) THEN
    RAISE EXCEPTION 'Select a valid published answer option';
  END IF;

  v_topic := (v_snapshot->>'topic_id')::uuid;
  v_key := v_block->>'answerKey';
  v_correct := p_selected_option = v_key;

  INSERT INTO public.learn_student_lesson_attempts(
    user_id, topic_id, lesson_id, lesson_version, block_index, selected_option, is_correct
  )
  VALUES (v_user, v_topic, p_lesson_id, v_version, p_block_index, p_selected_option, v_correct);

  SELECT count(*) INTO v_total
  FROM public.learn_published_lessons
  WHERE topic_id = v_topic;

  WITH distinct_questions AS (
    SELECT a.lesson_id, a.lesson_version, a.block_index, bool_or(a.is_correct) AS correct
    FROM public.learn_student_lesson_attempts a
    JOIN public.learn_published_lessons l
      ON l.id = a.lesson_id AND l.version = a.lesson_version
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN l.content->>'schemaVersion' = '2'
        THEN l.content->'blocks' ELSE '[]'::jsonb END
    ) WITH ORDINALITY AS question_blocks(block, ordinal)
    WHERE a.user_id = v_user
      AND a.topic_id = v_topic
      AND question_blocks.ordinal - 1 = a.block_index
      AND question_blocks.block->>'type' = 'question'
    GROUP BY a.lesson_id, a.lesson_version, a.block_index
  )
  SELECT count(*), count(*) FILTER (WHERE correct)
  INTO v_attempted, v_right
  FROM distinct_questions;

  SELECT COALESCE(bool_or(lessons_completed), false)
  INTO v_lessons_done
  FROM public.learn_student_topic_progress
  WHERE user_id = v_user AND topic_id = v_topic;

  v_mastered := v_total > 0
    AND v_lessons_done
    AND v_attempted >= 5
    AND v_right::numeric / NULLIF(v_attempted, 0) >= 0.8;

  INSERT INTO public.learn_student_topic_progress(
    user_id, topic_id, lessons_completed, challenge_completed, completed_at, updated_at
  )
  VALUES (
    v_user, v_topic, v_lessons_done, v_mastered,
    CASE WHEN v_lessons_done AND v_mastered THEN now() END,
    now()
  )
  ON CONFLICT (user_id, topic_id) DO UPDATE
  SET challenge_completed = public.learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed,
      completed_at = CASE
        WHEN public.learn_student_topic_progress.lessons_completed
          AND (public.learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed)
          THEN COALESCE(public.learn_student_topic_progress.completed_at, now())
        ELSE public.learn_student_topic_progress.completed_at
      END,
      updated_at = now();

  RETURN jsonb_build_object(
    'is_correct', v_correct,
    'correct_option', v_key,
    'explanation', COALESCE(v_block->>'explanation', ''),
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

REVOKE ALL ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_submit_lesson_answer(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.learn_submit_lesson_answer(uuid, integer, text) TO authenticated;

COMMIT;

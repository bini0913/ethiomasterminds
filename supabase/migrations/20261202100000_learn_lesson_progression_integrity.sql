-- Learn progression integrity: enforce sequential block advancement on the server.
-- The student player records the block being left; resume opens the next block.
-- No student progress or curriculum content is seeded or rewritten.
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
  v_saved_block integer;
  v_has_progress boolean := false;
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

  IF v_block_count < 1
     OR p_current_block < 0
     OR p_current_block >= v_block_count
     OR (COALESCE(p_completed, false) AND p_current_block <> v_block_count - 1) THEN
    RAISE EXCEPTION 'Invalid lesson position';
  END IF;

  -- Lock the progress row so concurrent requests cannot race past the
  -- sequential progression check.
  SELECT current_block INTO v_saved_block
  FROM public.learn_student_lesson_progress
  WHERE user_id = v_user
    AND lesson_id = p_lesson_id
    AND lesson_version = p_lesson_version
  FOR UPDATE;

  v_has_progress := FOUND;

  IF NOT v_has_progress THEN
    -- A new lesson must start at block zero. Completion cannot be the first write.
    IF p_current_block <> 0 OR COALESCE(p_completed, false) THEN
      RAISE EXCEPTION 'Start the lesson at its first block before advancing';
    END IF;

    INSERT INTO public.learn_student_lesson_progress(
      user_id, lesson_id, lesson_version, current_block, completed, last_opened_at
    )
    VALUES (v_user, p_lesson_id, p_lesson_version, 0, false, now())
    ON CONFLICT (user_id, lesson_id, lesson_version) DO NOTHING;

    -- Re-read after the insert to handle two first-open requests safely.
    SELECT current_block INTO v_saved_block
    FROM public.learn_student_lesson_progress
    WHERE user_id = v_user
      AND lesson_id = p_lesson_id
      AND lesson_version = p_lesson_version
    FOR UPDATE;

    v_has_progress := FOUND;
    IF NOT v_has_progress THEN
      RAISE EXCEPTION 'Could not initialize lesson progress';
    END IF;
  END IF;

  -- Save the block being left; future positions may advance by one only.
  IF p_current_block > v_saved_block + 1 THEN
    RAISE EXCEPTION 'Lesson blocks must be completed in sequence';
  END IF;

  -- Completion requires a previously acknowledged final-block transition.
  IF COALESCE(p_completed, false)
     AND v_saved_block < v_block_count - 1 THEN
    RAISE EXCEPTION 'Complete the lesson blocks in order before finishing';
  END IF;

  UPDATE public.learn_student_lesson_progress
  SET current_block = GREATEST(current_block, p_current_block),
      completed = completed OR COALESCE(p_completed, false),
      last_opened_at = now(),
      completed_at = COALESCE(
        completed_at,
        CASE WHEN COALESCE(p_completed, false) THEN now() END
      )
  WHERE user_id = v_user
    AND lesson_id = p_lesson_id
    AND lesson_version = p_lesson_version;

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
      challenge_completed = learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed,
      completed_at = CASE
        WHEN EXCLUDED.lessons_completed
          AND (learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed)
          THEN COALESCE(learn_student_topic_progress.completed_at, now())
        ELSE learn_student_topic_progress.completed_at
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


REVOKE ALL ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) TO authenticated;

COMMIT;

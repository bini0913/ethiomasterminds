-- Enforce the topic lesson-completion prerequisite when opening a Boss Challenge.
-- This is a UI progression gate backed by the signed-in student's own saved progress.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_assert_topic_challenge_access(p_topic_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_total integer;
  v_done integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'An authenticated student account is required';
  END IF;

  SELECT count(*)
  INTO v_total
  FROM public.learn_published_lessons
  WHERE topic_id = p_topic_id;

  IF v_total = 0 THEN
    RAISE EXCEPTION 'This topic has no published lessons or is not available to this student';
  END IF;

  SELECT count(*)
  INTO v_done
  FROM public.learn_published_lessons lesson
  JOIN public.learn_student_lesson_progress progress
    ON progress.lesson_id = lesson.id
   AND progress.lesson_version = lesson.version
   AND progress.user_id = v_user
   AND progress.completed
  WHERE lesson.topic_id = p_topic_id;

  IF v_done <> v_total THEN
    RAISE EXCEPTION 'Complete all published lessons in this topic before starting its challenge';
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'lessons_completed', v_done,
    'lessons_total', v_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public.learn_assert_topic_challenge_access(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_assert_topic_challenge_access(uuid) TO authenticated;

COMMIT;

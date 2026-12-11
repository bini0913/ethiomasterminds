-- Enforce strict, server-side sequential lesson unlocking across each published unit.
-- Students may open a lesson only after completing every earlier published lesson
-- in the same unit at its currently published version. No student data is rewritten.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_assert_student_lesson_access(p_lesson_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_grade integer;
  v_curriculum text;
  v_curriculum_code text;
  v_curriculum_id uuid;
  v_lesson_grade integer;
  v_lesson_curriculum uuid;
  v_unit_id uuid;
  v_topic_sequence integer;
  v_lesson_sequence integer;
  v_prior_incomplete integer := 0;
BEGIN
  IF v_user IS NULL OR NOT public.has_role(v_user, 'student'::public.app_role) THEN
    RAISE EXCEPTION 'An authenticated student account is required';
  END IF;

  SELECT COALESCE(NULLIF(substring(profile.grade FROM '[0-9]{1,2}'), '')::integer, academic.grade),
         academic.curriculum
  INTO v_grade, v_curriculum
  FROM public.academic_profiles academic
  LEFT JOIN public.profiles profile ON profile.id = academic.user_id
  WHERE academic.user_id = v_user;

  IF v_grade IS NULL OR v_grade NOT BETWEEN 9 AND 12 OR COALESCE(v_curriculum, '') = '' THEN
    RAISE EXCEPTION 'Complete your academic grade and curriculum setup before opening Learn lessons';
  END IF;

  v_curriculum_code := trim(both '_' FROM regexp_replace(lower(trim(v_curriculum)), '[^a-z0-9]+', '_', 'g'));
  SELECT id INTO v_curriculum_id
  FROM public.learn_published_curricula
  WHERE code = v_curriculum_code
  LIMIT 1;

  SELECT unit.grade_level, unit.curriculum_id, unit.id,
         topic.sequence_number, lesson.sequence_number
  INTO v_lesson_grade, v_lesson_curriculum, v_unit_id,
       v_topic_sequence, v_lesson_sequence
  FROM public.learn_published_lessons lesson
  JOIN public.learn_published_topics topic ON topic.id = lesson.topic_id
  JOIN public.learn_published_units unit ON unit.id = topic.unit_id
  WHERE lesson.id = p_lesson_id;

  IF v_lesson_grade IS NULL OR v_lesson_grade <> v_grade
     OR v_curriculum_id IS NULL OR v_lesson_curriculum <> v_curriculum_id THEN
    RAISE EXCEPTION 'This lesson is not available for your selected grade and curriculum';
  END IF;

  -- Sequence is ordered first by topic, then by lesson within that topic.
  -- The current publication version is required so revised content must be
  -- completed again before the learner proceeds.
  SELECT count(*)
  INTO v_prior_incomplete
  FROM public.learn_published_lessons prior_lesson
  JOIN public.learn_published_topics prior_topic
    ON prior_topic.id = prior_lesson.topic_id
  JOIN public.learn_published_units prior_unit
    ON prior_unit.id = prior_topic.unit_id
  WHERE prior_unit.id = v_unit_id
    AND (
      prior_topic.sequence_number < v_topic_sequence
      OR (
        prior_topic.sequence_number = v_topic_sequence
        AND prior_lesson.sequence_number < v_lesson_sequence
      )
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.learn_student_lesson_progress progress
      WHERE progress.user_id = v_user
        AND progress.lesson_id = prior_lesson.id
        AND progress.lesson_version = prior_lesson.version
        AND progress.completed
    );

  IF v_prior_incomplete > 0 THEN
    RAISE EXCEPTION 'Complete earlier lessons in this unit before opening this lesson';
  END IF;

  RETURN v_user;
END;
$$;

REVOKE ALL ON FUNCTION public.learn_assert_student_lesson_access(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_assert_student_lesson_access(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_submit_lesson_answer(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_save_lesson_progress(uuid, integer, integer, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.learn_submit_lesson_answer(uuid, integer, text) TO authenticated;

COMMIT;

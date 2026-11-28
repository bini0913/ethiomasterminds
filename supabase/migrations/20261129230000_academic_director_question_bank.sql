BEGIN;

CREATE OR REPLACE FUNCTION public.school_academic_director_question_bank(p_school_id uuid)
RETURNS TABLE (
  quiz_id uuid,
  title text,
  subject_name text,
  grade_label text,
  section_id uuid,
  review_status text,
  teacher_name text,
  created_at timestamptz,
  question_count bigint,
  question_type_counts jsonb,
  difficulty_counts jsonb
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.school_leadership_appointments appointment
    JOIN public.school_memberships leader
      ON leader.id = appointment.membership_id
     AND leader.school_id = appointment.school_id
    WHERE appointment.school_id = p_school_id
      AND appointment.position = 'academic_director'
      AND appointment.status = 'active'
      AND appointment.start_date <= CURRENT_DATE
      AND (appointment.end_date IS NULL OR appointment.end_date >= CURRENT_DATE)
      AND leader.user_id = auth.uid()
      AND leader.status = 'active'
      AND 'review_assessments' = ANY(coalesce(appointment.permissions, ARRAY[]::text[]))
  ) THEN
    RAISE EXCEPTION 'Academic Director assessment-review permission is required';
  END IF;

  RETURN QUERY
  SELECT
    quiz.id,
    quiz.title::text,
    quiz.subject::text,
    quiz.grade::text,
    quiz.school_section_id,
    coalesce(quiz.school_review_status, CASE WHEN quiz.is_approved THEN 'approved' ELSE 'unreviewed' END)::text,
    coalesce(nullif(profile.name, ''), nullif(teacher.school_username, ''), 'School teacher')::text,
    quiz.created_at,
    coalesce(question_stats.question_count, 0)::bigint,
    coalesce(question_stats.question_type_counts, '{}'::jsonb),
    coalesce(question_stats.difficulty_counts, '{}'::jsonb)
  FROM public.quizzes quiz
  LEFT JOIN public.school_memberships teacher
    ON teacher.id = quiz.school_teacher_membership_id
   AND teacher.school_id = quiz.school_id
  LEFT JOIN public.profiles profile ON profile.id = teacher.user_id
  LEFT JOIN LATERAL (
    SELECT
      (SELECT count(*) FROM public.questions question WHERE question.quiz_id = quiz.id) AS question_count,
      (SELECT coalesce(jsonb_object_agg(types.question_type, types.type_count), '{}'::jsonb)
       FROM (
         SELECT coalesce(nullif(question.question_type, ''), 'unspecified') AS question_type, count(*) AS type_count
         FROM public.questions question
         WHERE question.quiz_id = quiz.id
         GROUP BY coalesce(nullif(question.question_type, ''), 'unspecified')
       ) types) AS question_type_counts,
      (SELECT coalesce(jsonb_object_agg(difficulties.difficulty, difficulties.difficulty_count), '{}'::jsonb)
       FROM (
         SELECT coalesce(nullif(question.difficulty, ''), 'unspecified') AS difficulty, count(*) AS difficulty_count
         FROM public.questions question
         WHERE question.quiz_id = quiz.id
         GROUP BY coalesce(nullif(question.difficulty, ''), 'unspecified')
       ) difficulties) AS difficulty_counts
  ) question_stats ON true
  WHERE quiz.school_id = p_school_id
    AND quiz.school_id IS NOT NULL
  ORDER BY quiz.created_at DESC NULLS LAST, quiz.id;
END;
$$;

REVOKE ALL ON FUNCTION public.school_academic_director_question_bank(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_question_bank(uuid) TO authenticated;

COMMIT;

-- Academic Director Part 2: school-wide, read-only Master Minds app activity analytics.
-- Only server-recorded activity counts are exposed; no answer keys, answer payloads,
-- private messages, or AI-generated personal interpretations are returned.

BEGIN;

-- Extend the existing appointment permission allow-list before backfilling the
-- new permission onto Academic Director appointments.
ALTER TABLE public.school_leadership_appointments
  DROP CONSTRAINT IF EXISTS school_leadership_appointments_permissions_check;

ALTER TABLE public.school_leadership_appointments
  ADD CONSTRAINT school_leadership_appointments_permissions_check
  CHECK (permissions <@ ARRAY[
    'view_students', 'view_staff', 'view_attendance', 'review_attendance',
    'view_academics', 'review_assessments', 'review_results', 'view_curriculum',
    'manage_team_tasks', 'assign_team_tasks', 'view_reports', 'view_app_analytics',
    'publish_announcements', 'view_discipline', 'review_discipline',
    'view_finance_summary', 'manage_meetings'
  ]::text[]);

CREATE OR REPLACE FUNCTION public.school_force_academic_director_permissions()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NEW.position = 'academic_director' THEN
    NEW.permissions := ARRAY[
      'view_students',
      'view_staff',
      'view_attendance',
      'view_academics',
      'review_assessments',
      'review_results',
      'view_curriculum',
      'view_reports',
      'view_app_analytics',
      'publish_announcements',
      'manage_meetings'
    ]::text[];
  END IF;
  RETURN NEW;
END;
$function$;

UPDATE public.school_leadership_appointments
SET permissions = ARRAY[
  'view_students',
  'view_staff',
  'view_attendance',
  'view_academics',
  'review_assessments',
  'review_results',
  'view_curriculum',
  'view_reports',
  'view_app_analytics',
  'publish_announcements',
  'manage_meetings'
]::text[],
updated_at = now()
WHERE position = 'academic_director'
  AND NOT (permissions @> ARRAY['view_app_analytics']::text[]);

CREATE OR REPLACE FUNCTION public.school_academic_director_app_analytics(p_school_id uuid)
RETURNS TABLE (
  membership_id uuid,
  user_id uuid,
  student_name text,
  school_username text,
  grade_label text,
  section_id uuid,
  xp bigint,
  level integer,
  rank text,
  quiz_attempts bigint,
  quiz_correct bigint,
  quiz_accuracy numeric,
  study_sessions bigint,
  completed_study_sessions bigint,
  study_minutes bigint,
  books_opened bigint,
  books_completed bigint,
  reading_minutes bigint,
  flashcards_tracked bigint,
  flashcards_reviewed bigint,
  flashcard_repetitions bigint,
  multiplayer_matches bigint,
  multiplayer_wins bigint,
  multiplayer_accuracy numeric,
  tournament_entries bigint,
  early_activities bigint,
  videos_watched bigint,
  videos_completed bigint,
  revision_items bigint,
  revision_reviews bigint,
  study_plans bigint,
  completed_study_plans bigint,
  study_tasks bigint,
  completed_study_tasks bigint,
  study_mode_calls bigint,
  study_competitions bigint,
  last_app_activity timestamptz,
  learning_dna_last_analyzed_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT public.school_leadership_has_permission(
    p_school_id, 'view_app_analytics', NULL, NULL, NULL
  ) OR NOT EXISTS (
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
      AND leader.school_role = 'teacher'
      AND leader.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Academic Director app analytics access is required';
  END IF;

  RETURN QUERY
  SELECT
    student.id,
    student.user_id,
    COALESCE(NULLIF(BTRIM(profile.name), ''), NULLIF(student.school_username, ''), 'Student')::text,
    student.school_username,
    student.grade_label,
    student.section_id,
    COALESCE(profile.xp, 0)::bigint,
    COALESCE(profile.level, 1)::integer,
    profile.rank::text,
    COALESCE(quiz.attempts, 0)::bigint,
    COALESCE(quiz.correct, 0)::bigint,
    quiz.accuracy,
    COALESCE(study.sessions, 0)::bigint,
    COALESCE(study.completed_sessions, 0)::bigint,
    COALESCE(study.minutes, 0)::bigint,
    COALESCE(reading.opened, 0)::bigint,
    COALESCE(reading.completed, 0)::bigint,
    COALESCE(reading.minutes, 0)::bigint,
    COALESCE(cards.tracked, 0)::bigint,
    COALESCE(cards.reviewed, 0)::bigint,
    COALESCE(cards.repetitions, 0)::bigint,
    COALESCE(matches.played, 0)::bigint,
    COALESCE(matches.wins, 0)::bigint,
    matches.accuracy,
    COALESCE(tournaments.joined, 0)::bigint,
    COALESCE(early.activities, 0)::bigint,
    COALESCE(videos.watched, 0)::bigint,
    COALESCE(videos.completed, 0)::bigint,
    COALESCE(revision.items, 0)::bigint,
    COALESCE(revision.reviews, 0)::bigint,
    COALESCE(plans.total, 0)::bigint,
    COALESCE(plans.completed, 0)::bigint,
    COALESCE(tasks.total, 0)::bigint,
    COALESCE(tasks.completed, 0)::bigint,
    COALESCE(calls.joined, 0)::bigint,
    COALESCE(competitions.joined, 0)::bigint,
    GREATEST(
      quiz.last_at,
      study.last_at,
      reading.last_at,
      cards.last_at,
      matches.last_at,
      tournaments.last_at,
      early.last_at,
      videos.last_at,
      revision.last_at,
      plans.last_at,
      tasks.last_at,
      calls.last_at,
      competitions.last_at
    ),
    dna.last_analyzed_at
  FROM public.school_memberships student
  JOIN public.profiles profile
    ON profile.id = student.user_id
  LEFT JOIN public.learning_dna dna
    ON dna.user_id = student.user_id
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS attempts,
      COUNT(*) FILTER (WHERE attempt.is_correct IS TRUE)::bigint AS correct,
      CASE WHEN COUNT(*) = 0 THEN NULL
        ELSE ROUND(
          COUNT(*) FILTER (WHERE attempt.is_correct IS TRUE)::numeric
          / COUNT(*)::numeric * 100, 2
        )
      END AS accuracy,
      MAX(attempt.created_at) AS last_at
    FROM public.question_attempts attempt
    WHERE attempt.user_id = student.user_id
  ) quiz ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS sessions,
      COUNT(*) FILTER (WHERE session.status = 'completed')::bigint AS completed_sessions,
      COALESCE(SUM(GREATEST(session.duration, 0)), 0)::bigint AS minutes,
      MAX(COALESCE(session.end_time, session.start_time, session.created_at)) AS last_at
    FROM public.study_sessions session
    WHERE session.user_id = student.user_id
  ) study ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS opened,
      COUNT(*) FILTER (WHERE COALESCE(progress.completion_percent, 0) >= 100)::bigint AS completed,
      (COALESCE(SUM(GREATEST(progress.time_spent_seconds, 0)), 0) / 60)::bigint AS minutes,
      MAX(progress.updated_at) AS last_at
    FROM public.reading_progress progress
    WHERE progress.user_id = student.user_id
  ) reading ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS tracked,
      COUNT(*) FILTER (WHERE card.last_reviewed_at IS NOT NULL)::bigint AS reviewed,
      COALESCE(SUM(GREATEST(card.repetition_count, 0)), 0)::bigint AS repetitions,
      MAX(card.last_reviewed_at) AS last_at
    FROM public.user_flashcard_progress card
    WHERE card.user_id = student.user_id
  ) cards ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS played,
      COUNT(*) FILTER (WHERE result.placement = 1)::bigint AS wins,
      CASE WHEN COUNT(*) = 0 THEN NULL ELSE ROUND(AVG(result.accuracy), 2) END AS accuracy,
      MAX(result.created_at) AS last_at
    FROM public.multiplayer_match_results result
    WHERE result.user_id = student.user_id
  ) matches ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::bigint AS joined, MAX(entry.registered_at) AS last_at
    FROM public.tournament_participants entry
    WHERE entry.user_id = student.user_id
  ) tournaments ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::bigint AS activities, MAX(entry.created_at) AS last_at
    FROM public.early_activity_attempts entry
    WHERE entry.user_id = student.user_id
  ) early ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS watched,
      COUNT(*) FILTER (WHERE entry.completed IS TRUE)::bigint AS completed,
      MAX(entry.updated_at) AS last_at
    FROM public.early_video_views entry
    WHERE entry.user_id = student.user_id
  ) videos ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS items,
      COALESCE(SUM(GREATEST(entry.times_reviewed, 0)), 0)::bigint AS reviews,
      MAX(COALESCE(entry.last_reviewed_at, entry.scheduled_for)) AS last_at
    FROM public.revision_schedule entry
    WHERE entry.user_id = student.user_id
  ) revision ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS total,
      COUNT(*) FILTER (WHERE entry.completed IS TRUE)::bigint AS completed,
      MAX(entry.created_at) AS last_at
    FROM public.study_plans entry
    WHERE entry.user_id = student.user_id
  ) plans ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COUNT(*)::bigint AS total,
      COUNT(*) FILTER (WHERE entry.completed IS TRUE)::bigint AS completed,
      MAX(entry.created_at) AS last_at
    FROM public.study_tasks entry
    WHERE entry.user_id = student.user_id
  ) tasks ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*) FILTER (WHERE entry.status IN ('accepted', 'left'))::bigint AS joined,
      MAX(COALESCE(entry.responded_at, entry.created_at)) AS last_at
    FROM public.study_call_participants entry
    WHERE entry.user_id = student.user_id
  ) calls ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::bigint AS joined, MAX(entry.joined_at) AS last_at
    FROM public.study_participants entry
    WHERE entry.user_id = student.user_id
  ) competitions ON TRUE
  WHERE student.school_id = p_school_id
    AND student.school_role = 'student'
    AND student.status = 'active'
  ORDER BY COALESCE(profile.xp, 0) DESC, profile.level DESC, student.school_username;
END;
$function$;

REVOKE ALL ON FUNCTION public.school_academic_director_app_analytics(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.school_academic_director_app_analytics(uuid) TO authenticated;

COMMIT;

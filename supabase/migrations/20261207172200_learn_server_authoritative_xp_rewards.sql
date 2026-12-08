-- Award a fixed, server-verified Learn XP reward once per lesson per student.
-- The reward ledger is private; clients can only invoke the guarded claim function.
BEGIN;

CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;

CREATE TABLE public.learn_lesson_xp_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.learn_lessons(id) ON DELETE CASCADE,
  lesson_version integer NOT NULL CHECK (lesson_version > 0),
  xp_awarded integer NOT NULL DEFAULT 10 CHECK (xp_awarded = 10),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learn_lesson_xp_rewards_user_lesson_key UNIQUE (user_id, lesson_id)
);

ALTER TABLE public.learn_lesson_xp_rewards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.learn_lesson_xp_rewards FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.learn_claim_lesson_xp(p_lesson_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid;
  v_lesson_version integer;
  v_completed boolean;
  v_reward_id uuid;
  v_xp constant integer := 10;
  v_new_xp integer;
  v_new_level integer;
  v_new_rank text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Reuse the authoritative grade, curriculum, and student-role guard.
  v_user_id := public.learn_assert_student_lesson_access(p_lesson_id);

  SELECT lesson.version
    INTO v_lesson_version
  FROM public.learn_published_lessons AS lesson
  WHERE lesson.id = p_lesson_id;

  IF NOT FOUND OR v_lesson_version IS NULL THEN
    RAISE EXCEPTION 'This lesson is not currently published';
  END IF;

  -- A reward is claimable only after the current published version is complete.
  SELECT progress.completed
    INTO v_completed
  FROM public.learn_student_lesson_progress AS progress
  WHERE progress.user_id = v_user_id
    AND progress.lesson_id = p_lesson_id
    AND progress.lesson_version = v_lesson_version
  FOR UPDATE;

  IF NOT FOUND OR v_completed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Complete the current lesson before claiming its XP';
  END IF;

  -- Serialize this student's reward claims before writing the idempotency key.
  PERFORM 1
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student profile not found';
  END IF;

  INSERT INTO public.learn_lesson_xp_rewards (
    user_id, lesson_id, lesson_version, xp_awarded
  )
  VALUES (v_user_id, p_lesson_id, v_lesson_version, v_xp)
  ON CONFLICT (user_id, lesson_id) DO NOTHING
  RETURNING id INTO v_reward_id;

  IF v_reward_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_claimed', true,
      'xp_awarded', 0
    );
  END IF;

  UPDATE public.profiles
  SET xp = COALESCE(xp, 0) + v_xp,
      level = GREATEST(1, FLOOR((COALESCE(xp, 0) + v_xp) / 100.0)::integer + 1),
      rank = public.calculate_rank(COALESCE(xp, 0) + v_xp),
      season_xp = COALESCE(season_xp, 0) + v_xp,
      updated_at = now()
  WHERE id = v_user_id
  RETURNING xp, level, rank INTO v_new_xp, v_new_level, v_new_rank;

  INSERT INTO public.user_currency (user_id, coins)
  VALUES (v_user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN jsonb_build_object(
    'success', true,
    'already_claimed', false,
    'xp_awarded', v_xp,
    'total_xp', v_new_xp,
    'level', v_new_level,
    'rank', v_new_rank
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.learn_claim_lesson_xp(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.learn_claim_lesson_xp(uuid) TO authenticated;

-- Expose only an invoker wrapper through the Data API. The privileged work
-- remains in the non-exposed private schema and still checks auth.uid().
CREATE OR REPLACE FUNCTION public.learn_claim_lesson_xp(p_lesson_id uuid)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $wrapper$
  SELECT private.learn_claim_lesson_xp(p_lesson_id);
$wrapper$;

REVOKE ALL ON FUNCTION public.learn_claim_lesson_xp(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.learn_claim_lesson_xp(uuid) TO authenticated;

COMMIT;

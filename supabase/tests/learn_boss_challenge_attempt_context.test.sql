BEGIN;
SET LOCAL search_path = public, extensions;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(9);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'learn_student_lesson_attempts'
      AND column_name = 'attempt_context'
  ),
  'lesson attempts record whether they came from lesson practice or Boss Challenge'
);

SELECT ok(
  (SELECT column_default LIKE '%lesson%'
   FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'learn_student_lesson_attempts'
     AND column_name = 'attempt_context'),
  'existing and future ordinary lesson attempts default to lesson context'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.learn_student_lesson_attempts'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%lesson%'
      AND pg_get_constraintdef(oid) LIKE '%challenge%'
  ),
  'attempt context is restricted to the supported values'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)', 'EXECUTE'),
  'anonymous users cannot submit Boss Challenge answers'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)', 'EXECUTE'),
  'authenticated students can submit guarded Boss Challenge answers'
);

SELECT ok(
  position('learn_assert_topic_challenge_access' IN lower(pg_get_functiondef('public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)'::regprocedure))) > 0,
  'the answer RPC re-checks lesson completion on the server'
);

SELECT ok(
  position('attempt_context' IN lower(pg_get_functiondef('public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)'::regprocedure))) > 0
  AND position('challenge' IN lower(pg_get_functiondef('public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)'::regprocedure))) > 0,
  'Boss Challenge answers are stored with a distinct attempt context'
);

SELECT ok(
  position('set search_path' IN lower(pg_get_functiondef('public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)'::regprocedure))) > 0
  AND position('pg_temp' IN lower(pg_get_functiondef('public.learn_submit_topic_challenge_answer(uuid,uuid,integer,text)'::regprocedure))) > 0,
  'the security definer answer RPC uses a fixed search path'
);

SELECT ok(
  position('attempt_context' IN lower(pg_get_functiondef('public.learn_submit_lesson_answer(uuid,integer,text)'::regprocedure))) = 0,
  'ordinary lesson answers continue using the lesson-context column default'
);

SELECT * FROM finish();
ROLLBACK;

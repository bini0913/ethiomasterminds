BEGIN;
SET LOCAL search_path = public, extensions;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;

SELECT plan(12);

SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_save_lesson_progress(uuid,integer,integer,boolean)', 'EXECUTE'),
  'anonymous users cannot call lesson progress persistence'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.learn_save_lesson_progress(uuid,integer,integer,boolean)', 'EXECUTE'),
  'authenticated students can call guarded lesson progress persistence'
);
SELECT ok(
  position('for update' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'lesson progress row is locked during progression validation'
);
SELECT ok(
  position('p_current_block > v_saved_block + 1' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'server rejects skipped lesson blocks'
);
SELECT ok(
  position('p_current_block <> 0 or coalesce(p_completed, false)' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'a new lesson must begin at block zero and cannot be completed immediately'
);
SELECT ok(
  position('v_saved_block < v_block_count - 2' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'lesson completion requires the previous block to have been reached'
);
SELECT ok(
  position('on conflict (user_id, lesson_id, lesson_version) do nothing' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'concurrent first-open requests initialize progress safely'
);
SELECT ok(
  position('set search_path' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0
  AND position('pg_temp' IN lower(pg_get_functiondef('public.learn_save_lesson_progress(uuid,integer,integer,boolean)'::regprocedure))) > 0,
  'security definer function uses a fixed search path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_assert_student_lesson_access(uuid)', 'EXECUTE'),
  'anonymous users cannot call the student lesson access check'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.learn_assert_student_lesson_access(uuid)', 'EXECUTE'),
  'authenticated students can call the self-scoped lesson access check'
);
SELECT ok(
  position('v_prior_incomplete > 0' IN lower(pg_get_functiondef('public.learn_assert_student_lesson_access(uuid)'::regprocedure))) > 0
  AND position('prior_topic.sequence_number < v_topic_sequence' IN lower(pg_get_functiondef('public.learn_assert_student_lesson_access(uuid)'::regprocedure))) > 0
  AND position('prior_lesson.sequence_number < v_lesson_sequence' IN lower(pg_get_functiondef('public.learn_assert_student_lesson_access(uuid)'::regprocedure))) > 0,
  'server-side lesson access requires every earlier published lesson in the unit to be complete'
);

SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.learn_assert_student_lesson_access(uuid)'::regprocedure),
  'student lesson access validation runs as the caller rather than as a definer'
);

SELECT * FROM finish();
ROLLBACK;

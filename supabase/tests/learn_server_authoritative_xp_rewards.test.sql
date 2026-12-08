BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(18);

SELECT ok(
  has_function_privilege('authenticated', 'public.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'authenticated students can call the guarded Learn XP claim'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'anonymous users cannot claim Learn XP'
);
SELECT ok(
  has_function_privilege('authenticated', 'private.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'the authenticated invoker wrapper can call the private reward implementation'
);
SELECT ok(
  NOT has_function_privilege('anon', 'private.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'anonymous users cannot execute the private reward implementation'
);
SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'private.learn_claim_lesson_xp(uuid)'::regprocedure),
  'only the private implementation runs with definer privileges'
);
SELECT ok(
  NOT (SELECT prosecdef FROM pg_proc WHERE oid = 'public.learn_claim_lesson_xp(uuid)'::regprocedure),
  'the public Data API wrapper runs with invoker privileges'
);
SELECT ok(
  has_schema_privilege('authenticated', 'private', 'USAGE'),
  'authenticated callers can reach the private function through the invoker wrapper'
);
SELECT ok(
  NOT has_schema_privilege('anon', 'private', 'USAGE'),
  'anonymous callers cannot access the private schema'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_lesson_xp_rewards', 'SELECT'),
  'students cannot read the private Learn XP reward ledger directly'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_lesson_xp_rewards', 'INSERT'),
  'students cannot insert reward ledger rows directly'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_lesson_xp_rewards', 'UPDATE'),
  'students cannot alter reward ledger rows directly'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learn_lesson_xp_rewards'::regclass),
  'Learn XP reward ledger has row-level security enabled'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.learn_lesson_xp_rewards'::regclass
      AND conname = 'learn_lesson_xp_rewards_user_lesson_key'
  ),
  'a student can receive a Learn lesson reward only once per lesson'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.learn_lesson_xp_rewards'::regclass
      AND conname = 'learn_lesson_xp_rewards_xp_awarded_check'
  ),
  'the reward ledger enforces the fixed ten-XP amount'
);
SELECT ok(
  position('auth.uid()' in lower(pg_get_functiondef('private.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim requires an authenticated caller'
);
SELECT ok(
  position('learn_assert_student_lesson_access' in lower(pg_get_functiondef('private.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim validates student grade and curriculum access'
);
SELECT ok(
  position('lesson_version = v_lesson_version' in lower(pg_get_functiondef('private.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim requires completion of the current published lesson version'
);
SELECT ok(
  position('on conflict (user_id, lesson_id) do nothing' in lower(pg_get_functiondef('private.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim is idempotent under duplicate and concurrent requests'
);

SELECT * FROM finish();
ROLLBACK;

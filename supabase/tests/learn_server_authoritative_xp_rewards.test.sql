BEGIN;

CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(12);

SELECT ok(
  has_function_privilege('authenticated', 'public.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'authenticated students can call the guarded Learn XP claim'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_claim_lesson_xp(uuid)', 'EXECUTE'),
  'anonymous users cannot claim Learn XP'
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
  position('auth.uid()' in lower(pg_get_functiondef('public.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim requires an authenticated caller'
);
SELECT ok(
  position('learn_assert_student_lesson_access' in lower(pg_get_functiondef('public.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim validates student grade and curriculum access'
);
SELECT ok(
  position('lesson_version = v_lesson_version' in lower(pg_get_functiondef('public.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim requires completion of the current published lesson version'
);
SELECT ok(
  position('on conflict (user_id, lesson_id) do nothing' in lower(pg_get_functiondef('public.learn_claim_lesson_xp(uuid)'::regprocedure))) > 0,
  'the XP claim is idempotent under duplicate and concurrent requests'
);

SELECT * FROM finish();
ROLLBACK;

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

SELECT ok(
  to_regprocedure('public.current_user_owns_quiz(uuid)') IS NOT NULL,
  'quiz ownership helper exists'
);

SELECT ok(
  (SELECT prosecdef FROM pg_proc WHERE oid = 'public.current_user_owns_quiz(uuid)'::regprocedure),
  'quiz ownership lookup runs as a security definer to avoid policy recursion'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.current_user_owns_quiz(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.current_user_owns_quiz(uuid)', 'EXECUTE'),
  'quiz ownership helper is executable only by authenticated callers'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'quiz_assignments'
      AND policyname = 'teachers manage owned quiz assignments'
      AND qual LIKE '%current_user_owns_quiz%'
      AND with_check LIKE '%current_user_owns_quiz%'
  ),
  'quiz assignment ownership policy uses the recursion-safe helper for reads and writes'
);

SELECT ok(
  position('public.quizzes' IN coalesce((
    SELECT qual || ' ' || with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'quiz_assignments'
      AND policyname = 'teachers manage owned quiz assignments'
  ), '')) = 0,
  'quiz assignment policy does not query quizzes through RLS directly'
);

SELECT * FROM finish();
ROLLBACK;

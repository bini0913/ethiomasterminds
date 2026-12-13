BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

SELECT ok(
  to_regprocedure('public.learn_apply_content_review_outcome()') IS NOT NULL,
  'review outcome handler exists'
);
SELECT ok(
  (SELECT count(*) = 1 FROM pg_trigger
   WHERE NOT tgisinternal AND tgname = 'learn_content_reviews_apply_outcome'),
  'review decisions trigger the workflow outcome handler'
);
SELECT ok(
  position('needs_revision' IN lower(pg_get_functiondef('public.learn_apply_content_review_outcome()'::regprocedure))) > 0
  AND position('rejected' IN lower(pg_get_functiondef('public.learn_apply_content_review_outcome()'::regprocedure))) > 0,
  'revision requests and rejections are handled distinctly from approvals'
);
SELECT ok(
  position('set status = ''draft''' IN lower(pg_get_functiondef('public.learn_apply_content_review_outcome()'::regprocedure))) > 0
  AND position('version = new.reviewed_version' IN lower(pg_get_functiondef('public.learn_apply_content_review_outcome()'::regprocedure))) > 0,
  'only the exact reviewed version is returned to draft for author revision'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_apply_content_review_outcome()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.learn_apply_content_review_outcome()', 'EXECUTE')
  AND coalesce((SELECT proconfig @> ARRAY['search_path=""'] FROM pg_proc WHERE oid = 'public.learn_apply_content_review_outcome()'::regprocedure), false),
  'review outcome handler is private and uses a fixed search path'
);

SELECT * FROM finish();
ROLLBACK;

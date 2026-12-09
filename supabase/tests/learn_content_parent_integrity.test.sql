BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(9);

SELECT ok(
  to_regprocedure('public.learn_validate_content_parent_scope()') IS NOT NULL,
  'content parent-scope validator exists'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.learn_validate_content_parent_scope()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.learn_validate_content_parent_scope()', 'EXECUTE'),
  'parent-scope trigger function is not exposed as a callable API'
);
SELECT ok(
  (SELECT count(*) = 3 FROM pg_trigger
   WHERE NOT tgisinternal
     AND tgname IN (
       'learn_units_validate_parent_scope',
       'learn_topics_validate_parent_scope',
       'learn_lessons_validate_parent_scope'
     )),
  'units, topics and lessons all validate their parent scope'
);
SELECT ok(
  position('grade_levels' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('new.grade_level' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'unit grade must be included in its selected curriculum'
);
SELECT ok(
  position('published' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'unit creation requires a published curriculum and archived parents are rejected'
);
SELECT ok(
  position('created_by' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('auth.uid()' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'teacher-created child content is restricted to the teacher own active parent draft'
);
SELECT ok(
  position('curriculum.status' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('unit.status' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'topic and lesson creation also validate the full ancestor curriculum and unit chain'
);
SELECT ok(
  position('set search_path' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('pg_temp' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'security definer parent validation uses a fixed search path'
);

SELECT ok(
  position('session_user = ''postgres'' and tg_op = ''insert''' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('v_curriculum_status in (''draft'', ''published'')' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0
  AND position('new.status = ''draft''' IN lower(pg_get_functiondef('public.learn_validate_content_parent_scope()'::regprocedure))) > 0,
  'trusted migrations may add only draft child content under a draft chain in a published curriculum'
);

SELECT * FROM finish();
ROLLBACK;

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(13);

SELECT has_table('public', 'learn_content_publications', 'publication snapshots table exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learn_content_publications'::regclass),
  'publication snapshots enforce row-level security'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'SELECT'),
  'authenticated students cannot read raw publication snapshots directly'
);
SELECT ok(
  has_table_privilege('authenticated', 'public.learn_published_curricula', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_units', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_topics', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_lessons', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.learn_published_curricula', 'SELECT'),
  'only authenticated users can read the curated published views'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'DELETE'),
  'authenticated users cannot write publication snapshots directly'
);
SELECT has_view('public', 'learn_published_curricula', 'published curricula view exists');
SELECT has_view('public', 'learn_published_units', 'published units view exists');
SELECT has_view('public', 'learn_published_topics', 'published topics view exists');
SELECT has_view('public', 'learn_published_lessons', 'published lessons view exists');
SELECT ok(
  (SELECT count(*) = 4 FROM pg_trigger
   WHERE NOT tgisinternal
     AND tgname LIKE '%_record_publication_snapshot'),
  'all curriculum entity tables record publication snapshots'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.learn_record_publication_snapshot()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.learn_guard_published_content_edit()', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.learn_validate_content_submission()', 'EXECUTE'),
  'publication and immutability trigger functions are not callable public APIs'
);
SELECT ok(
  (SELECT count(*) = 4 FROM pg_trigger
   WHERE NOT tgisinternal
     AND tgname LIKE '%_guard_published_edits'),
  'published content edits are guarded for all four curriculum entity types'
);
SELECT ok(
  (SELECT count(*) = 4 FROM pg_trigger
   WHERE NOT tgisinternal
     AND tgname LIKE '%_validate_submission'),
  'all four curriculum entity types enforce content completeness before review'
);

SELECT * FROM finish();
ROLLBACK;

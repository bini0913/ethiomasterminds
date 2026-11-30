BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

SELECT has_table('public', 'learn_content_publications', 'publication snapshots table exists');
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learn_content_publications'::regclass),
  'publication snapshots enforce row-level security'
);
SELECT ok(
  has_table_privilege('authenticated', 'public.learn_content_publications', 'SELECT'),
  'authenticated students can read published snapshots'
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
  NOT has_function_privilege('authenticated', 'public.learn_record_publication_snapshot()', 'EXECUTE'),
  'publication snapshot trigger function is not a callable public API'
);

SELECT * FROM finish();
ROLLBACK;

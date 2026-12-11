BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(6);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_class AS view_row
    JOIN pg_namespace AS view_schema ON view_schema.oid = view_row.relnamespace
    WHERE view_schema.nspname = 'public'
      AND view_row.relname = 'learn_published_curricula'
      AND view_row.relkind = 'v'
      AND COALESCE((
        SELECT option_row.option_value
        FROM pg_options_to_table(view_row.reloptions) AS option_row
        WHERE option_row.option_name = 'security_invoker'
      ), 'false') = 'false'
  ),
  'published curricula view runs with its owner privileges'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_class AS view_row
    JOIN pg_namespace AS view_schema ON view_schema.oid = view_row.relnamespace
    WHERE view_schema.nspname = 'public'
      AND view_row.relname = 'learn_published_units'
      AND view_row.relkind = 'v'
      AND COALESCE((
        SELECT option_row.option_value
        FROM pg_options_to_table(view_row.reloptions) AS option_row
        WHERE option_row.option_name = 'security_invoker'
      ), 'false') = 'false'
  ),
  'published units view runs with its owner privileges'
);

SELECT ok(
  position('G9-SAMPLE-CHEM-01' in pg_get_viewdef('public.learn_published_units'::regclass, true)) > 0
  AND position('Chemistry' in pg_get_viewdef('public.learn_published_units'::regclass, true)) > 0,
  'Grade 9 SWG bridge sample is projected under Chemistry'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_class AS view_row
    JOIN pg_namespace AS view_schema ON view_schema.oid = view_row.relnamespace
    WHERE view_schema.nspname = 'public'
      AND view_row.relname = 'learn_published_topics'
      AND view_row.relkind = 'v'
      AND COALESCE((
        SELECT option_row.option_value
        FROM pg_options_to_table(view_row.reloptions) AS option_row
        WHERE option_row.option_name = 'security_invoker'
      ), 'false') = 'false'
  ),
  'published topics view runs with its owner privileges'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_class AS view_row
    JOIN pg_namespace AS view_schema ON view_schema.oid = view_row.relnamespace
    WHERE view_schema.nspname = 'public'
      AND view_row.relname = 'learn_published_lessons'
      AND view_row.relkind = 'v'
      AND COALESCE((
        SELECT option_row.option_value
        FROM pg_options_to_table(view_row.reloptions) AS option_row
        WHERE option_row.option_name = 'security_invoker'
      ), 'false') = 'false'
  ),
  'published lessons view runs with its owner privileges'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'SELECT'),
  'authenticated users do not receive direct access to internal publication history'
);

SELECT * FROM finish();
ROLLBACK;

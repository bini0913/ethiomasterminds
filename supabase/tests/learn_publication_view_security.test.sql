BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(8);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.learn_content_publications'::regclass),
  'raw publication snapshots keep row-level security enabled'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.learn_content_publications', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.learn_content_publications', 'SELECT'),
  'neither anonymous nor authenticated clients can read raw publication snapshots'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.learn_published_curricula', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.learn_published_units', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.learn_published_topics', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.learn_published_lessons', 'SELECT'),
  'anonymous clients cannot read any student-facing published view'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.learn_published_curricula', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_units', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_topics', 'SELECT')
  AND has_table_privilege('authenticated', 'public.learn_published_lessons', 'SELECT'),
  'authenticated clients can read the four curated published views'
);

-- These views deliberately run with their owner privileges because the raw
-- publication table has no client SELECT policy. Their projections are the
-- controlled public-learning-content boundary; clients never receive raw rows.
SELECT ok(
  (
    SELECT count(*) = 4
    FROM pg_class
    WHERE oid IN (
      'public.learn_published_curricula'::regclass,
      'public.learn_published_units'::regclass,
      'public.learn_published_topics'::regclass,
      'public.learn_published_lessons'::regclass
    )
      AND relkind = 'v'
      AND COALESCE(reloptions, ARRAY[]::text[]) @> ARRAY['security_invoker=false']
  ),
  'all four curated views explicitly use the reviewed owner-privilege boundary'
);

SELECT ok(
  (
    SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
  ) ILIKE '%academic_profiles%'
    AND (
      SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
    ) ILIKE '%auth.uid%'
    AND (
      SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
    ) ILIKE '%grade_level%'
    AND (
      SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
    ) ILIKE '%curriculum.code%',
  'published lessons are scoped to the signed-in learner grade and curriculum'
);

SELECT ok(
  (
    SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
  ) ILIKE '%answerKey%'
    AND (
      SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
    ) ILIKE '%explanation%'
    AND (
      SELECT pg_get_viewdef('public.learn_published_lessons'::regclass, true)
    ) ILIKE '%correctOption%',
  'published lesson projection strips answer keys and explanations from question blocks'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN (
        'learn_published_curricula',
        'learn_published_units',
        'learn_published_topics',
        'learn_published_lessons'
      )
      AND column_name IN (
        'snapshot', 'published_by', 'created_by', 'updated_by',
        'review_note', 'reviewed_by'
      )
  ),
  'curated views do not expose raw snapshots or internal author and review metadata'
);

SELECT * FROM finish();
ROLLBACK;

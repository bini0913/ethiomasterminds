BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

SELECT plan(9);

-- The two units cover Unit 1 and Unit 2 through printed page 30.
SELECT is(
  (SELECT count(*)::integer FROM public.learn_units
   WHERE id IN (
     '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
     '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
   )),
  2,
  'both Grade 9 Biology bridge units exist'
);

SELECT is(
  (SELECT count(*)::integer
   FROM public.learn_lessons l
   JOIN public.learn_topics t ON t.id = l.topic_id
   WHERE t.unit_id IN (
     '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
     '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
   )),
  16,
  'the two units contain all sixteen planned lessons'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND (
      l.status <> 'draft'
      OR l.version < 1
      OR cardinality(l.learning_objectives) = 0
      OR coalesce(l.estimated_minutes, 0) <= 0
      OR coalesce(l.source_reference, '') = ''
    )
  ),
  'all seeded lessons remain drafts with objectives, timing and source references'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND (
      jsonb_typeof(l.content->'blocks') <> 'array'
      OR jsonb_array_length(l.content->'blocks') <> 5
      OR (SELECT count(*) FROM jsonb_array_elements(l.content->'blocks') b WHERE b->>'type'='question') <> 1
    )
  ),
  'each lesson has the expected five-block lesson structure and one question'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1
    FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(l.content->'blocks') b
      WHERE b->>'type' = 'question'
        AND jsonb_typeof(b->'options') = 'array'
        AND jsonb_array_length(b->'options') = 4
        AND b->>'answerKey' IN ('A','B','C','D')
        AND coalesce(b->>'hint','') <> ''
        AND coalesce(b->>'explanation','') <> ''
    )
  ),
  'every lesson question has four options, an answer, a hint and an explanation'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND (
      coalesce(l.content->>'sourceEdition','') = ''
      OR coalesce(l.content->>'coverage','') = ''
      OR coalesce(t.source_reference,'') = ''
    )
  ),
  'all lessons and topics identify the source edition and printed-page coverage'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND l.title IN ('The scientific method','Biologist’s laboratory tools',
                     'The light microscope: parts and functions',
                     'Characteristics of living things','Taxonomy and principles of classification',
                     'Ethiopian biodiversity examples','The five-kingdom overview',
                     'Kingdom Monera: introduction')
    AND (
      l.version <> 2
      OR length(l.content #>> '{blocks,1,text}') < 250
      OR (l.title = 'Taxonomy and principles of classification'
          AND position('fertile offspring' IN lower(l.content #>> '{blocks,1,text}')) = 0)
      OR (l.title = 'Ethiopian biodiversity examples'
          AND position('eragrostis tef' IN lower(l.content #>> '{blocks,1,text}')) = 0)
      OR (l.title = 'Kingdom Monera: introduction'
          AND position('archaea' IN lower(l.content #>> '{blocks,1,text}')) = 0)
    )
  ),
  'the eight source-gap lessons receive the reviewed draft enrichment'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_lessons l
    JOIN public.learn_topics t ON t.id = l.topic_id
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND (
      EXISTS (SELECT 1 FROM public.learn_content_publications p
              WHERE p.entity_type='lesson' AND p.entity_id=l.id)
      OR EXISTS (SELECT 1 FROM public.learn_content_reviews r
                 WHERE r.entity_type='lesson' AND r.entity_id=l.id)
    )
  ),
  'seeded course content is not auto-approved or auto-published'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM public.learn_topics t
    WHERE t.unit_id IN (
      '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
      '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
    )
    AND t.status <> 'draft'
  ),
  'all Biology topics remain drafts pending the real governance workflow'
);

SELECT * FROM finish();
ROLLBACK;

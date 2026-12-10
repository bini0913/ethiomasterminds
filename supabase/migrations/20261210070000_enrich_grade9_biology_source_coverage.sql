-- Complete missing source-aligned concepts in the Grade 9 Biology bridge lessons.
-- Only update the seeded, still-draft v1 lessons. Never alter reviewed or published content.
BEGIN;

WITH additions(topic_title, extra_text) AS (
  VALUES
    ('The scientific method',
     'A useful investigation should be repeatable: describe the method clearly so another investigator can try it. Record observations and measurements, organize results (for example in a table or bar graph), and decide whether the evidence supports the hypothesis. A result that does not support a hypothesis is still useful evidence.'),
    ('Biologist’s laboratory tools',
     'A hand lens uses a convex lens to enlarge an object, while a microscope is needed to see much smaller details. A glass slide supports the specimen and a thin cover slip helps cover and protect it. Magnification tells how much larger an image appears; resolution is the ability to distinguish two nearby points.'),
    ('The light microscope: parts and functions',
     'A simple light microscope uses one lens; a compound light microscope uses two or more lenses. An electron microscope uses electrons and electromagnetic lenses rather than visible light and glass lenses, allowing much smaller structures to be examined. Slides and cover slips hold and protect specimens during viewing.'),
    ('Characteristics of living things',
     'Living organisms also contain hereditary information that can be passed to offspring. They obtain and use energy, grow and develop, respond to changes in their surroundings, and maintain internal conditions. Reproduction maintains a species across generations, while populations can change through adaptation over many generations.'),
    ('Taxonomy and principles of classification',
     'In the biological species concept, a species is commonly described as a group of organisms that can interbreed naturally and produce fertile offspring; scientists also use other species concepts where this definition does not fit. A dichotomous key identifies an unfamiliar organism through a sequence of paired, contrasting choices.'),
    ('Ethiopian biodiversity examples',
     'Examples in the Grade 9 text include the Ethiopian wolf (Canis simensis), gelada (Theropithecus gelada), Walia ibex (Capra walie), enset (Ensete ventricosum), tef (Eragrostis tef) and noug (Guizotia abyssinica). Scientific names help identify organisms consistently across languages. Dichotomous keys use paired choices to help identify an unfamiliar organism.'),
    ('The five-kingdom overview',
     'The traditional model compares kingdoms using cell type (prokaryotic or eukaryotic), cell number, cell organization and nutrition. Monera is prokaryotic; the other four kingdoms contain eukaryotes. Protista is diverse, fungi absorb nutrients, plants generally make food by photosynthesis, and animals obtain food by ingestion.'),
    ('Kingdom Monera: introduction',
     'The traditional kingdom Monera includes bacteria and archaea. Their cells are prokaryotic: they do not have a membrane-bound nucleus or other membrane-bound organelles. Many have cell walls. Their forms and roles are diverse; some are useful in food production, decomposition and nutrient cycling, while some bacteria cause disease.')
),
targets AS (
  SELECT l.id, l.version, l.content, a.extra_text
  FROM public.learn_lessons l
  JOIN public.learn_topics t ON t.id = l.topic_id
  JOIN public.learn_units u ON u.id = t.unit_id
  JOIN additions a ON a.topic_title = t.title
  WHERE u.id IN (
    '9f2e4c10-7b63-4c9a-9a11-000000000931'::uuid,
    '9f2e4c10-7b63-4c9a-9a11-000000000932'::uuid
  )
    AND l.status = 'draft'
    AND l.version = 1
    AND jsonb_typeof(l.content->'blocks') = 'array'
    AND l.content #>> '{blocks,1,type}' = 'paragraph'
    AND NOT EXISTS (
      SELECT 1 FROM public.learn_content_publications p
      WHERE p.entity_type = 'lesson' AND p.entity_id = l.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.learn_content_reviews r
      WHERE r.entity_type = 'lesson' AND r.entity_id = l.id
        AND r.reviewed_version = l.version
    )
)
UPDATE public.learn_lessons l
SET content = jsonb_set(
      targets.content,
      '{blocks,1,text}',
      to_jsonb((targets.content #>> '{blocks,1,text}') || E'\n\n' || targets.extra_text),
      false
    ),
    version = targets.version + 1
FROM targets
WHERE l.id = targets.id;

COMMIT;

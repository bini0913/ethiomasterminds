-- The Grade 9 SWG bridge sample teaches introductory organic/inorganic compounds.
-- It is a Chemistry learning unit, not a separate General Science subject in the
-- Grade 9-12 student subject list. Keep the immutable publication snapshot intact;
-- correct only the student-facing published-unit subject projection for this sample.
BEGIN;

CREATE OR REPLACE VIEW public.learn_published_units AS
 SELECT (latest.snapshot ->> 'id'::text)::uuid AS id,
    (latest.snapshot ->> 'curriculum_id'::text)::uuid AS curriculum_id,
    (latest.snapshot ->> 'grade_level'::text)::integer AS grade_level,
    CASE
      WHEN latest.snapshot ->> 'unit_code'::text = 'G9-SAMPLE-CHEM-01'::text
        THEN 'Chemistry'::text
      ELSE latest.snapshot ->> 'subject'::text
    END AS subject,
    latest.snapshot ->> 'unit_code'::text AS unit_code,
    latest.snapshot ->> 'title'::text AS title,
    COALESCE(latest.snapshot ->> 'description'::text, ''::text) AS description,
    (latest.snapshot ->> 'sequence_number'::text)::integer AS sequence_number,
    ARRAY(
      SELECT items.item
      FROM jsonb_array_elements_text(COALESCE(latest.snapshot -> 'learning_objectives'::text, '[]'::jsonb)) items(item)
    ) AS learning_objectives,
    latest.snapshot ->> 'source_title'::text AS source_title,
    latest.snapshot ->> 'source_reference'::text AS source_reference,
    latest.snapshot ->> 'source_url'::text AS source_url,
    latest.snapshot ->> 'source_verification'::text AS source_verification,
    latest.version,
    latest.published_at
   FROM (
     SELECT DISTINCT ON (learn_content_publications.entity_id)
       learn_content_publications.entity_id,
       learn_content_publications.version,
       learn_content_publications.snapshot,
       learn_content_publications.published_at
     FROM learn_content_publications
     WHERE learn_content_publications.entity_type = 'unit'::text
     ORDER BY learn_content_publications.entity_id, learn_content_publications.version DESC
   ) latest
   JOIN learn_published_curricula curriculum
     ON curriculum.id = ((latest.snapshot ->> 'curriculum_id'::text)::uuid)
  WHERE (latest.snapshot ->> 'status'::text) = 'published'::text;

-- Preserve the owner-privileged projection required by student Learn access.
ALTER VIEW public.learn_published_units SET (security_invoker = false);

COMMIT;

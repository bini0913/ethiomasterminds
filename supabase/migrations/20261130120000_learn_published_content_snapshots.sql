-- Learn v3: preserve the currently published lesson while authors prepare a reviewed revision.
-- Published snapshots are immutable. Draft edits do not remove the last approved student-facing version.
BEGIN;

CREATE TABLE public.learn_content_publications (
  entity_type text NOT NULL CHECK (entity_type IN ('curriculum','unit','topic','lesson')),
  entity_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  snapshot jsonb NOT NULL,
  published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, entity_id, version)
);

CREATE INDEX learn_content_publications_latest_idx
  ON public.learn_content_publications (entity_type, entity_id, version DESC);

ALTER TABLE public.learn_content_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.learn_content_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.learn_content_publications TO authenticated;

CREATE POLICY learn_content_publications_authenticated_read
  ON public.learn_content_publications
  FOR SELECT TO authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.learn_record_publication_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entity_type text;
BEGIN
  v_entity_type := CASE TG_TABLE_NAME
    WHEN 'learn_curricula' THEN 'curriculum'
    WHEN 'learn_units' THEN 'unit'
    WHEN 'learn_topics' THEN 'topic'
    ELSE 'lesson'
  END;

  IF NEW.status IN ('published','archived')
     AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.learn_content_publications (
      entity_type, entity_id, version, snapshot, published_by
    )
    VALUES (
      v_entity_type, NEW.id, NEW.version, to_jsonb(NEW),
      COALESCE(auth.uid(), NEW.updated_by, NEW.created_by)
    )
    ON CONFLICT (entity_type, entity_id, version) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['learn_curricula','learn_units','learn_topics','learn_lessons'] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_record_publication_snapshot AFTER UPDATE OF status ON public.%I FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status IN (''published'',''archived'')) EXECUTE FUNCTION public.learn_record_publication_snapshot()',
      t, t
    );
  END LOOP;
END;
$$;

-- Published content is immutable. Administrators must first move it to a new draft version.
CREATE OR REPLACE FUNCTION public.learn_guard_published_content_edit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'published'
     AND NEW.status = 'published'
     AND (to_jsonb(NEW) - ARRAY['version','updated_at','updated_by'])
         IS DISTINCT FROM
         (to_jsonb(OLD) - ARRAY['version','updated_at','updated_by']) THEN
    RAISE EXCEPTION 'Published content is immutable. Create a draft revision before editing.';
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['learn_curricula','learn_units','learn_topics','learn_lessons'] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_guard_published_edits BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_guard_published_content_edit()',
      t, t
    );
  END LOOP;
END;
$$;

-- Enforce source and lesson-content completeness at the database boundary, not only in the editor.
CREATE OR REPLACE FUNCTION public.learn_validate_content_submission()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('in_review','approved','published') THEN
    IF TG_TABLE_NAME = 'learn_units' THEN
      IF length(trim(NEW.source_title)) = 0 OR length(trim(NEW.source_reference)) = 0 THEN
        RAISE EXCEPTION 'A unit requires a textbook title and page or section reference before review';
      END IF;
      IF cardinality(NEW.learning_objectives) = 0 THEN
        RAISE EXCEPTION 'A unit requires at least one learning objective before review';
      END IF;
    ELSIF TG_TABLE_NAME = 'learn_topics' THEN
      IF length(trim(NEW.source_reference)) = 0 THEN
        RAISE EXCEPTION 'A topic requires a textbook or source reference before review';
      END IF;
    ELSIF TG_TABLE_NAME = 'learn_lessons' THEN
      IF length(trim(NEW.source_reference)) = 0 THEN
        RAISE EXCEPTION 'A lesson requires a textbook or source reference before review';
      END IF;
      IF cardinality(NEW.learning_objectives) = 0 THEN
        RAISE EXCEPTION 'A lesson requires at least one learning objective before review';
      END IF;
      IF COALESCE(NEW.content->>'schemaVersion', '') <> '1'
         OR COALESCE(NEW.content->>'format', '') <> 'markdown'
         OR length(trim(COALESCE(NEW.content->>'body', ''))) = 0 THEN
        RAISE EXCEPTION 'A lesson requires non-empty schema version 1 Markdown content before review';
      END IF;
      IF NEW.estimated_minutes IS NULL THEN
        RAISE EXCEPTION 'A lesson requires an estimated duration before review';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['learn_curricula','learn_units','learn_topics','learn_lessons'] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_validate_submission BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_validate_content_submission()',
      t, t
    );
  END LOOP;
END;
$$;

-- Student-facing views read immutable publication snapshots, not in-progress drafts.
CREATE OR REPLACE VIEW public.learn_published_curricula
WITH (security_invoker = true)
AS
SELECT
  (latest.snapshot->>'id')::uuid AS id,
  latest.snapshot->>'code' AS code,
  latest.snapshot->>'name' AS name,
  latest.snapshot->>'region' AS region,
  latest.snapshot->>'academic_year_label' AS academic_year_label,
  ARRAY(
    SELECT item::integer
    FROM jsonb_array_elements_text(COALESCE(latest.snapshot->'grade_levels', '[]'::jsonb)) AS items(item)
  ) AS grade_levels,
  latest.version,
  latest.published_at
FROM (
  SELECT DISTINCT ON (entity_id) entity_id, version, snapshot, published_at
  FROM public.learn_content_publications
  WHERE entity_type = 'curriculum'
  ORDER BY entity_id, version DESC
) AS latest
WHERE latest.snapshot->>'status' = 'published';

CREATE OR REPLACE VIEW public.learn_published_units
WITH (security_invoker = true)
AS
SELECT
  (latest.snapshot->>'id')::uuid AS id,
  (latest.snapshot->>'curriculum_id')::uuid AS curriculum_id,
  (latest.snapshot->>'grade_level')::integer AS grade_level,
  latest.snapshot->>'subject' AS subject,
  latest.snapshot->>'unit_code' AS unit_code,
  latest.snapshot->>'title' AS title,
  COALESCE(latest.snapshot->>'description', '') AS description,
  (latest.snapshot->>'sequence_number')::integer AS sequence_number,
  ARRAY(SELECT item FROM jsonb_array_elements_text(COALESCE(latest.snapshot->'learning_objectives', '[]'::jsonb)) AS items(item)) AS learning_objectives,
  latest.snapshot->>'source_title' AS source_title,
  latest.snapshot->>'source_reference' AS source_reference,
  latest.snapshot->>'source_url' AS source_url,
  latest.snapshot->>'source_verification' AS source_verification,
  latest.version,
  latest.published_at
FROM (
  SELECT DISTINCT ON (entity_id) entity_id, version, snapshot, published_at
  FROM public.learn_content_publications
  WHERE entity_type = 'unit'
  ORDER BY entity_id, version DESC
) AS latest
JOIN public.learn_published_curricula AS curriculum
  ON curriculum.id = (latest.snapshot->>'curriculum_id')::uuid
WHERE latest.snapshot->>'status' = 'published';

CREATE OR REPLACE VIEW public.learn_published_topics
WITH (security_invoker = true)
AS
SELECT
  (latest.snapshot->>'id')::uuid AS id,
  (latest.snapshot->>'unit_id')::uuid AS unit_id,
  latest.snapshot->>'title' AS title,
  COALESCE(latest.snapshot->>'description', '') AS description,
  (latest.snapshot->>'sequence_number')::integer AS sequence_number,
  COALESCE(latest.snapshot->>'source_reference', '') AS source_reference,
  latest.version,
  latest.published_at
FROM (
  SELECT DISTINCT ON (entity_id) entity_id, version, snapshot, published_at
  FROM public.learn_content_publications
  WHERE entity_type = 'topic'
  ORDER BY entity_id, version DESC
) AS latest
JOIN public.learn_published_units AS unit
  ON unit.id = (latest.snapshot->>'unit_id')::uuid
WHERE latest.snapshot->>'status' = 'published';

CREATE OR REPLACE VIEW public.learn_published_lessons
WITH (security_invoker = true)
AS
SELECT
  (latest.snapshot->>'id')::uuid AS id,
  (latest.snapshot->>'topic_id')::uuid AS topic_id,
  latest.snapshot->>'title' AS title,
  (latest.snapshot->>'sequence_number')::integer AS sequence_number,
  ARRAY(SELECT item FROM jsonb_array_elements_text(COALESCE(latest.snapshot->'learning_objectives', '[]'::jsonb)) AS items(item)) AS learning_objectives,
  NULLIF(latest.snapshot->>'estimated_minutes', '')::integer AS estimated_minutes,
  COALESCE(latest.snapshot->'content', '{}'::jsonb) AS content,
  COALESCE(latest.snapshot->>'source_reference', '') AS source_reference,
  latest.version,
  latest.published_at
FROM (
  SELECT DISTINCT ON (entity_id) entity_id, version, snapshot, published_at
  FROM public.learn_content_publications
  WHERE entity_type = 'lesson'
  ORDER BY entity_id, version DESC
) AS latest
JOIN public.learn_published_topics AS topic
  ON topic.id = (latest.snapshot->>'topic_id')::uuid
WHERE latest.snapshot->>'status' = 'published';

GRANT SELECT ON public.learn_published_curricula, public.learn_published_units,
  public.learn_published_topics, public.learn_published_lessons TO authenticated;

-- Authors can read feedback attached to their own content while it is in review.
CREATE POLICY learn_reviews_content_author_read
  ON public.learn_content_reviews
  FOR SELECT TO authenticated
  USING (
    (entity_type = 'curriculum' AND EXISTS (
      SELECT 1 FROM public.learn_curricula c
      WHERE c.id = entity_id AND c.created_by = (select auth.uid())
    ))
    OR (entity_type = 'unit' AND EXISTS (
      SELECT 1 FROM public.learn_units u
      WHERE u.id = entity_id AND u.created_by = (select auth.uid())
    ))
    OR (entity_type = 'topic' AND EXISTS (
      SELECT 1 FROM public.learn_topics t
      WHERE t.id = entity_id AND t.created_by = (select auth.uid())
    ))
    OR (entity_type = 'lesson' AND EXISTS (
      SELECT 1 FROM public.learn_lessons l
      WHERE l.id = entity_id AND l.created_by = (select auth.uid())
    ))
  );

REVOKE ALL ON FUNCTION public.learn_record_publication_snapshot() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_guard_published_content_edit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_validate_content_submission() FROM PUBLIC, anon, authenticated;

COMMIT;

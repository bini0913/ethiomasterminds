-- Avoid referencing table-specific trigger record fields in a compound boolean.
-- PL/pgSQL may evaluate NEW.source_verification even when TG_TABLE_NAME is not
-- learn_units, which raises "record NEW has no field" for curricula/topics/lessons.
CREATE OR REPLACE FUNCTION public.learn_validate_content_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entity_type text;
  v_required_version integer;
BEGIN
  v_entity_type := CASE TG_TABLE_NAME
    WHEN 'learn_curricula' THEN 'curriculum'
    WHEN 'learn_units' THEN 'unit'
    WHEN 'learn_topics' THEN 'topic'
    ELSE 'lesson'
  END;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'New curriculum content must begin as draft';
    END IF;
    RETURN NEW;
  END IF;

  -- Access source_verification only for the table that owns that column.
  IF TG_TABLE_NAME = 'learn_units' THEN
    IF NEW.source_verification IS DISTINCT FROM OLD.source_verification
       AND NEW.source_verification = 'verified'
       AND NOT (
         public.has_role(auth.uid(), 'admin'::public.app_role)
         OR public.has_role(auth.uid(), 'extreme_admin'::public.app_role)
         OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
       ) THEN
      RAISE EXCEPTION 'Only an administrator can verify a curriculum source';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'approved' THEN
    v_required_version := OLD.version;
    IF NOT EXISTS (
      SELECT 1 FROM public.learn_content_reviews r
      WHERE r.entity_type = v_entity_type
        AND r.entity_id = OLD.id
        AND r.reviewed_version = v_required_version
        AND r.decision = 'approved'
    ) THEN
      RAISE EXCEPTION 'A teacher approval for the current version is required';
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'published' THEN
    IF OLD.status <> 'approved' THEN
      RAISE EXCEPTION 'Content must be approved before publishing';
    END IF;
    v_required_version := OLD.version - 1;
    IF NOT EXISTS (
      SELECT 1 FROM public.learn_content_reviews r
      WHERE r.entity_type = v_entity_type
        AND r.entity_id = OLD.id
        AND r.reviewed_version = v_required_version
        AND r.decision = 'approved'
    ) THEN
      RAISE EXCEPTION 'The approved version must have a matching teacher review';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.learn_validate_content_transition() FROM PUBLIC, anon, authenticated;

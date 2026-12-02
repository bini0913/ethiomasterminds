-- Learn Content Studio: return revision requests and rejections to an editable draft state.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_apply_content_review_outcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.decision NOT IN ('needs_revision', 'rejected') THEN
    RETURN NEW;
  END IF;

  IF NEW.entity_type = 'curriculum' THEN
    UPDATE public.learn_curricula
    SET status = 'draft'
    WHERE id = NEW.entity_id
      AND status = 'in_review'
      AND version = NEW.reviewed_version;
  ELSIF NEW.entity_type = 'unit' THEN
    UPDATE public.learn_units
    SET status = 'draft'
    WHERE id = NEW.entity_id
      AND status = 'in_review'
      AND version = NEW.reviewed_version;
  ELSIF NEW.entity_type = 'topic' THEN
    UPDATE public.learn_topics
    SET status = 'draft'
    WHERE id = NEW.entity_id
      AND status = 'in_review'
      AND version = NEW.reviewed_version;
  ELSIF NEW.entity_type = 'lesson' THEN
    UPDATE public.learn_lessons
    SET status = 'draft'
    WHERE id = NEW.entity_id
      AND status = 'in_review'
      AND version = NEW.reviewed_version;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER learn_content_reviews_apply_outcome
  AFTER INSERT ON public.learn_content_reviews
  FOR EACH ROW EXECUTE FUNCTION public.learn_apply_content_review_outcome();

REVOKE ALL ON FUNCTION public.learn_apply_content_review_outcome() FROM PUBLIC, anon, authenticated;

COMMIT;

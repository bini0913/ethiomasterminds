-- Learn lesson workflow: teacher authors and submits; administrators approve/reject and publish.
-- Non-lesson curriculum governance keeps its existing independent teacher-review workflow.
BEGIN;

-- Teachers should only see their own lesson submissions, not act as lesson reviewers.
DROP POLICY IF EXISTS learn_lessons_reviewer_read ON public.learn_lessons;

-- Once a teacher submits a lesson, it is locked until an administrator returns it for changes.
DROP POLICY IF EXISTS learn_lessons_author_update ON public.learn_lessons;
CREATE POLICY learn_lessons_author_update ON public.learn_lessons
  FOR UPDATE TO authenticated
  USING (
    created_by = (select auth.uid())
    AND status = 'draft'
    AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  )
  WITH CHECK (
    created_by = (select auth.uid())
    AND status IN ('draft', 'in_review')
    AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );

-- Admins may record a decision for a lesson submission. Other content types retain teacher review.
CREATE POLICY learn_reviews_admin_submit_lesson ON public.learn_content_reviews
  FOR INSERT TO authenticated
  WITH CHECK (
    entity_type = 'lesson'
    AND reviewer_id = (select auth.uid())
    AND (
      public.has_role((select auth.uid()), 'admin'::public.app_role)
      OR public.has_role((select auth.uid()), 'super_admin'::public.app_role)
      OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role)
    )
  );

-- Authors can read the feedback attached to their own submissions, but not other teachers' feedback.
CREATE POLICY learn_reviews_author_read ON public.learn_content_reviews
  FOR SELECT TO authenticated
  USING (
    CASE entity_type
      WHEN 'curriculum' THEN EXISTS (
        SELECT 1 FROM public.learn_curricula c
        WHERE c.id = entity_id AND c.created_by = (select auth.uid())
      )
      WHEN 'unit' THEN EXISTS (
        SELECT 1 FROM public.learn_units u
        WHERE u.id = entity_id AND u.created_by = (select auth.uid())
      )
      WHEN 'topic' THEN EXISTS (
        SELECT 1 FROM public.learn_topics t
        WHERE t.id = entity_id AND t.created_by = (select auth.uid())
      )
      WHEN 'lesson' THEN EXISTS (
        SELECT 1 FROM public.learn_lessons l
        WHERE l.id = entity_id AND l.created_by = (select auth.uid())
      )
      ELSE false
    END
  );

-- Lesson decisions require an administrator; other content keeps the independent teacher reviewer.
-- Apply lesson approval/rejection in the same transaction as the Admin's decision.
-- This prevents a recorded approval from being left in the queue if a second client write fails.
CREATE OR REPLACE FUNCTION public.learn_apply_content_review_outcome()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.entity_type = 'lesson' AND NEW.decision = 'approved' THEN
    UPDATE public.learn_lessons
    SET status = 'approved'
    WHERE id = NEW.entity_id
      AND status = 'in_review'
      AND version = NEW.reviewed_version;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Lesson changed before Admin approval could be applied; refresh and review the latest version';
    END IF;
  ELSIF NEW.decision IN ('needs_revision', 'rejected') THEN
    IF NEW.entity_type = 'curriculum' THEN
      UPDATE public.learn_curricula
      SET status = 'draft'
      WHERE id = NEW.entity_id AND status = 'in_review' AND version = NEW.reviewed_version;
    ELSIF NEW.entity_type = 'unit' THEN
      UPDATE public.learn_units
      SET status = 'draft'
      WHERE id = NEW.entity_id AND status = 'in_review' AND version = NEW.reviewed_version;
    ELSIF NEW.entity_type = 'topic' THEN
      UPDATE public.learn_topics
      SET status = 'draft'
      WHERE id = NEW.entity_id AND status = 'in_review' AND version = NEW.reviewed_version;
    ELSIF NEW.entity_type = 'lesson' THEN
      UPDATE public.learn_lessons
      SET status = 'draft'
      WHERE id = NEW.entity_id AND status = 'in_review' AND version = NEW.reviewed_version;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Lesson changed before Admin rejection could be applied; refresh and review the latest version';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.learn_apply_content_review_outcome() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.learn_validate_review_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_creator uuid;
  v_status text;
  v_version integer;
  v_is_admin boolean;
BEGIN
  IF NEW.reviewer_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'The reviewer must be the signed-in user';
  END IF;

  v_is_admin := (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR public.has_role(auth.uid(), 'extreme_admin'::public.app_role)
  );

  IF NEW.entity_type = 'lesson' THEN
    IF NOT v_is_admin THEN
      RAISE EXCEPTION 'Only an administrator can approve or reject lessons';
    END IF;
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_lessons WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'curriculum' THEN
    IF NOT public.has_role(auth.uid(), 'teacher'::public.app_role) THEN
      RAISE EXCEPTION 'An authenticated teacher reviewer is required';
    END IF;
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_curricula WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'unit' THEN
    IF NOT public.has_role(auth.uid(), 'teacher'::public.app_role) THEN
      RAISE EXCEPTION 'An authenticated teacher reviewer is required';
    END IF;
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_units WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'topic' THEN
    IF NOT public.has_role(auth.uid(), 'teacher'::public.app_role) THEN
      RAISE EXCEPTION 'An authenticated teacher reviewer is required';
    END IF;
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_topics WHERE id = NEW.entity_id;
  ELSE
    RAISE EXCEPTION 'Unsupported content type';
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Content item not found'; END IF;
  IF v_status <> 'in_review' THEN RAISE EXCEPTION 'Only content submitted for review can be reviewed'; END IF;
  IF NEW.entity_type = 'lesson' AND v_creator IS NULL THEN
    RAISE EXCEPTION 'A teacher author must be assigned before lesson review';
  END IF;
  IF v_creator = NEW.reviewer_id THEN RAISE EXCEPTION 'Authors cannot review their own content'; END IF;
  IF v_version <> NEW.reviewed_version THEN RAISE EXCEPTION 'Review must reference the current content version'; END IF;
  RETURN NEW;
END;
$$;

-- Keep this internal trigger function non-callable by API roles.
REVOKE ALL ON FUNCTION public.learn_validate_review_submission() FROM PUBLIC, anon, authenticated;

-- Approval of a lesson must be performed by an administrator against the exact submitted version.
-- Curriculum, unit and topic approval continues to require an independent teacher decision.
CREATE OR REPLACE FUNCTION public.learn_validate_content_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_entity_type text;
  v_required_version integer;
  v_is_admin boolean;
BEGIN
  v_entity_type := CASE TG_TABLE_NAME
    WHEN 'learn_curricula' THEN 'curriculum'
    WHEN 'learn_units' THEN 'unit'
    WHEN 'learn_topics' THEN 'topic'
    ELSE 'lesson'
  END;

  v_is_admin := (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR public.has_role(auth.uid(), 'extreme_admin'::public.app_role)
  );

  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'New curriculum content must begin as draft';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'learn_units' THEN
    IF NEW.source_verification IS DISTINCT FROM OLD.source_verification
       AND NEW.source_verification = 'verified'
       AND NOT v_is_admin THEN
      RAISE EXCEPTION 'Only an administrator can verify a curriculum source';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'approved' THEN
    v_required_version := OLD.version;
    IF v_entity_type = 'lesson' THEN
      IF NOT v_is_admin THEN
        RAISE EXCEPTION 'Only an administrator can approve a lesson';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM public.learn_content_reviews r
        WHERE r.entity_type = v_entity_type
          AND r.entity_id = OLD.id
          AND r.reviewed_version = v_required_version
          AND r.decision = 'approved'
          AND (
            public.has_role(r.reviewer_id, 'admin'::public.app_role)
            OR public.has_role(r.reviewer_id, 'super_admin'::public.app_role)
            OR public.has_role(r.reviewer_id, 'extreme_admin'::public.app_role)
          )
      ) THEN
        RAISE EXCEPTION 'An administrator approval for the current lesson version is required';
      END IF;
    ELSE
      IF NOT EXISTS (
        SELECT 1 FROM public.learn_content_reviews r
        WHERE r.entity_type = v_entity_type
          AND r.entity_id = OLD.id
          AND r.reviewed_version = v_required_version
          AND r.decision = 'approved'
          AND public.has_role(r.reviewer_id, 'teacher'::public.app_role)
      ) THEN
        RAISE EXCEPTION 'A teacher approval for the current version is required';
      END IF;
    END IF;
  ELSIF NEW.status IS DISTINCT FROM OLD.status AND NEW.status = 'published' THEN
    IF OLD.status <> 'approved' THEN
      RAISE EXCEPTION 'Content must be approved before publishing';
    END IF;
    IF v_entity_type = 'lesson' AND NOT v_is_admin THEN
      RAISE EXCEPTION 'Only an administrator can publish a lesson';
    END IF;
    v_required_version := OLD.version - 1;
    IF NOT EXISTS (
      SELECT 1 FROM public.learn_content_reviews r
      WHERE r.entity_type = v_entity_type
        AND r.entity_id = OLD.id
        AND r.reviewed_version = v_required_version
        AND r.decision = 'approved'
        AND (
          (v_entity_type = 'lesson' AND (
            public.has_role(r.reviewer_id, 'admin'::public.app_role)
            OR public.has_role(r.reviewer_id, 'super_admin'::public.app_role)
            OR public.has_role(r.reviewer_id, 'extreme_admin'::public.app_role)
          ))
          OR (v_entity_type <> 'lesson' AND public.has_role(r.reviewer_id, 'teacher'::public.app_role))
        )
    ) THEN
      RAISE EXCEPTION 'The approved version must have a matching authorized review';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.learn_validate_content_transition() FROM PUBLIC, anon, authenticated;

COMMIT;

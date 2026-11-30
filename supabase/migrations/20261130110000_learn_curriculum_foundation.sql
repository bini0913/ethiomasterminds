-- Learn v2: shared curriculum structure, review workflow, and immutable content revisions.
-- This migration is intentionally additive. It does not seed curriculum content or touch existing learning data.
BEGIN;

CREATE TABLE public.learn_curricula (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 160),
  region text,
  academic_year_label text,
  grade_levels integer[] NOT NULL DEFAULT ARRAY[9,10,11,12],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','published','archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(grade_levels) > 0),
  CHECK (grade_levels <@ ARRAY[9,10,11,12])
);

CREATE TABLE public.learn_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  curriculum_id uuid NOT NULL REFERENCES public.learn_curricula(id) ON DELETE CASCADE,
  grade_level integer NOT NULL CHECK (grade_level BETWEEN 9 AND 12),
  subject text NOT NULL CHECK (length(trim(subject)) BETWEEN 1 AND 100),
  unit_code text NOT NULL CHECK (length(trim(unit_code)) BETWEEN 1 AND 40),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 200),
  description text NOT NULL DEFAULT '',
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  learning_objectives text[] NOT NULL DEFAULT '{}',
  source_title text NOT NULL DEFAULT '',
  source_reference text NOT NULL DEFAULT '',
  source_url text,
  source_verification text NOT NULL DEFAULT 'pending' CHECK (source_verification IN ('pending','verified','rejected')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','published','archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_note text,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, grade_level, subject, unit_code),
  UNIQUE (curriculum_id, grade_level, subject, sequence_number),
  CHECK (status <> 'published' OR (source_verification = 'verified' AND length(trim(source_title)) > 0))
);

CREATE TABLE public.learn_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.learn_units(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 200),
  description text NOT NULL DEFAULT '',
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  source_reference text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','published','archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_note text,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, sequence_number)
);

CREATE TABLE public.learn_lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES public.learn_topics(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 200),
  sequence_number integer NOT NULL CHECK (sequence_number > 0),
  learning_objectives text[] NOT NULL DEFAULT '{}',
  estimated_minutes integer CHECK (estimated_minutes IS NULL OR estimated_minutes BETWEEN 1 AND 240),
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_reference text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_review','approved','published','archived')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewer_note text,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (topic_id, sequence_number)
);

CREATE TABLE public.learn_content_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('curriculum','unit','topic','lesson')),
  entity_id uuid NOT NULL,
  reviewed_version integer NOT NULL CHECK (reviewed_version > 0),
  decision text NOT NULL CHECK (decision IN ('approved','needs_revision','rejected')),
  review_note text NOT NULL DEFAULT '',
  reviewer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.learn_content_revisions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  entity_type text NOT NULL CHECK (entity_type IN ('curriculum','unit','topic','lesson')),
  entity_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  snapshot jsonb NOT NULL,
  change_summary text NOT NULL,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entity_type, entity_id, version)
);

CREATE INDEX learn_units_curriculum_grade_subject_idx ON public.learn_units (curriculum_id, grade_level, subject, sequence_number) WHERE status = 'published';
CREATE INDEX learn_topics_unit_sequence_idx ON public.learn_topics (unit_id, sequence_number) WHERE status = 'published';
CREATE INDEX learn_lessons_topic_sequence_idx ON public.learn_lessons (topic_id, sequence_number) WHERE status = 'published';
CREATE INDEX learn_content_reviews_entity_idx ON public.learn_content_reviews (entity_type, entity_id, created_at DESC);
CREATE INDEX learn_content_revisions_entity_idx ON public.learn_content_revisions (entity_type, entity_id, version DESC);

CREATE OR REPLACE FUNCTION public.learn_set_content_version()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.version := 1;
    NEW.created_by := COALESCE(NEW.created_by, auth.uid());
  ELSE
    NEW.version := OLD.version + 1;
    NEW.created_by := OLD.created_by;
  END IF;
  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.learn_record_content_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entity_type text;
  v_entity_id uuid;
  v_version integer;
  v_actor uuid;
BEGIN
  v_entity_type := CASE TG_TABLE_NAME
    WHEN 'learn_curricula' THEN 'curriculum'
    WHEN 'learn_units' THEN 'unit'
    WHEN 'learn_topics' THEN 'topic'
    ELSE 'lesson'
  END;
  v_entity_id := (to_jsonb(NEW)->>'id')::uuid;
  v_version := (to_jsonb(NEW)->>'version')::integer;
  v_actor := COALESCE(auth.uid(), (to_jsonb(NEW)->>'updated_by')::uuid, (to_jsonb(NEW)->>'created_by')::uuid);
  INSERT INTO public.learn_content_revisions(entity_type, entity_id, version, snapshot, change_summary, changed_by)
  VALUES (v_entity_type, v_entity_id, v_version, to_jsonb(NEW),
    CASE WHEN TG_OP = 'INSERT' THEN 'Initial version' ELSE 'Content updated' END, v_actor);
  RETURN NEW;
END;
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['learn_curricula','learn_units','learn_topics','learn_lessons'] LOOP
    EXECUTE format('CREATE TRIGGER %I_set_version BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_set_content_version()', t, t);
    EXECUTE format('CREATE TRIGGER %I_record_revision AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_record_content_revision()', t, t);
  END LOOP;
END;
$$;

ALTER TABLE public.learn_curricula ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_content_revisions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learn_curricula, public.learn_units, public.learn_topics, public.learn_lessons, public.learn_content_reviews, public.learn_content_revisions TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.learn_content_revisions_id_seq TO authenticated;

CREATE POLICY learn_curricula_published_read ON public.learn_curricula
  FOR SELECT TO authenticated USING (status = 'published');
CREATE POLICY learn_curricula_reviewer_read ON public.learn_curricula FOR SELECT TO authenticated USING (status = 'in_review' AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_curricula_admin_manage ON public.learn_curricula
  FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role));

CREATE POLICY learn_units_published_read ON public.learn_units
  FOR SELECT TO authenticated USING (
    status = 'published' AND EXISTS (
      SELECT 1 FROM public.learn_curricula c WHERE c.id = curriculum_id AND c.status = 'published'
    )
  );
CREATE POLICY learn_units_reviewer_read ON public.learn_units FOR SELECT TO authenticated USING (status = 'in_review' AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_units_author_read ON public.learn_units FOR SELECT TO authenticated USING (created_by = (select auth.uid()) AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_units_author_insert ON public.learn_units
  FOR INSERT TO authenticated WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_units_author_update ON public.learn_units
  FOR UPDATE TO authenticated USING (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  ) WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_units_admin_manage ON public.learn_units
  FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role));

CREATE POLICY learn_topics_published_read ON public.learn_topics
  FOR SELECT TO authenticated USING (
    status = 'published' AND EXISTS (
      SELECT 1 FROM public.learn_units u JOIN public.learn_curricula c ON c.id = u.curriculum_id
      WHERE u.id = unit_id AND u.status = 'published' AND c.status = 'published'
    )
  );
CREATE POLICY learn_topics_reviewer_read ON public.learn_topics FOR SELECT TO authenticated USING (status = 'in_review' AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_topics_author_read ON public.learn_topics FOR SELECT TO authenticated USING (created_by = (select auth.uid()) AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_topics_author_insert ON public.learn_topics
  FOR INSERT TO authenticated WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_topics_author_update ON public.learn_topics
  FOR UPDATE TO authenticated USING (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  ) WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_topics_admin_manage ON public.learn_topics
  FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role));

CREATE POLICY learn_lessons_published_read ON public.learn_lessons
  FOR SELECT TO authenticated USING (
    status = 'published' AND EXISTS (
      SELECT 1 FROM public.learn_topics t
      JOIN public.learn_units u ON u.id = t.unit_id
      JOIN public.learn_curricula c ON c.id = u.curriculum_id
      WHERE t.id = topic_id AND t.status = 'published' AND u.status = 'published' AND c.status = 'published'
    )
  );
CREATE POLICY learn_lessons_reviewer_read ON public.learn_lessons FOR SELECT TO authenticated USING (status = 'in_review' AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_lessons_author_read ON public.learn_lessons FOR SELECT TO authenticated USING (created_by = (select auth.uid()) AND public.has_role((select auth.uid()), 'teacher'::public.app_role));
CREATE POLICY learn_lessons_author_insert ON public.learn_lessons
  FOR INSERT TO authenticated WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_lessons_author_update ON public.learn_lessons
  FOR UPDATE TO authenticated USING (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  ) WITH CHECK (
    created_by = (select auth.uid()) AND status IN ('draft','in_review') AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_lessons_admin_manage ON public.learn_lessons
  FOR ALL TO authenticated
  USING (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role))
  WITH CHECK (public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role));

CREATE POLICY learn_reviews_teacher_submit ON public.learn_content_reviews
  FOR INSERT TO authenticated WITH CHECK (
    reviewer_id = (select auth.uid()) AND public.has_role((select auth.uid()), 'teacher'::public.app_role)
  );
CREATE POLICY learn_reviews_admin_read ON public.learn_content_reviews
  FOR SELECT TO authenticated USING (
    public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role)
  );
CREATE POLICY learn_revisions_admin_read ON public.learn_content_revisions
  FOR SELECT TO authenticated USING (
    public.has_role((select auth.uid()), 'admin'::public.app_role) OR public.has_role((select auth.uid()), 'extreme_admin'::public.app_role) OR public.has_role((select auth.uid()), 'super_admin'::public.app_role)
  );
CREATE POLICY learn_revisions_author_read ON public.learn_content_revisions
  FOR SELECT TO authenticated USING (changed_by = (select auth.uid()));


-- Review decisions must reference the current in-review version and cannot be self-approved.
CREATE OR REPLACE FUNCTION public.learn_validate_review_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_creator uuid;
  v_status text;
  v_version integer;
BEGIN
  IF NEW.reviewer_id IS DISTINCT FROM auth.uid()
     OR NOT public.has_role(auth.uid(), 'teacher'::public.app_role) THEN
    RAISE EXCEPTION 'An authenticated teacher reviewer is required';
  END IF;

  IF NEW.entity_type = 'curriculum' THEN
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_curricula WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'unit' THEN
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_units WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'topic' THEN
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_topics WHERE id = NEW.entity_id;
  ELSIF NEW.entity_type = 'lesson' THEN
    SELECT created_by, status, version INTO v_creator, v_status, v_version
    FROM public.learn_lessons WHERE id = NEW.entity_id;
  ELSE
    RAISE EXCEPTION 'Unsupported content type';
  END IF;

  IF NOT FOUND THEN RAISE EXCEPTION 'Content item not found'; END IF;
  IF v_status <> 'in_review' THEN RAISE EXCEPTION 'Only content submitted for review can be reviewed'; END IF;
  IF v_creator = NEW.reviewer_id THEN RAISE EXCEPTION 'Authors cannot review their own content'; END IF;
  IF v_version <> NEW.reviewed_version THEN RAISE EXCEPTION 'Review must reference the current content version'; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER learn_content_reviews_validate
  BEFORE INSERT ON public.learn_content_reviews
  FOR EACH ROW EXECUTE FUNCTION public.learn_validate_review_submission();

CREATE POLICY learn_reviews_reviewer_read ON public.learn_content_reviews
  FOR SELECT TO authenticated USING (reviewer_id = (select auth.uid()));

-- Publishing is gated by a teacher approval for the exact version being advanced.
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

  IF TG_TABLE_NAME = 'learn_units'
     AND NEW.source_verification IS DISTINCT FROM OLD.source_verification
     AND NEW.source_verification = 'verified'
     AND NOT (
       public.has_role(auth.uid(), 'admin'::public.app_role)
       OR public.has_role(auth.uid(), 'extreme_admin'::public.app_role)
       OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
     ) THEN
    RAISE EXCEPTION 'Only an administrator can verify a curriculum source';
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

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['learn_curricula','learn_units','learn_topics','learn_lessons'] LOOP
    EXECUTE format('CREATE TRIGGER %I_validate_status BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.learn_validate_content_transition()', t, t);
  END LOOP;
END;
$$;

-- Trigger functions are internal implementation details, not callable public APIs.
REVOKE ALL ON FUNCTION public.learn_set_content_version() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_record_content_revision() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_validate_review_submission() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learn_validate_content_transition() FROM PUBLIC, anon, authenticated;

COMMIT;

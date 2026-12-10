-- Allow only trusted postgres migrations to add draft topics and lessons
-- beneath draft units/topics in an already-published curriculum.
-- This supports additive course seeding without granting interactive users a bypass.
-- Published curriculum and content snapshots are not modified or republished.
BEGIN;

CREATE OR REPLACE FUNCTION public.learn_validate_content_parent_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_parent_status text;
  v_parent_creator uuid;
  v_parent_unit_status text;
  v_parent_unit_creator uuid;
  v_curriculum_status text;
  v_grade_levels integer[];
  -- SECURITY DEFINER changes current_user; session_user remains the connecting role.
  -- Supabase migration connections use the postgres role. This exception is limited
  -- to INSERTs and draft-only parent chains.
  v_is_trusted_draft_seed boolean := session_user = 'postgres' AND TG_OP = 'INSERT';
  v_is_admin boolean :=
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR public.has_role(auth.uid(), 'extreme_admin'::public.app_role);
  v_is_teacher boolean :=
    public.has_role(auth.uid(), 'teacher'::public.app_role);
BEGIN
  IF TG_TABLE_NAME = 'learn_units' THEN
    SELECT status, grade_levels
    INTO v_parent_status, v_grade_levels
    FROM public.learn_curricula
    WHERE id = NEW.curriculum_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Choose an existing curriculum';
    END IF;
    IF v_parent_status <> 'published'
       AND NOT (v_is_trusted_draft_seed AND v_parent_status = 'draft' AND NEW.status = 'draft') THEN
      RAISE EXCEPTION 'Units can only be created under a published curriculum';
    END IF;
    IF NOT (NEW.grade_level = ANY(v_grade_levels)) THEN
      RAISE EXCEPTION 'The selected grade is not included in this curriculum';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'learn_topics' THEN
    SELECT unit.status, unit.created_by, curriculum.status
    INTO v_parent_status, v_parent_creator, v_curriculum_status
    FROM public.learn_units AS unit
    JOIN public.learn_curricula AS curriculum
      ON curriculum.id = unit.curriculum_id
    WHERE unit.id = NEW.unit_id;
  ELSIF TG_TABLE_NAME = 'learn_lessons' THEN
    SELECT topic.status, topic.created_by, unit.status, unit.created_by, curriculum.status
    INTO v_parent_status, v_parent_creator, v_parent_unit_status, v_parent_unit_creator, v_curriculum_status
    FROM public.learn_topics AS topic
    JOIN public.learn_units AS unit ON unit.id = topic.unit_id
    JOIN public.learn_curricula AS curriculum ON curriculum.id = unit.curriculum_id
    WHERE topic.id = NEW.topic_id;
  ELSE
    RAISE EXCEPTION 'Unsupported Learn content entity';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected parent content does not exist';
  END IF;

  IF v_parent_status = 'archived'
     OR v_parent_unit_status = 'archived'
     OR (
       v_curriculum_status IS DISTINCT FROM 'published'
       AND NOT (
         v_is_trusted_draft_seed
         AND v_curriculum_status = 'draft'
         AND v_parent_status = 'draft'
         AND (v_parent_unit_status IS NULL OR v_parent_unit_status = 'draft')
         AND NEW.status = 'draft'
       )
     ) THEN
    RAISE EXCEPTION 'New content cannot be attached beneath archived or unpublished curriculum content';
  END IF;

  IF v_is_admin THEN
    RETURN NEW;
  END IF;

  IF v_is_teacher
     AND (
       v_parent_status = 'published'
       OR (v_parent_creator = auth.uid() AND v_parent_status IN ('draft', 'in_review'))
     )
     AND (
       v_parent_unit_status IS NULL
       OR v_parent_unit_status = 'published'
       OR (v_parent_unit_creator = auth.uid() AND v_parent_unit_status IN ('draft', 'in_review'))
     ) THEN
    RETURN NEW;
  END IF;

  IF v_is_trusted_draft_seed
     AND v_curriculum_status IN ('draft', 'published')
     AND v_parent_status = 'draft'
     AND (v_parent_unit_status IS NULL OR v_parent_unit_status = 'draft')
     AND NEW.status = 'draft' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'You can only create content under published content or your own active draft';
END;
$$;



COMMIT;

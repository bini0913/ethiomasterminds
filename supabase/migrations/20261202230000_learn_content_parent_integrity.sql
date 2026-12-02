-- Learn Content Studio: enforce valid parent visibility and curriculum grade alignment at the database boundary.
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
    IF v_parent_status <> 'published' THEN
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
     OR v_curriculum_status IS DISTINCT FROM 'published' THEN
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

  RAISE EXCEPTION 'You can only create content under published content or your own active draft';
END;
$$;

CREATE TRIGGER learn_units_validate_parent_scope
  BEFORE INSERT OR UPDATE OF curriculum_id, grade_level ON public.learn_units
  FOR EACH ROW EXECUTE FUNCTION public.learn_validate_content_parent_scope();

CREATE TRIGGER learn_topics_validate_parent_scope
  BEFORE INSERT OR UPDATE OF unit_id ON public.learn_topics
  FOR EACH ROW EXECUTE FUNCTION public.learn_validate_content_parent_scope();

CREATE TRIGGER learn_lessons_validate_parent_scope
  BEFORE INSERT OR UPDATE OF topic_id ON public.learn_lessons
  FOR EACH ROW EXECUTE FUNCTION public.learn_validate_content_parent_scope();

REVOKE ALL ON FUNCTION public.learn_validate_content_parent_scope() FROM PUBLIC, anon, authenticated;

COMMIT;

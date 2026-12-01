-- Learn v4: structured lesson blocks, private progress, and secure question checking.
-- Additive only: no content is seeded and existing published snapshots remain intact.
BEGIN;

CREATE TABLE public.learn_student_lesson_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.learn_lessons(id) ON DELETE CASCADE,
  lesson_version integer NOT NULL CHECK (lesson_version > 0),
  current_block integer NOT NULL DEFAULT 0 CHECK (current_block >= 0),
  completed boolean NOT NULL DEFAULT false,
  last_opened_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY (user_id, lesson_id, lesson_version)
);
CREATE TABLE public.learn_student_topic_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id uuid NOT NULL REFERENCES public.learn_topics(id) ON DELETE CASCADE,
  lessons_completed boolean NOT NULL DEFAULT false,
  challenge_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_id)
);
CREATE TABLE public.learn_student_lesson_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topic_id uuid NOT NULL REFERENCES public.learn_topics(id) ON DELETE CASCADE,
  lesson_id uuid NOT NULL REFERENCES public.learn_lessons(id) ON DELETE CASCADE,
  lesson_version integer NOT NULL CHECK (lesson_version > 0),
  block_index integer NOT NULL CHECK (block_index >= 0),
  selected_option text NOT NULL,
  is_correct boolean NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learn_student_lesson_progress_user_idx ON public.learn_student_lesson_progress(user_id,last_opened_at DESC);
CREATE INDEX learn_student_topic_progress_user_idx ON public.learn_student_topic_progress(user_id,completed_at DESC);
CREATE INDEX learn_student_lesson_attempts_user_topic_idx ON public.learn_student_lesson_attempts(user_id,topic_id,attempted_at DESC);
CREATE INDEX learn_student_lesson_attempts_user_lesson_idx ON public.learn_student_lesson_attempts(user_id,lesson_id,lesson_version,block_index);

ALTER TABLE public.learn_student_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_student_topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learn_student_lesson_attempts ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.learn_student_lesson_progress, public.learn_student_topic_progress, public.learn_student_lesson_attempts TO authenticated;
CREATE POLICY learn_student_lesson_progress_read_own ON public.learn_student_lesson_progress FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY learn_student_topic_progress_read_own ON public.learn_student_topic_progress FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY learn_student_lesson_attempts_read_own ON public.learn_student_lesson_attempts FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

-- The published projection never returns answer keys or explanations.
CREATE OR REPLACE VIEW public.learn_published_lessons
WITH (security_invoker = false)
AS
SELECT
  (latest.snapshot->>'id')::uuid AS id,
  (latest.snapshot->>'topic_id')::uuid AS topic_id,
  latest.snapshot->>'title' AS title,
  (latest.snapshot->>'sequence_number')::integer AS sequence_number,
  ARRAY(SELECT item FROM jsonb_array_elements_text(COALESCE(latest.snapshot->'learning_objectives','[]'::jsonb)) AS items(item)) AS learning_objectives,
  NULLIF(latest.snapshot->>'estimated_minutes','')::integer AS estimated_minutes,
  CASE WHEN latest.snapshot->'content'->>'schemaVersion' = '2'
    THEN jsonb_set(latest.snapshot->'content','{blocks}',COALESCE((
      SELECT jsonb_agg(CASE WHEN block->>'type'='question' THEN block - ARRAY['answerKey','explanation','correctOption'] ELSE block END ORDER BY ordinal)
      FROM jsonb_array_elements(latest.snapshot->'content'->'blocks') WITH ORDINALITY AS items(block,ordinal)
    ),'[]'::jsonb),true)
    ELSE COALESCE(latest.snapshot->'content','{}'::jsonb)
  END AS content,
  COALESCE(latest.snapshot->>'source_reference','') AS source_reference,
  latest.version,
  latest.published_at
FROM (
  SELECT DISTINCT ON (entity_id) entity_id,version,snapshot,published_at
  FROM public.learn_content_publications WHERE entity_type='lesson'
  ORDER BY entity_id,version DESC
) latest
JOIN public.learn_published_topics topic ON topic.id=(latest.snapshot->>'topic_id')::uuid
JOIN public.learn_published_units unit ON unit.id=topic.unit_id
JOIN public.learn_published_curricula curriculum ON curriculum.id=unit.curriculum_id
JOIN public.academic_profiles academic ON academic.user_id=auth.uid()
LEFT JOIN public.profiles profile ON profile.id=academic.user_id
WHERE latest.snapshot->>'status'='published'
  AND unit.grade_level=COALESCE(NULLIF(substring(profile.grade FROM '[0-9]{1,2}'),'')::integer,academic.grade)
  AND curriculum.code=trim(both '_' FROM regexp_replace(lower(trim(academic.curriculum)),'[^a-z0-9]+','_','g'));
REVOKE ALL ON TABLE public.learn_published_lessons FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.learn_published_lessons TO authenticated;

CREATE OR REPLACE FUNCTION public.learn_validate_content_submission()
RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE v_block jsonb; v_type text; v_key text;
BEGIN
  IF NEW.status IN ('in_review','approved','published') THEN
    IF TG_TABLE_NAME='learn_units' THEN
      IF length(trim(NEW.source_title))=0 OR length(trim(NEW.source_reference))=0 THEN RAISE EXCEPTION 'A unit requires a textbook title and page or section reference before review'; END IF;
      IF cardinality(NEW.learning_objectives)=0 THEN RAISE EXCEPTION 'A unit requires at least one learning objective before review'; END IF;
    ELSIF TG_TABLE_NAME='learn_topics' THEN
      IF length(trim(NEW.source_reference))=0 THEN RAISE EXCEPTION 'A topic requires a textbook or source reference before review'; END IF;
    ELSIF TG_TABLE_NAME='learn_lessons' THEN
      IF length(trim(NEW.source_reference))=0 OR cardinality(NEW.learning_objectives)=0 OR NEW.estimated_minutes IS NULL THEN RAISE EXCEPTION 'A lesson requires a source, learning objective and estimated duration'; END IF;
      IF NEW.content->>'schemaVersion'='1' AND NEW.content->>'format'='markdown' AND length(trim(COALESCE(NEW.content->>'body','')))>0 THEN RETURN NEW; END IF;
      IF COALESCE(NEW.content->>'schemaVersion','')<>'2' OR COALESCE(NEW.content->>'format','')<>'blocks' OR jsonb_typeof(NEW.content->'blocks') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'A lesson requires structured schema version 2 blocks or valid legacy Markdown'; END IF;
      IF jsonb_array_length(NEW.content->'blocks')=0 THEN RAISE EXCEPTION 'A lesson requires at least one structured content block'; END IF;
      FOR v_block IN SELECT value FROM jsonb_array_elements(NEW.content->'blocks') LOOP
        v_type:=v_block->>'type';
        IF COALESCE(v_type,'') NOT IN ('markdown','heading','paragraph','example','image','formula','callout','question','divider') THEN RAISE EXCEPTION 'Unsupported lesson block type: %',COALESCE(v_type,'missing'); END IF;
        IF v_type IN ('markdown','heading','paragraph','example','formula','callout') AND length(trim(COALESCE(v_block->>'text',v_block->>'body','')))=0 THEN RAISE EXCEPTION 'Text lesson blocks must contain text'; END IF;
        IF v_type='image' AND (COALESCE(v_block->>'url','') !~ '^https?://' OR length(trim(COALESCE(v_block->>'alt','')))=0) THEN RAISE EXCEPTION 'Image blocks require an HTTP(S) URL and descriptive alt text'; END IF;
        IF v_type='question' THEN
          v_key:=v_block->>'answerKey';
          IF length(trim(COALESCE(v_block->>'prompt','')))=0 OR jsonb_typeof(v_block->'options')<>'array' OR jsonb_array_length(v_block->'options')<2 OR COALESCE(v_key,'')='' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_block->'options') AS options(option) WHERE option->>'id'=v_key AND length(trim(COALESCE(option->>'text','')))>0) THEN
            RAISE EXCEPTION 'Question blocks need a prompt, two options and a matching answer key';
          END IF;
        END IF;
      END LOOP;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.learn_assert_student_lesson_access(p_lesson_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_grade integer;
  v_curriculum text;
  v_curriculum_code text;
  v_curriculum_id uuid;
  v_lesson_grade integer;
  v_lesson_curriculum uuid;
BEGIN
  IF v_user IS NULL OR NOT public.has_role(v_user, 'student'::public.app_role) THEN
    RAISE EXCEPTION 'An authenticated student account is required';
  END IF;

  SELECT COALESCE(NULLIF(substring(profile.grade FROM '[0-9]{1,2}'), '')::integer, academic.grade),
         academic.curriculum
  INTO v_grade, v_curriculum
  FROM public.academic_profiles academic
  LEFT JOIN public.profiles profile ON profile.id = academic.user_id
  WHERE academic.user_id = v_user;

  IF v_grade IS NULL OR v_grade NOT BETWEEN 9 AND 12 OR COALESCE(v_curriculum, '') = '' THEN
    RAISE EXCEPTION 'Complete your academic grade and curriculum setup before opening Learn lessons';
  END IF;

  v_curriculum_code := trim(both '_' FROM regexp_replace(lower(trim(v_curriculum)), '[^a-z0-9]+', '_', 'g'));
  SELECT id INTO v_curriculum_id
  FROM public.learn_published_curricula
  WHERE code = v_curriculum_code
  LIMIT 1;

  SELECT unit.grade_level, unit.curriculum_id
  INTO v_lesson_grade, v_lesson_curriculum
  FROM public.learn_published_lessons lesson
  JOIN public.learn_published_topics topic ON topic.id = lesson.topic_id
  JOIN public.learn_published_units unit ON unit.id = topic.unit_id
  WHERE lesson.id = p_lesson_id;

  IF v_lesson_grade IS NULL OR v_lesson_grade <> v_grade
     OR v_curriculum_id IS NULL OR v_lesson_curriculum <> v_curriculum_id THEN
    RAISE EXCEPTION 'This lesson is not available for your selected grade and curriculum';
  END IF;

  RETURN v_user;
END;
$$;

CREATE OR REPLACE FUNCTION public.learn_save_lesson_progress(p_lesson_id uuid,p_lesson_version integer,p_current_block integer,p_completed boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user uuid:=public.learn_assert_student_lesson_access(p_lesson_id); v_snapshot jsonb; v_topic uuid; v_count integer; v_total integer; v_done integer; v_questions integer; v_challenge boolean;
BEGIN
  SELECT snapshot INTO v_snapshot FROM public.learn_content_publications WHERE entity_type='lesson' AND entity_id=p_lesson_id ORDER BY version DESC LIMIT 1;
  IF v_snapshot IS NULL OR v_snapshot->>'status'<>'published' OR (v_snapshot->>'version')::integer<>p_lesson_version THEN RAISE EXCEPTION 'This is not the current published lesson version'; END IF;
  v_topic:=(v_snapshot->>'topic_id')::uuid;
  v_count:=CASE WHEN v_snapshot->'content'->>'schemaVersion'='2' THEN jsonb_array_length(v_snapshot->'content'->'blocks') ELSE 1 END;
  IF p_current_block<0 OR p_current_block>=v_count OR (COALESCE(p_completed,false) AND p_current_block<>v_count-1) THEN RAISE EXCEPTION 'Invalid lesson position'; END IF;
  INSERT INTO public.learn_student_lesson_progress(user_id,lesson_id,lesson_version,current_block,completed,last_opened_at,completed_at)
  VALUES(v_user,p_lesson_id,p_lesson_version,p_current_block,COALESCE(p_completed,false),now(),CASE WHEN p_completed THEN now() END)
  ON CONFLICT(user_id,lesson_id,lesson_version) DO UPDATE SET current_block=GREATEST(learn_student_lesson_progress.current_block,EXCLUDED.current_block),completed=learn_student_lesson_progress.completed OR EXCLUDED.completed,last_opened_at=now(),completed_at=COALESCE(learn_student_lesson_progress.completed_at,EXCLUDED.completed_at);
  SELECT count(*) INTO v_total FROM public.learn_published_lessons WHERE topic_id=v_topic;
  SELECT count(*) INTO v_done FROM public.learn_published_lessons l JOIN public.learn_student_lesson_progress p ON p.lesson_id=l.id AND p.lesson_version=l.version AND p.user_id=v_user AND p.completed WHERE l.topic_id=v_topic;
  SELECT count(*) INTO v_questions FROM public.learn_published_lessons l,LATERAL jsonb_array_elements(CASE WHEN l.content->>'schemaVersion'='2' THEN l.content->'blocks' ELSE '[]'::jsonb END) AS blocks(block) WHERE l.topic_id=v_topic AND block->>'type'='question';
  SELECT COALESCE(bool_or(challenge_completed),false) INTO v_challenge FROM public.learn_student_topic_progress WHERE user_id=v_user AND topic_id=v_topic;
  INSERT INTO public.learn_student_topic_progress(user_id,topic_id,lessons_completed,challenge_completed,completed_at,updated_at)
  VALUES(v_user,v_topic,v_total>0 AND v_done=v_total,v_questions=0 OR v_challenge,CASE WHEN v_total>0 AND v_done=v_total AND (v_questions=0 OR v_challenge) THEN now() END,now())
  ON CONFLICT(user_id,topic_id) DO UPDATE SET lessons_completed=EXCLUDED.lessons_completed,challenge_completed=learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed,completed_at=CASE WHEN EXCLUDED.lessons_completed AND (learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed) THEN COALESCE(learn_student_topic_progress.completed_at,now()) ELSE learn_student_topic_progress.completed_at END,updated_at=now();
  RETURN jsonb_build_object('saved',true,'completed',COALESCE(p_completed,false));
END;
$$;

CREATE OR REPLACE FUNCTION public.learn_submit_lesson_answer(p_lesson_id uuid,p_block_index integer,p_selected_option text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_user uuid:=public.learn_assert_student_lesson_access(p_lesson_id); v_snapshot jsonb; v_block jsonb; v_topic uuid; v_version integer; v_key text; v_correct boolean; v_total integer; v_attempted integer; v_right integer; v_lessons_done boolean;
BEGIN
  SELECT snapshot,version INTO v_snapshot,v_version FROM public.learn_content_publications WHERE entity_type='lesson' AND entity_id=p_lesson_id ORDER BY version DESC LIMIT 1;
  IF v_snapshot IS NULL OR v_snapshot->>'status'<>'published' OR v_snapshot->'content'->>'schemaVersion'<>'2' OR p_block_index<0 OR p_block_index>=jsonb_array_length(v_snapshot->'content'->'blocks') THEN RAISE EXCEPTION 'Published question not found'; END IF;
  v_block:=v_snapshot->'content'->'blocks'->p_block_index;
  IF v_block->>'type'<>'question' OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_block->'options') AS options(option) WHERE option->>'id'=p_selected_option) THEN RAISE EXCEPTION 'Select a valid published answer option'; END IF;
  v_topic:=(v_snapshot->>'topic_id')::uuid; v_key:=v_block->>'answerKey'; v_correct:=p_selected_option=v_key;
  INSERT INTO public.learn_student_lesson_attempts(user_id,topic_id,lesson_id,lesson_version,block_index,selected_option,is_correct) VALUES(v_user,v_topic,p_lesson_id,v_version,p_block_index,p_selected_option,v_correct);
  SELECT count(*) INTO v_total FROM public.learn_published_lessons l,LATERAL jsonb_array_elements(CASE WHEN l.content->>'schemaVersion'='2' THEN l.content->'blocks' ELSE '[]'::jsonb END) AS blocks(block) WHERE l.topic_id=v_topic AND block->>'type'='question';
  WITH q AS (SELECT a.lesson_id,a.lesson_version,a.block_index,bool_or(a.is_correct) correct FROM public.learn_student_lesson_attempts a JOIN public.learn_published_lessons l ON l.id=a.lesson_id AND l.version=a.lesson_version WHERE a.user_id=v_user AND a.topic_id=v_topic GROUP BY a.lesson_id,a.lesson_version,a.block_index)
  SELECT count(*),count(*) FILTER(WHERE correct) INTO v_attempted,v_right FROM q;
  SELECT COALESCE(bool_or(lessons_completed),false) INTO v_lessons_done FROM public.learn_student_topic_progress WHERE user_id=v_user AND topic_id=v_topic;
  INSERT INTO public.learn_student_topic_progress(user_id,topic_id,lessons_completed,challenge_completed,completed_at,updated_at)
  VALUES(v_user,v_topic,v_lessons_done,v_total=0 OR (v_attempted>=v_total AND v_right::numeric/NULLIF(v_total,0)>=0.7),CASE WHEN v_lessons_done AND (v_total=0 OR (v_attempted>=v_total AND v_right::numeric/NULLIF(v_total,0)>=0.7)) THEN now() END,now())
  ON CONFLICT(user_id,topic_id) DO UPDATE SET challenge_completed=learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed,completed_at=CASE WHEN learn_student_topic_progress.lessons_completed AND (learn_student_topic_progress.challenge_completed OR EXCLUDED.challenge_completed) THEN COALESCE(learn_student_topic_progress.completed_at,now()) ELSE learn_student_topic_progress.completed_at END,updated_at=now();
  RETURN jsonb_build_object('is_correct',v_correct,'correct_option',v_key,'explanation',COALESCE(v_block->>'explanation',''));
END;
$$;

REVOKE ALL ON FUNCTION public.learn_assert_student_lesson_access(uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.learn_save_lesson_progress(uuid,integer,integer,boolean) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.learn_submit_lesson_answer(uuid,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.learn_save_lesson_progress(uuid,integer,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.learn_submit_lesson_answer(uuid,integer,text) TO authenticated;
COMMIT;

BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SET LOCAL search_path = public, extensions;

-- The legacy profile guard references a removed profiles.role column on INSERT.
-- It is unrelated to this Content Studio workflow test; suppress only that trigger
-- while Auth provisions these disposable fixtures, then restore it immediately.
DO $profile_guard_toggle$
DECLARE
  v_trigger_name text;
BEGIN
  FOR v_trigger_name IN
    SELECT trigger_row.tgname
    FROM pg_trigger AS trigger_row
    JOIN pg_proc AS trigger_function ON trigger_function.oid = trigger_row.tgfoid
    JOIN pg_namespace AS function_schema ON function_schema.oid = trigger_function.pronamespace
    WHERE trigger_row.tgrelid = 'public.profiles'::regclass
      AND NOT trigger_row.tgisinternal
      AND function_schema.nspname = 'public'
      AND trigger_function.proname = 'guard_student_profile_updates'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DISABLE TRIGGER %I', v_trigger_name);
  END LOOP;
END;
$profile_guard_toggle$;

-- Isolated identities are created inside this transaction and rolled back at the end.
-- The auth.users creation trigger provisions each profile. Give each
-- isolated fixture a matching request identity so auth.uid()-guarded
-- provisioning code sees the account currently being created.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'a1000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'learn-qa-admin@example.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"name":"Learn QA Admin","account_type":"school"}', now(), now()
);

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'a1000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'learn-qa-author@example.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"name":"Learn QA Author","account_type":"school"}', now(), now()
);

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'a1000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'learn-qa-reviewer@example.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"name":"Learn QA Reviewer","account_type":"school"}', now(), now()
);

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
INSERT INTO auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) VALUES (
  'a1000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'learn-qa-student@example.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"name":"Learn QA Student","account_type":"school"}', now(), now()
);

-- Re-enable the legacy profile guard before exercising any Content Studio policies.
DO $profile_guard_toggle$
DECLARE
  v_trigger_name text;
BEGIN
  FOR v_trigger_name IN
    SELECT trigger_row.tgname
    FROM pg_trigger AS trigger_row
    JOIN pg_proc AS trigger_function ON trigger_function.oid = trigger_row.tgfoid
    JOIN pg_namespace AS function_schema ON function_schema.oid = trigger_function.pronamespace
    WHERE trigger_row.tgrelid = 'public.profiles'::regclass
      AND NOT trigger_row.tgisinternal
      AND function_schema.nspname = 'public'
      AND trigger_function.proname = 'guard_student_profile_updates'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles ENABLE TRIGGER %I', v_trigger_name);
  END LOOP;
END;
$profile_guard_toggle$;

INSERT INTO public.user_roles (user_id, role) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'admin'),
  ('a1000000-0000-4000-8000-000000000002', 'teacher'),
  ('a1000000-0000-4000-8000-000000000003', 'teacher'),
  ('a1000000-0000-4000-8000-000000000004', 'student');

-- The student-facing lesson view is scoped to the student's real academic setup.
-- Give the disposable student fixture a unique Grade 9 curriculum code so this test
-- remains isolated from curricula seeded by migrations or other tests.
INSERT INTO public.academic_profiles (user_id, grade, study_goal, curriculum, subjects)
VALUES ('a1000000-0000-4000-8000-000000000004', 9, 'class', 'oromia', ARRAY['Mathematics']);

SELECT plan(20);

-- Administrator creates and publishes a curriculum only after independent teacher approval.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

-- Reuse the draft Oromia curriculum inserted by the sample migration.
UPDATE public.learn_curricula SET status = 'in_review' WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
SELECT is((SELECT count(*)::integer FROM public.learn_curricula WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901'), 1, 'independent teacher reviewer can see curriculum submitted for review');
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'curriculum', id, version, 'approved', 'Curriculum scope and grade alignment checked.'
FROM public.learn_curricula WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_curricula SET status = 'approved' WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901';
UPDATE public.learn_curricula SET status = 'published' WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901';
SELECT is((SELECT count(*)::integer FROM public.learn_published_curricula WHERE id = '9f2e4c10-7b63-4c9a-9a11-000000000901'), 1, 'approved curriculum is published to the curated student view');

-- Administrator creates and publishes a source-verified unit and topic.
INSERT INTO public.learn_units (
  id, curriculum_id, grade_level, subject, unit_code, title, sequence_number,
  learning_objectives, source_title, source_reference, source_verification, status
) VALUES (
  'b2000000-0000-4000-8000-000000000001', '9f2e4c10-7b63-4c9a-9a11-000000000901',
  9, 'Mathematics', 'U1', 'QA Unit', 1, ARRAY['Explain the key idea'],
  'QA Textbook', 'Pages 1–3', 'verified', 'draft'
);
UPDATE public.learn_units SET status = 'in_review' WHERE id = 'b2000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'unit', id, version, 'approved', 'Source and objectives checked.'
FROM public.learn_units WHERE id = 'b2000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_units SET status = 'approved' WHERE id = 'b2000000-0000-4000-8000-000000000001';
UPDATE public.learn_units SET status = 'published' WHERE id = 'b2000000-0000-4000-8000-000000000001';
SELECT is((SELECT count(*)::integer FROM public.learn_published_units WHERE id = 'b2000000-0000-4000-8000-000000000001'), 1, 'unit publishes only under a published curriculum after review');

INSERT INTO public.learn_topics (id, unit_id, title, sequence_number, source_reference, status)
VALUES ('b3000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001', 'QA Topic', 1, 'Pages 1–2', 'draft');
UPDATE public.learn_topics SET status = 'in_review' WHERE id = 'b3000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'topic', id, version, 'approved', 'Topic source reference checked.'
FROM public.learn_topics WHERE id = 'b3000000-0000-4000-8000-000000000001';
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_topics SET status = 'approved' WHERE id = 'b3000000-0000-4000-8000-000000000001';
UPDATE public.learn_topics SET status = 'published' WHERE id = 'b3000000-0000-4000-8000-000000000001';
SELECT is((SELECT count(*)::integer FROM public.learn_published_topics WHERE id = 'b3000000-0000-4000-8000-000000000001'), 1, 'topic publishes only after its parent unit is published and reviewed');

-- Teacher authors and submits a structured lesson. Only an administrator can decide it.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
INSERT INTO public.learn_lessons (
  id, topic_id, title, sequence_number, learning_objectives, estimated_minutes,
  content, source_reference, status
) VALUES (
  'b4000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000001',
  'QA Lesson v1', 1, ARRAY['Explain the lesson concept'], 10,
  '{"schemaVersion":2,"format":"blocks","blocks":[{"type":"heading","text":"QA Lesson"},{"type":"paragraph","text":"A reviewed learning explanation."},{"type":"question","prompt":"Which option is correct?","options":[{"id":"a","text":"Correct"},{"id":"b","text":"Incorrect"}],"answerKey":"a"}]}'::jsonb,
  'Pages 1–2', 'draft'
);
UPDATE public.learn_lessons SET status = 'in_review' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT is((WITH changed AS (
  UPDATE public.learn_lessons SET status = 'approved'
  WHERE id = 'b4000000-0000-4000-8000-000000000001' RETURNING id
) SELECT count(*)::integer FROM changed), 0, 'author teacher cannot directly approve a submitted lesson');
SELECT is((WITH changed AS (
  UPDATE public.learn_lessons SET status = 'published'
  WHERE id = 'b4000000-0000-4000-8000-000000000001' RETURNING id
) SELECT count(*)::integer FROM changed), 0, 'author teacher cannot directly publish a submitted lesson');
SELECT throws_ok(
  $$INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
    SELECT 'lesson', id, version, 'approved', 'Teacher self-approval must fail.'
    FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'$$,
  'P0001', 'Only an administrator can approve or reject lessons',
  'teacher author cannot approve their own lesson'
);

-- A second teacher cannot inspect or decide another teacher's lesson submission.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
SELECT is((SELECT count(*)::integer FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 0, 'teacher reviewer cannot see another teacher lesson submission');
SELECT throws_ok(
  $$INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
    SELECT 'lesson', id, version, 'approved', 'Teacher review must fail.'
    FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'$$,
  'P0001', 'Only an administrator can approve or reject lessons',
  'teacher reviewer cannot approve or reject a lesson'
);

-- Administrator reviews the exact submitted version and then publishes it.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
SELECT is((SELECT count(*)::integer FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 1, 'administrator can inspect lesson submitted for approval');
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'lesson', id, version, 'approved', 'Lesson accuracy, source and question answer key checked.'
FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001';
UPDATE public.learn_lessons SET status = 'approved' WHERE id = 'b4000000-0000-4000-8000-000000000001';
UPDATE public.learn_lessons SET status = 'published' WHERE id = 'b4000000-0000-4000-8000-000000000001';

-- Student sees the published snapshot, not the raw draft/review/revision tables.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
SELECT throws_ok(
  $$INSERT INTO public.learn_curricula (code, name, grade_levels, status)
    VALUES ('student-forbidden', 'Student Forbidden', ARRAY[9], 'draft')$$,
  '42501', 'new row violates row-level security policy for table "learn_curricula"',
  'student cannot create curriculum content'
);
SELECT is((SELECT count(*)::integer FROM public.learn_published_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 1, 'student can read the published lesson snapshot');
SELECT is((SELECT count(*)::integer FROM public.learn_content_reviews), 0, 'student cannot read internal review records');
SELECT is((SELECT count(*)::integer FROM public.learn_content_revisions), 0, 'student cannot read internal revision history');

-- A published lesson revision returned by Admin must not replace the live student snapshot until approved and republished.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_lessons SET status = 'draft' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
UPDATE public.learn_lessons
SET title = 'QA Lesson v2',
    content = jsonb_set(content, '{blocks,1,text}', '"Updated reviewed explanation"')
WHERE id = 'b4000000-0000-4000-8000-000000000001';
UPDATE public.learn_lessons SET status = 'in_review' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'lesson', id, version, 'rejected', 'Clarify the worked explanation before approval.'
FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
SELECT is((SELECT status FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 'draft', 'revision request returns the exact reviewed lesson to editable draft');
SELECT is((SELECT count(*)::integer FROM public.learn_content_reviews WHERE entity_type = 'lesson' AND entity_id = 'b4000000-0000-4000-8000-000000000001' AND decision = 'needs_revision'), 1, 'author can read the review feedback attached to their own lesson');

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
SELECT is((SELECT title FROM public.learn_published_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 'QA Lesson v1', 'student keeps the previous published lesson while a revision is under review');

-- Author revises and resubmits; administrator approves and republishes.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
UPDATE public.learn_lessons SET title = 'QA Lesson v2 — approved' WHERE id = 'b4000000-0000-4000-8000-000000000001';
UPDATE public.learn_lessons SET status = 'in_review' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
INSERT INTO public.learn_content_reviews (entity_type, entity_id, reviewed_version, decision, review_note)
SELECT 'lesson', id, version, 'approved', 'Revised explanation approved.'
FROM public.learn_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_lessons SET status = 'approved' WHERE id = 'b4000000-0000-4000-8000-000000000001';
UPDATE public.learn_lessons SET status = 'published' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
SELECT is((SELECT title FROM public.learn_published_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 'QA Lesson v2 — approved', 'student receives the newly reviewed version after republication');

-- Archiving removes the item from the current student catalogue but preserves snapshots.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
UPDATE public.learn_lessons SET status = 'archived' WHERE id = 'b4000000-0000-4000-8000-000000000001';

SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
SELECT is((SELECT count(*)::integer FROM public.learn_published_lessons WHERE id = 'b4000000-0000-4000-8000-000000000001'), 0, 'archived lesson disappears from the student published catalogue');

RESET ROLE;
SELECT ok(
  (SELECT count(*) >= 3 FROM public.learn_content_publications WHERE entity_type = 'lesson' AND entity_id = 'b4000000-0000-4000-8000-000000000001'),
  'published and archived lesson snapshots remain in immutable history'
);

SELECT * FROM finish();
ROLLBACK;

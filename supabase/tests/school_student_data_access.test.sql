BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(35);

-- Each student-facing data source must retain RLS and use its scoped visibility helper.
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_term_results'::regclass), 'school results keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_attendance_records'::regclass), 'attendance records keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_behavior_reports'::regclass), 'behavior reports keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_homework_assignments'::regclass), 'homework assignments keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_homework_submissions'::regclass), 'homework submissions keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.library_books'::regclass), 'library books keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_announcements'::regclass), 'announcements keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_conversations'::regclass), 'conversations keep RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_messages'::regclass), 'messages keep RLS enabled');

SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_term_results' AND cmd='SELECT' AND qual LIKE '%school_can_view_term_result%'), 'results use the published-result visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_attendance_records' AND cmd='SELECT' AND qual LIKE '%school_can_view_attendance_record%'), 'attendance uses the student-record visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_behavior_reports' AND cmd='SELECT' AND qual LIKE '%school_can_view_behavior_report%'), 'behavior uses the approved-report visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_homework_assignments' AND cmd='SELECT' AND qual LIKE '%school_can_view_homework%'), 'homework uses the approved-section visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='library_books' AND cmd='SELECT' AND qual LIKE '%school_can_view_library_book%'), 'library uses the approved-resource visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_announcements' AND cmd='SELECT' AND qual LIKE '%school_can_view_announcement%'), 'announcements use the audience visibility guard');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_conversations' AND cmd='SELECT' AND qual LIKE '%school_can_access_conversation%'), 'conversations use participant visibility');
SELECT ok(EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='school_messages' AND cmd='SELECT' AND qual LIKE '%school_can_access_conversation%'), 'messages inherit participant visibility');

-- These guards must require an active membership for student-facing access.
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_term_result(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_term_result(uuid)'::regprocedure)) = 0,
  'published results do not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_attendance_record(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_attendance_record(uuid)'::regprocedure)) = 0,
  'attendance does not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_behavior_report(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_behavior_report(uuid)'::regprocedure)) = 0,
  'behavior does not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_homework(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_homework(uuid)'::regprocedure)) = 0,
  'homework does not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_library_book(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_library_book(uuid)'::regprocedure)) = 0,
  'library resources do not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_view_announcement(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_view_announcement(uuid)'::regprocedure)) = 0,
  'announcements do not remain readable through suspended student membership');
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_access_conversation(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_access_conversation(uuid)'::regprocedure)) = 0,
  'class conversations do not remain readable through suspended student membership');


-- Conversation reads are limited to active participants; managers are not a
-- blanket reader of every student's direct messages.
SELECT ok(position('status = ''active''' IN pg_get_functiondef('public.school_can_access_conversation(uuid)'::regprocedure)) > 0
  AND position('status IN (''active'', ''suspended'')' IN pg_get_functiondef('public.school_can_access_conversation(uuid)'::regprocedure)) = 0,
  'conversation access requires active memberships');

-- Student quiz history uses a separate bounded page RPC while preserving the
-- original one-argument function for existing clients.
SELECT ok(to_regprocedure('public.school_student_list_quiz_attempts_page(uuid,integer,integer)') IS NOT NULL,
  'paginated student quiz history RPC exists');
SELECT ok(has_function_privilege('authenticated','public.school_student_list_quiz_attempts_page(uuid,integer,integer)','execute'),
  'authenticated students can request their own paginated quiz history');
SELECT ok(position('LIMIT v_limit' IN pg_get_functiondef('public.school_student_list_quiz_attempts_page(uuid,integer,integer)'::regprocedure)) > 0
  AND position('OFFSET v_offset' IN pg_get_functiondef('public.school_student_list_quiz_attempts_page(uuid,integer,integer)'::regprocedure)) > 0
  AND position('user_id = auth.uid()' IN pg_get_functiondef('public.school_student_list_quiz_attempts_page(uuid,integer,integer)'::regprocedure)) > 0,
  'quiz history pages are bounded and bound to the authenticated student');
SELECT ok(to_regprocedure('public.school_student_list_quiz_attempts(uuid)') IS NOT NULL,
  'legacy quiz history RPC remains available');
SELECT ok(has_function_privilege('authenticated','public.school_student_list_quiz_attempts(uuid)','execute'),
  'legacy quiz history RPC compatibility is preserved');


-- School-wide announcement authoring and review follow the current School
-- Manager model; the retired School Admin membership is not required.
SELECT ok(EXISTS (
  SELECT 1 FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'school_announcements'
    AND policyname = 'school_announcements_insert'
    AND with_check LIKE '%school_is_manager%'
), 'School Manager can create audience-targeted announcements');
SELECT ok(
  position('school_is_manager(new.school_id)' IN lower(pg_get_functiondef('public.school_validate_announcement()'::regprocedure))) > 0
  AND position('school_leadership_has_permission' IN lower(pg_get_functiondef('public.school_validate_announcement()'::regprocedure))) > 0,
  'announcement validation recognizes School Managers and scoped school leaders');
SELECT ok(position('school_is_manager' IN pg_get_functiondef('public.school_review_announcement(uuid,boolean,text)'::regprocedure)) > 0,
  'School Manager can review teacher-submitted announcements');

SELECT ok(position('school_is_manager' IN pg_get_functiondef('public.school_can_manage_announcement(uuid)'::regprocedure)) > 0,
  'School Manager can edit draft and rejected school announcements');

SELECT ok(position('school_is_manager' IN pg_get_functiondef('public.school_can_review_behavior_report(uuid)'::regprocedure)) > 0,
  'School Manager can review student behavior reports');

SELECT * FROM finish();
ROLLBACK;

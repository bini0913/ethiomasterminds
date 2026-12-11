BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(25);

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

SELECT * FROM finish();
ROLLBACK;

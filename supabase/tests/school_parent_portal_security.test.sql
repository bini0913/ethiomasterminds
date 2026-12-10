BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(25);

-- Notification access and mark-read must be revoked with the exact child link.
SELECT ok(to_regprocedure('public.school_can_view_parent_notification(uuid)') IS NOT NULL,
  'parent notification read helper exists');
SELECT ok(to_regprocedure('public.school_can_mark_parent_notification_read(uuid)') IS NOT NULL,
  'parent notification mark-read helper exists');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_parent_notification(uuid)'::regprocedure))) > 0,
  'notification read access checks the school parent-child link');
SELECT ok(position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_parent_notification(uuid)'::regprocedure))) > 0,
  'notification read access requires an active parent-child link');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_mark_parent_notification_read(uuid)'::regprocedure))) > 0,
  'mark-read access checks the school parent-child link');
SELECT ok(position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_mark_parent_notification_read(uuid)'::regprocedure))) > 0,
  'mark-read access requires an active parent-child link');
SELECT ok(has_function_privilege('authenticated', 'public.school_can_view_parent_notification(uuid)', 'EXECUTE'),
  'authenticated policies can evaluate parent notification visibility');
SELECT ok(has_function_privilege('authenticated', 'public.school_can_mark_parent_notification_read(uuid)', 'EXECUTE'),
  'authenticated policies can evaluate parent notification mark-read permission');

-- Academic results: only published results for an actively linked child.
SELECT ok(to_regprocedure('public.school_can_view_term_result(uuid)') IS NOT NULL,
  'term-result visibility helper exists');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_term_result(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_term_result(uuid)'::regprocedure))) > 0,
  'parent term-result access requires an active child link');
SELECT ok(position('result.status = ''published''' in lower(pg_get_functiondef('public.school_can_view_term_result(uuid)'::regprocedure))) > 0,
  'parent term-result access requires published results');

-- Attendance and behavior are scoped to an active parent-child relationship.
SELECT ok(to_regprocedure('public.school_can_view_attendance_record(uuid)') IS NOT NULL,
  'attendance visibility helper exists');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_attendance_record(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_attendance_record(uuid)'::regprocedure))) > 0,
  'parent attendance access requires an active child link');
SELECT ok(to_regprocedure('public.school_can_view_behavior_report(uuid)') IS NOT NULL,
  'behavior visibility helper exists');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_behavior_report(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_behavior_report(uuid)'::regprocedure))) > 0,
  'parent behavior access requires an active child link');
SELECT ok(position('report.status = ''approved''' in lower(pg_get_functiondef('public.school_can_view_behavior_report(uuid)'::regprocedure))) > 0,
  'parent behavior access requires approved reports');

-- Homework must be approved and belong to a section with an actively linked child.
SELECT ok(to_regprocedure('public.school_can_view_homework(uuid)') IS NOT NULL,
  'homework visibility helper exists');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_homework(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_homework(uuid)'::regprocedure))) > 0,
  'parent homework access requires an active child link');
SELECT ok(position('homework.status = ''approved''' in lower(pg_get_functiondef('public.school_can_view_homework(uuid)'::regprocedure))) > 0,
  'parent homework access requires approved homework');

-- Parent invoices and payments must be published and linked; staff access is separate.
SELECT ok(position('invoice.published_at is not null' in lower(pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure))) > 0,
  'parent invoice access requires HR publication');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure))) > 0,
  'parent invoice access requires an active child link');
SELECT ok(position('parent.school_role = ''parent''' in lower(pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure))) > 0,
  'invoice visibility verifies the linked membership is a parent');
SELECT ok(position('invoice.published_at is not null' in lower(pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure))) > 0,
  'parent payment access requires the invoice to be published');
SELECT ok(position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure))) > 0
  AND position('link.status = ''active''' in lower(pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure))) > 0,
  'parent payment access requires an active child link');
SELECT ok(position('parent.school_role = ''parent''' in lower(pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure))) > 0,
  'payment visibility verifies the linked membership is a parent');

SELECT * FROM finish();
ROLLBACK;

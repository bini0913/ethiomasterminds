BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(8);

SELECT ok(
  to_regprocedure('public.school_can_view_parent_notification(uuid)') IS NOT NULL,
  'parent notification read helper exists'
);
SELECT ok(
  to_regprocedure('public.school_can_mark_parent_notification_read(uuid)') IS NOT NULL,
  'parent notification mark-read helper exists'
);
SELECT ok(
  position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_view_parent_notification(uuid)'::regprocedure))) > 0,
  'notification read access checks the school parent-child link'
);
SELECT ok(
  position('link.status' in lower(pg_get_functiondef('public.school_can_view_parent_notification(uuid)'::regprocedure))) > 0
  AND position('active' in lower(pg_get_functiondef('public.school_can_view_parent_notification(uuid)'::regprocedure))) > 0,
  'notification read access requires an active parent-child link'
);
SELECT ok(
  position('school_parent_student_links' in lower(pg_get_functiondef('public.school_can_mark_parent_notification_read(uuid)'::regprocedure))) > 0,
  'mark-read access checks the school parent-child link'
);
SELECT ok(
  position('link.status' in lower(pg_get_functiondef('public.school_can_mark_parent_notification_read(uuid)'::regprocedure))) > 0
  AND position('active' in lower(pg_get_functiondef('public.school_can_mark_parent_notification_read(uuid)'::regprocedure))) > 0,
  'mark-read access requires an active parent-child link'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_can_view_parent_notification(uuid)', 'EXECUTE'),
  'authenticated policies can evaluate parent notification visibility'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.school_can_mark_parent_notification_read(uuid)', 'EXECUTE'),
  'authenticated policies can evaluate parent notification mark-read permission'
);

SELECT * FROM finish();
ROLLBACK;

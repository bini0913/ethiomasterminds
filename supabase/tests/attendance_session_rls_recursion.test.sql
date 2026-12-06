BEGIN;
SELECT plan(5);

SELECT ok(
  (SELECT prosecdef FROM pg_proc
   WHERE oid = 'public.school_can_view_attendance_session(uuid)'::regprocedure),
  'attendance session visibility helper executes as its controlled definer'
);

SELECT ok(
  (SELECT proconfig @> ARRAY['row_security=off'] FROM pg_proc
   WHERE oid = 'public.school_can_view_attendance_session(uuid)'::regprocedure),
  'attendance session visibility helper avoids re-entering RLS for its internal lookup'
);

SELECT ok(
  (SELECT pg_get_expr(polqual, polrelid) LIKE '%school_can_view_attendance_session%'
   FROM pg_policy
   WHERE polrelid = 'public.school_attendance_sessions'::regclass
     AND polname = 'school_attendance_sessions_read'),
  'session read policy delegates to the non-recursive visibility helper'
);

SELECT ok(
  NOT (SELECT pg_get_expr(polqual, polrelid) LIKE '%school_attendance_records%'
       FROM pg_policy
       WHERE polrelid = 'public.school_attendance_sessions'::regclass
         AND polname = 'school_attendance_sessions_read'),
  'session read policy does not query attendance records under caller RLS'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.school_can_view_attendance_session(uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.school_can_view_attendance_session(uuid)', 'EXECUTE'),
  'only authenticated callers can execute the visibility helper'
);

SELECT * FROM finish();
ROLLBACK;

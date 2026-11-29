BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(21);

SELECT has_table('public','school_staff_attendance','staff attendance has a dedicated table');
SELECT ok(position('manage_staff_attendance' in pg_get_constraintdef(oid)) > 0 AND position('review_staff_leave' in pg_get_constraintdef(oid)) > 0, 'appointment permission constraint accepts the two HR permissions') FROM pg_constraint WHERE conname='school_leadership_appointments_permissions_check';
SELECT has_table('public','school_staff_leave_requests','staff leave has a dedicated table');
SELECT has_table('public','school_staff_hr_audit_events','staff HR actions have an audit table');
SELECT has_column('public','school_staff_attendance','recorded_by_membership_id','attendance records capture the recorder');
SELECT has_column('public','school_staff_leave_requests','reviewed_by_membership_id','leave decisions capture the reviewer');
SELECT ok(to_regprocedure('public.school_hr_record_staff_attendance(uuid,date,text,text)') IS NOT NULL,'guarded staff attendance RPC exists');
SELECT ok(to_regprocedure('public.school_staff_submit_leave_request(uuid,text,date,date,text)') IS NOT NULL,'staff self-service leave submission RPC exists');
SELECT ok(to_regprocedure('public.school_hr_review_staff_leave(uuid,boolean,text)') IS NOT NULL,'guarded HR leave review RPC exists');
SELECT ok(position('HR Directors cannot review their own leave requests' in pg_get_functiondef('public.school_hr_review_staff_leave(uuid,boolean,text)'::regprocedure)) > 0,'HR Directors cannot approve or reject their own leave requests');
SELECT ok(has_function_privilege('authenticated','public.school_hr_record_staff_attendance(uuid,date,text,text)','execute'),'authenticated can invoke guarded attendance RPC');
SELECT ok(has_function_privilege('authenticated','public.school_staff_submit_leave_request(uuid,text,date,date,text)','execute'),'authenticated staff can submit leave requests');
SELECT ok(has_function_privilege('authenticated','public.school_hr_review_staff_leave(uuid,boolean,text)','execute'),'authenticated HR can invoke guarded leave review');
SELECT ok(NOT has_function_privilege('anon','public.school_hr_record_staff_attendance(uuid,date,text,text)','execute'),'anonymous cannot record staff attendance');
SELECT ok(NOT has_function_privilege('anon','public.school_hr_review_staff_leave(uuid,boolean,text)','execute'),'anonymous cannot review staff leave');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_attendance','INSERT'),'direct attendance inserts are blocked');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_attendance','UPDATE'),'direct attendance updates are blocked');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_leave_requests','INSERT'),'direct leave inserts are blocked');
SELECT ok(NOT has_table_privilege('authenticated','public.school_staff_leave_requests','UPDATE'),'direct leave updates are blocked');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_staff_attendance'::regclass),'staff attendance has row-level security enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid='public.school_staff_leave_requests'::regclass),'staff leave has row-level security enabled');

SELECT * FROM finish();
ROLLBACK;

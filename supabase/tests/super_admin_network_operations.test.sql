BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(54);

SELECT ok(to_regprocedure('public.super_admin_list_network_people(uuid,text,text,integer,integer)') IS NOT NULL, 'network people directory RPC exists');
SELECT ok(to_regprocedure('public.super_admin_get_school_analytics(uuid)') IS NOT NULL, 'school analytics RPC exists');
SELECT ok(to_regprocedure('public.super_admin_get_network_finance()') IS NOT NULL, 'network finance RPC exists');
SELECT ok(to_regprocedure('public.super_admin_get_network_audit_logs(integer,integer)') IS NOT NULL, 'network audit RPC exists');
SELECT ok(to_regprocedure('public.super_admin_set_school_membership_status(uuid,text,text)') IS NOT NULL, 'staff membership status RPC exists');
SELECT ok(to_regprocedure('public.super_admin_get_network_settings()') IS NOT NULL, 'network settings read RPC exists');
SELECT ok(to_regprocedure('public.super_admin_update_network_name(text)') IS NOT NULL, 'network settings write RPC exists');
SELECT ok(has_function_privilege('authenticated', 'public.super_admin_list_network_people(uuid,text,text,integer,integer)', 'execute'), 'authenticated role can reach the guarded directory contract');
SELECT ok(NOT has_function_privilege('anon', 'public.super_admin_list_network_people(uuid,text,text,integer,integer)', 'execute'), 'anonymous role cannot reach the directory contract');
SELECT ok(position('_is_super_admin' IN pg_get_functiondef('public.super_admin_list_network_people(uuid,text,text,integer,integer)'::regprocedure)) > 0, 'people directory requires Super Admin');
SELECT ok(position('school_network_id' IN pg_get_functiondef('public.super_admin_list_network_people(uuid,text,text,integer,integer)'::regprocedure)) > 0, 'people directory is network scoped');
SELECT ok(position('_is_super_admin' IN pg_get_functiondef('public.super_admin_get_school_analytics(uuid)'::regprocedure)) > 0, 'analytics requires Super Admin');
SELECT ok(position('network_id = public.school_network_id()' IN pg_get_functiondef('public.super_admin_get_school_analytics(uuid)'::regprocedure)) > 0, 'analytics rejects out-of-network schools');
SELECT ok(position('network_id = public.school_network_id()' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'finance rollup is network scoped');
SELECT ok(position('admin_audit_logs' IN pg_get_functiondef('public.super_admin_set_school_membership_status(uuid,text,text)'::regprocedure)) > 0, 'staff status changes persist audit records');
SELECT ok(position('school_role NOT IN' IN pg_get_functiondef('public.super_admin_set_school_membership_status(uuid,text,text)'::regprocedure)) > 0, 'staff status mutation rejects non-staff memberships');
SELECT ok(position('network_key = true' IN pg_get_functiondef('public.super_admin_get_network_settings()'::regprocedure)) > 0, 'settings read is limited to the singleton network');
SELECT ok(position('admin_audit_logs' IN pg_get_functiondef('public.super_admin_update_network_name(text)'::regprocedure)) > 0, 'settings mutation persists audit records');
SELECT ok(position('currency_totals' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'network finance returns currency-separated totals');
SELECT ok(position('outstanding_by_currency' IN pg_get_functiondef('public.super_admin_get_school_analytics(uuid)'::regprocedure)) > 0, 'school analytics returns currency-separated outstanding balances');



SELECT ok(position('recent_invoices' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'network finance exposes recent invoice detail');
SELECT ok(position('recent_payments' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'network finance exposes recent payment detail');
SELECT ok(position('pending_followup_records' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'network finance exposes pending follow-up records');
SELECT ok(position('overdue_by_currency' IN pg_get_functiondef('public.super_admin_get_network_finance()'::regprocedure)) > 0, 'overdue balances remain currency-separated');
SELECT ok(position('school_behavior_reports' IN pg_get_functiondef('public.super_admin_get_network_alerts()'::regprocedure)) > 0, 'network alerts include pending behavior review counts');
SELECT ok(position('no active Manager' IN pg_get_functiondef('public.super_admin_get_network_alerts()'::regprocedure)) > 0, 'network alerts identify schools without active Managers');


SELECT ok(to_regprocedure('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])') IS NOT NULL, 'network-scoped existing-account assignment RPC exists');
SELECT ok(position('_is_super_admin' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignment requires Super Admin');
SELECT ok(position('school_network_id' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignment is restricted to the current network');
SELECT ok(position('admin_audit_logs' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignments create an audit event');


SELECT ok(NOT has_function_privilege('anon', 'public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])', 'execute'), 'anonymous role cannot assign existing school accounts');
SELECT ok(position('Only active accounts' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignment rejects inactive global accounts');


SELECT ok(position('school_role <> p_school_role' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignment prevents conflicting active school roles');
SELECT ok(position('ur.role::text NOT IN' IN pg_get_functiondef('public.super_admin_attach_existing_account(uuid,uuid,text,text,text,uuid[])'::regprocedure)) > 0, 'existing-account assignment preserves the existing global school role');


SELECT ok(position('schools_without_active_manager' IN pg_get_functiondef('public.super_admin_get_network_dashboard()'::regprocedure)) > 0, 'network dashboard identifies schools without active Managers');
SELECT ok(position('active_staff' IN pg_get_functiondef('public.super_admin_get_network_dashboard()'::regprocedure)) > 0, 'network dashboard includes all active school staff');


SELECT ok(position('Network authority may only suspend or restore Parent and Student access' IN pg_get_functiondef('public.super_admin_set_school_membership_status(uuid,text,text)'::regprocedure)) > 0, 'network-level Parent and Student changes are limited to suspend and restore');
SELECT ok(position('A reason of at least 8 characters is required' IN pg_get_functiondef('public.super_admin_set_school_membership_status(uuid,text,text)'::regprocedure)) > 0, 'membership status changes require an audited reason server-side');
SELECT ok(position('Legacy School Admin memberships are retired' IN pg_get_functiondef('public.super_admin_set_school_membership_status(uuid,text,text)'::regprocedure)) > 0, 'retired School Admin memberships cannot be reactivated through the network workflow');


SELECT ok(position('A reason of at least 8 characters is required' IN pg_get_functiondef('public.super_admin_set_school_status(uuid,text,text)'::regprocedure)) > 0, 'school status changes require a reason server-side');
SELECT ok(NOT has_function_privilege('authenticated', 'public.super_admin_set_school_status(uuid,text)', 'execute'), 'legacy reason-free school status RPC is unavailable to authenticated clients');


SELECT ok(to_regprocedure('public.super_admin_get_school_onboarding_readiness(uuid)') IS NOT NULL, 'school onboarding readiness RPC exists');
SELECT ok(has_function_privilege('authenticated', 'public.super_admin_get_school_onboarding_readiness(uuid)', 'execute'), 'authenticated role can reach the guarded school readiness contract');
SELECT ok(NOT has_function_privilege('anon', 'public.super_admin_get_school_onboarding_readiness(uuid)', 'execute'), 'anonymous role cannot read school onboarding readiness');
SELECT ok(position('_is_super_admin' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) > 0, 'school onboarding readiness requires Super Admin');
SELECT ok(position('network_id = public.school_network_id()' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) > 0, 'school onboarding readiness rejects out-of-network schools');
SELECT ok(position('current_academic_year_count' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) > 0 AND position('active_subject_count' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) > 0 AND position('active_teacher_count' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) > 0, 'school readiness checks current-year curriculum and active teaching coverage');
SELECT ok(position('student_name' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) = 0 AND position('student_id' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) = 0 AND position('marks' IN pg_get_functiondef('public.super_admin_get_school_onboarding_readiness(uuid)'::regprocedure)) = 0, 'school readiness exposes aggregate setup indicators without student records or marks');

SELECT * FROM finish();
ROLLBACK;


SELECT ok(to_regprocedure('public.super_admin_get_network_school_readiness()') IS NOT NULL, 'network-wide school readiness RPC exists');
SELECT ok(has_function_privilege('authenticated', 'public.super_admin_get_network_school_readiness()', 'execute'), 'authenticated role can reach guarded network readiness');
SELECT ok(NOT has_function_privilege('anon', 'public.super_admin_get_network_school_readiness()', 'execute'), 'anonymous role cannot read network readiness');
SELECT ok(position('_is_super_admin' IN pg_get_functiondef('public.super_admin_get_network_school_readiness()'::regprocedure)) > 0, 'network readiness requires Super Admin');
SELECT ok(position('school_network_id' IN pg_get_functiondef('public.super_admin_get_network_school_readiness()'::regprocedure)) > 0, 'network readiness is scoped to the assigned network');
SELECT ok(position('active_leadership_appointment_count' IN pg_get_functiondef('public.super_admin_get_network_school_readiness()'::regprocedure)) > 0 AND position('student_name' IN pg_get_functiondef('public.super_admin_get_network_school_readiness()'::regprocedure)) = 0 AND position('marks' IN pg_get_functiondef('public.super_admin_get_network_school_readiness()'::regprocedure)) = 0, 'network readiness returns aggregate setup counts without student identities or marks');


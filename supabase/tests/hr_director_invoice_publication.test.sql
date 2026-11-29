BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(18);

SELECT has_column('public', 'school_student_invoices', 'published_at', 'invoices track publication timestamp');
SELECT has_column('public', 'school_student_invoices', 'published_by', 'invoices track publishing HR Director');
SELECT ok(to_regprocedure('public.school_hr_publish_student_invoice(uuid)') IS NOT NULL, 'guarded HR invoice publication RPC exists');
SELECT ok(to_regprocedure('public.school_hr_get_invoice_publication_queue(uuid)') IS NOT NULL, 'school-scoped HR invoice review queue exists');
SELECT ok(to_regprocedure('public.school_hr_director_has_finance_permission(uuid)') IS NOT NULL, 'HR-only finance permission helper exists');
SELECT ok(position('appointment.position = ''hr_director''' in pg_get_functiondef('public.school_hr_director_has_finance_permission(uuid)'::regprocedure)) > 0, 'finance visibility helper is restricted to HR Director appointments');
SELECT ok(has_function_privilege('authenticated', 'public.school_hr_publish_student_invoice(uuid)', 'execute'), 'authenticated role can invoke guarded publication RPC');
SELECT ok(has_function_privilege('authenticated', 'public.school_hr_get_invoice_publication_queue(uuid)', 'execute'), 'authenticated role can invoke guarded invoice queue RPC');
SELECT ok(NOT has_function_privilege('anon', 'public.school_hr_publish_student_invoice(uuid)', 'execute'), 'anonymous role cannot publish invoices');
SELECT ok(NOT has_table_privilege('authenticated', 'public.school_student_invoices', 'UPDATE'), 'authenticated users cannot directly edit invoice rows');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid = 'public.school_student_invoices'::regclass
    AND tgname = 'school_invoice_notify_parent_published'
    AND NOT tgisinternal
), 'parent invoice notification fires on publication update');
SELECT ok(NOT EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid = 'public.school_student_invoices'::regclass
    AND tgname = 'school_invoice_notify_parent'
    AND NOT tgisinternal
), 'invoice generation no longer immediately notifies parents');
SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger
  WHERE tgrelid = 'public.school_student_invoices'::regclass
    AND tgname = 'school_invoice_publication_audit'
    AND NOT tgisinternal
), 'invoice publication is recorded in finance audit history');
SELECT ok(position('published_at IS NOT NULL' in pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure)) > 0, 'parent invoice access requires publication');
SELECT ok(position('published_at IS NOT NULL' in pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure)) > 0, 'parent payment and receipt access requires published invoice');
SELECT ok(position('link.school_id = invoice.school_id' in pg_get_functiondef('public.school_can_view_invoice(uuid)'::regprocedure)) > 0, 'parent invoice links must match the invoice school');
SELECT ok(position('parent.school_id = payment.school_id' in pg_get_functiondef('public.school_can_view_payment(uuid)'::regprocedure)) > 0, 'parent receipt access must match the payment school');
SELECT ok(position('v_invoice.published_at IS NOT NULL' in pg_get_functiondef('public.school_notify_parent_payment_recorded()'::regprocedure)) > 0, 'payment receipt notifications wait until invoice publication');

SELECT * FROM finish();
ROLLBACK;

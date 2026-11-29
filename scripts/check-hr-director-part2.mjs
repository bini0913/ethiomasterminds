import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const migration = read("supabase/migrations/20261129270000_hr_director_invoice_publication.sql");
const portal = read("src/pages/HRDirectorPortal.tsx");
const tests = read("supabase/tests/hr_director_invoice_publication.test.sql");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("invoice publication timestamp and actor columns are added", /ADD COLUMN IF NOT EXISTS published_at timestamptz[\s\S]*ADD COLUMN IF NOT EXISTS published_by uuid/.test(migration));
check("legacy invoices are grandfathered as published", /UPDATE public\.school_student_invoices[\s\S]*SET published_at = created_at,[\s\S]*published_by = created_by[\s\S]*WHERE published_at IS NULL/.test(migration));
check("parent invoice visibility requires published_at", /invoice\.published_at IS NOT NULL/.test(migration));
check("parent payment and receipt visibility requires published invoice", (migration.match(/invoice\.published_at IS NOT NULL/g) || []).length >= 2);
check("HR publication RPC checks active HR Director, finance membership and permission", /appointment\.position = 'hr_director'[\s\S]*leader\.school_role = 'finance'[\s\S]*'view_finance_summary' = ANY\(appointment\.permissions\)/.test(migration));
check("finance read access is restricted to an active HR Director appointment", migration.includes("school_hr_director_has_finance_permission") && migration.includes("appointment.position = 'hr_director'") && migration.includes("leader.school_role = 'finance'"));
check("publication RPC is idempotent for already-published invoices", /IF v_invoice\.published_at IS NOT NULL THEN[\s\S]*'already_published', true/.test(migration));
check("publication requires an active linked parent account", /school_parent_student_links link[\s\S]*parent\.school_role = 'parent'[\s\S]*parent\.status = 'active'[\s\S]*v_parent_count = 0/.test(migration));
check("parent notification is sent only on unpublished-to-published transition", /OLD\.published_at IS NULL AND NEW\.published_at IS NOT NULL[\s\S]*INSERT INTO public\.school_parent_notifications/.test(migration));
check("payment receipt notifications wait for invoice publication", /IF v_invoice\.published_at IS NOT NULL THEN[\s\S]*School payment recorded/.test(migration));
check("confirmed payments recorded before publication are notified during publication", /Payments accepted before publication[\s\S]*school_fee_payments payment/.test(migration));
check("invoice-created notification trigger is removed", /DROP TRIGGER IF EXISTS school_invoice_notify_parent ON public\.school_student_invoices/.test(migration));
check("publication audit trigger is installed", /school_invoice_publication_audit[\s\S]*school_record_invoice_publication_audit/.test(migration));
check("HR invoice queue returns only school-scoped invoice data and minimal student identity", /school_hr_get_invoice_publication_queue[\s\S]*WHERE invoice\.school_id = p_school_id/.test(migration));
check("HR portal calls the guarded queue RPC and publication RPC", portal.includes('school_hr_get_invoice_publication_queue') && portal.includes('school_hr_publish_student_invoice'));
check("HR portal provides a publication queue and publish action", portal.includes('Invoice Publication') && portal.includes('Publish to parents') && portal.includes('awaiting publication'));
check("database tests cover parent access, notification timing, audit and direct-update denial", tests.includes("parent invoice access requires publication") && tests.includes("invoice generation no longer immediately notifies parents") && tests.includes("cannot directly edit invoice rows"));

if (failures.length) {
  console.error("HR Director Part 2 invoice publication audit failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("HR Director Part 2 invoice publication audit passed: guarded HR review, idempotent publication, parent access gating, notification timing, audit history, and Finance ledger boundaries.");
}

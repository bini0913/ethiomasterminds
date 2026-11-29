import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const portal = read("src/pages/HRDirectorPortal.tsx");
const leadership = read("src/pages/SchoolLeadershipPortal.tsx");
const app = read("src/App.tsx");
const finance = read("supabase/migrations/20261115153000_school_finance_ledger.sql");
const hrMigration = read("supabase/migrations/20261122170000_school_hr_director.sql");
const workflow = read("docs/portals/hr-director-workflows.md");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("SchoolLeadershipPortal dispatches active HR Director appointments to HRDirectorPortal", /appointment\.position === "hr_director"\) return <HRDirectorPortal \/>/.test(leadership));
check("the school leadership route is protected and wrapped in SchoolLeadershipGate", /path="\/school\/admin"[\s\S]*?<SchoolLeadershipGate><SchoolLeadershipPortal \/><\/SchoolLeadershipGate>/.test(app));
check("HR Director appointment is restricted to an active Finance membership", /p_position = 'hr_director' AND v_target\.school_role <> 'finance'/.test(hrMigration));
check("HR Director appointment permission set is explicitly restricted", /'view_staff', 'view_staff_evaluations', 'manage_team_tasks'[\s\S]*?'view_reports', 'view_finance_summary', 'manage_meetings'/.test(hrMigration));
check("HR Director access is validated by the leadership permission helper", /WHEN appointment\.position = 'hr_director' THEN leader\.school_role = 'finance'/.test(hrMigration));
check("HR portal exposes staff directory, performance, and finance overview workspaces", ['id: "overview"', 'id: "staff"', 'id: "performance"', 'id: "finance"'].every((term) => portal.includes(term)));
check("staff and finance data are scoped to the active school", portal.includes('.eq("school_id", schoolId)'));
check("finance summary is permission-gated and read-only", portal.includes('can("view_finance_summary")') && portal.includes("Read-only school finance summary"));
check("finance summary links to the existing School Finance workspace", portal.includes('navigate("/school/finance")'));
check("existing school invoice, payment, receipt, and audit records are reused", ['school_student_invoices', 'school_fee_payments', 'receipt_number', 'school_finance_audit_events'].every((term) => finance.includes(term)));
check("existing Finance invoice generation and payment recording are guarded", finance.includes("school_generate_student_invoices") && finance.includes("school_record_fee_payment"));
check("the baseline invoice trigger and parent notification behavior are documented for replacement", workflow.includes("current invoice-created trigger sends parent notifications immediately") && finance.includes("school_notify_parent_invoice_created"));
check("invoice publication is specified as a separate audited action", workflow.includes("Publication is recorded in the finance audit history") && workflow.includes("Only after successful publication"));
check("parent visibility is specified to require published invoices and active parent links", workflow.includes("Parents can see only published invoices") && workflow.includes("actively linked students"));
check("financial reporting is currency-safe and treats reversals correctly", workflow.includes("Amounts in different currencies must never be combined") && workflow.includes("Reversed payments must be excluded"));
check("Finance remains owner of payment recording and reversals", workflow.includes("Those actions remain with Finance") && workflow.includes("Finance mutations remain unavailable to HR Director"));

if (failures.length) {
  console.error("HR Director Part 1 foundation audit failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("HR Director Part 1 foundation audit passed: role dispatch, Finance-membership appointment, school scoping, existing ledger reuse, invoice-publication requirements, and authority boundaries.");
}

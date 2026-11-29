import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const portal = read("src/pages/NetworkSuperAdminPortal.tsx");
const migration = read("supabase/migrations/20261129250000_super_admin_school_onboarding_readiness.sql");
const tests = read("supabase/tests/super_admin_network_operations.test.sql");
const docs = read("docs/portals/super-admin-workflows.md");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("readiness is loaded alongside selected-school analytics", portal.includes("super_admin_get_school_onboarding_readiness") && portal.includes("Promise.all(["));
check("readiness errors have an independent retry path", portal.includes("readinessError") && portal.includes("onRetry={() => void loadAnalytics(analyticsSchoolId)}"));
check("the analytics workspace renders the onboarding readiness checklist", portal.includes("School onboarding readiness") && portal.includes("readiness.checks"));
check("readiness is clearly read-only and leaves setup with the School Manager", portal.includes("read-only network oversight; setup changes remain in the school portal"));
check("the UI displays an explicit core-ready or setup-needed state", portal.includes("Core setup ready") && portal.includes("Setup needs attention"));

check("the readiness RPC independently requires Super Admin", migration.includes("IF NOT public._is_super_admin()"));
check("the readiness RPC checks network ownership server-side", migration.includes("s.network_id = public.school_network_id()"));
check("the readiness RPC rejects unknown or out-of-network schools", migration.includes("School is outside the current network"));
check("the readiness RPC measures Manager, academic year, sections, subjects, and teachers", ["school_memberships", "school_academic_years", "school_sections", "school_subjects", "active_teacher_count"].every((term) => migration.includes(term)));
check("current-year sections and subjects are filtered to the school's current year", migration.includes("ay.is_current = true") && migration.includes("subject.active = true"));
check("leadership coverage is counted only for currently active appointments", migration.includes("appointment.status = 'active'") && migration.includes("appointment.start_date <= current_date") && migration.includes("appointment.end_date >= current_date"));
check("core readiness requires a Manager, exactly one current year, sections, subjects, and teachers", migration.includes("v_manager_count > 0") && migration.includes("v_current_year_count = 1") && migration.includes("v_section_count > 0") && migration.includes("v_subject_count > 0") && migration.includes("v_teacher_count > 0"));
check("the RPC returns aggregate checklist items without individual records", migration.includes("'checks', jsonb_build_array") && !/SELECT[^;]*(student_name|student_id|marks|private_note)/i.test(migration));
check("the RPC is unavailable to anon and granted to authenticated users only", migration.includes("FROM PUBLIC, anon") && migration.includes("TO authenticated"));
check("SQL tests assert readiness role and network guards", tests.includes("school onboarding readiness requires Super Admin") && tests.includes("school onboarding readiness rejects out-of-network schools"));
check("SQL tests assert no student records or marks are exposed", tests.includes("without student records or marks"));
check("the workflow documentation describes the readiness checklist and ownership", docs.includes("## 7. School onboarding readiness") && docs.includes("The School Manager remains responsible for making setup changes"));

if (failures.length) {
  console.error("Super Admin Part 2 school readiness audit failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Super Admin Part 2 school onboarding readiness audit passed: UI, network-scoped RPC, setup checks, privacy, and ownership boundaries.");
}

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const portal = read("src/pages/NetworkSuperAdminPortal.tsx");
const migration = read("supabase/migrations/20261129260000_super_admin_network_school_readiness.sql");
const tests = read("supabase/tests/super_admin_network_operations.test.sql");
const docs = read("docs/portals/super-admin-workflows.md");
const workflow = read(".github/workflows/portal-reliability-tests.yml");
const migrationSql = migration.replace(/--[^\\n]*/g, "").replace(/\\/\\*[\\s\\S]*?\\*\\//g, "");
const failures = [];
const check = (label, condition) => { if (!condition) failures.push(label); };

check("the network readiness workspace is available in Super Admin navigation", portal.includes('key: "readiness"') && portal.includes('tab === "readiness"'));
check("the workspace loads the network-scoped readiness RPC", portal.includes("super_admin_get_network_school_readiness") && portal.includes("loadNetworkReadiness"));
check("network readiness has loading, error, and retry states", portal.includes("networkReadinessLoading") && portal.includes("networkReadinessError") && portal.includes("onRetry={() => void loadNetworkReadiness()}"));
check("the workspace displays school readiness counts and supports state filtering", portal.includes("readinessStatusFilter") && portal.includes("active_teacher_count") && portal.includes("current_section_count"));
check("the workspace exports a network readiness CSV", portal.includes("master-minds-network-school-readiness.csv"));
check("the readiness UI states the core criteria and informational leadership boundary", portal.includes("exactly one current academic year") && portal.includes("Leadership coverage is informational"));
check("the RPC independently requires Super Admin", migration.includes("IF NOT public._is_super_admin()"));
check("the RPC is restricted to the assigned network", migration.includes("s.network_id = public.school_network_id()"));
check("the RPC returns only aggregate school setup fields", migrationSql.includes("RETURNS TABLE") && migrationSql.includes("active_leadership_appointment_count") && !/student_name|student_id|marks|private_note/i.test(migrationSql));
check("the RPC uses the same core-ready criteria as selected-school readiness", ["manager_count > 0", "current_year_count = 1", "section_count > 0", "subject_count > 0", "teacher_count > 0"].every((term) => migration.includes(term)));
check("the RPC is not executable by anon", migration.includes("FROM PUBLIC, anon") && migration.includes("TO authenticated"));
check("SQL tests cover RPC existence, grants, role, network scope, and privacy", tests.includes("network-wide school readiness RPC exists") && tests.includes("network readiness requires Super Admin") && tests.includes("network readiness is scoped to the assigned network") && tests.includes("without student identities or marks"));
check("the portal reliability workflow runs the Part 3 contract audit", workflow.includes("check:super-admin-part3"));
check("the workflow documentation describes network readiness and School Manager ownership", docs.includes("## 8. Network-wide school readiness") && docs.includes("School Managers own all setup changes"));

if (failures.length) {
  console.error("Super Admin Part 3 network readiness audit failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log("Super Admin Part 3 network-wide school readiness audit passed: UI, aggregate RPC, network scope, privacy, tests, and ownership boundaries.");
}

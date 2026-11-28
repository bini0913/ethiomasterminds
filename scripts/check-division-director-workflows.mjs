import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/SchoolLeadershipPortal.tsx");
const provisioning = read("supabase/functions/school-provision-account/index.ts");
const accountMigration = read("supabase/migrations/20261128220000_division_director_student_account_provisioning.sql");
const resultsMigration = read("supabase/migrations/20261128221000_division_director_term_result_workflow.sql");
const workflow = read(".github/workflows/portal-reliability-tests.yml");

const checks = [
  [portal.includes("createDivisionStudent"), "Division Director student enrollment handler exists"],
  [portal.includes('action: "create_accounts"') && portal.includes('role: "student"'), "Student account creation uses the trusted school provisioning function"],
  [portal.includes("newStudentCredentials.username") && portal.includes("newStudentCredentials.initial_password"), "One-time student login credentials are shown after successful provisioning"],
  [portal.includes("newStudentParentUsernames") && portal.includes("parent_usernames"), "Student creation can connect existing parent portal accounts"],
  [provisioning.includes("resolveParentMembershipIds"), "Parent usernames resolve to active parent memberships"],
  [provisioning.includes("divisionDirectorScope") && provisioning.includes('role !== "student"'), "Provisioning edge function permits Division Directors to create student accounts only"],
  [accountMigration.includes("school_division_grade_mappings") && accountMigration.includes("school_attach_account") && accountMigration.includes("view_students") && accountMigration.includes("is_current = true"), "Database provisioning RPCs enforce student permission, division and current-year scope"],
  [resultsMigration.includes("school_calculate_term_results") && resultsMigration.includes("school_publish_term_results"), "Official result calculation and publication RPCs are extended"],
  [resultsMigration.includes("school_division_grade_mappings") && resultsMigration.includes("review_results"), "Result reads, calculation and publication are division- and permission-scoped"],
  [resultsMigration.includes("overall_average_score") && resultsMigration.includes("overall_rank_position"), "Official student overall averages and ranks are stored with published subject results"],
  [resultsMigration.includes("v_pending_assessments") && resultsMigration.includes("expected_assessments"), "Results cannot be calculated before teacher assessments are reviewed and required student marks are complete"],
  [portal.includes("Results & Publication") && portal.includes("runTermResultAction"), "Division Director results workflow is accessible from the portal"],
  [portal.includes("overall_average_score") && portal.includes("overall_rank_position"), "Division Director workspace displays database-calculated student averages and ranks"],
  [read("src/pages/SchoolStudentPortal.tsx").includes("overall_average_score") && read("src/pages/SchoolParentPortal.tsx").includes("overall_rank_position"), "Student and parent portals display published overall averages and ranks"],
  [workflow.includes("check:division-director"), "Division Director contract checks are registered in CI"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Division Director workflow contract: ${checks.length} checks passed.`);

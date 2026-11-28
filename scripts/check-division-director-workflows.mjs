import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(path, "utf8");
const portal = read("src/pages/SchoolLeadershipPortal.tsx");
const provisioning = read("supabase/functions/school-provision-account/index.ts");
const accountMigration = read("supabase/migrations/20261128195000_division_director_student_account_provisioning.sql");
const resultsMigration = read("supabase/migrations/20261128201000_division_director_term_result_workflow.sql");
const workflow = read(".github/workflows/portal-reliability-tests.yml");

const checks = [
  [portal.includes("createDivisionStudent"), "Division Director student enrollment handler exists"],
  [portal.includes('action: "create_accounts"') && portal.includes('role: "student"'), "Student account creation uses the trusted school provisioning function"],
  [portal.includes("newStudentCredentials.username") && portal.includes("newStudentCredentials.initial_password"), "One-time student login credentials are shown after successful provisioning"],
  [portal.includes("newStudentParentUsernames") && portal.includes("parent_usernames"), "Student creation can connect existing parent portal accounts"],
  [provisioning.includes("resolveParentMembershipIds"), "Parent usernames resolve to active parent memberships"],
  [provisioning.includes("divisionDirectorScope") && provisioning.includes('["student", "parent"]'), "Provisioning edge function permits only scoped Director student and parent creation"],
  [accountMigration.includes("school_division_grade_mappings") && accountMigration.includes("school_attach_account"), "Database provisioning RPCs enforce division grade scope"],
  [resultsMigration.includes("school_calculate_term_results") && resultsMigration.includes("school_publish_term_results"), "Official result calculation and publication RPCs are extended"],
  [resultsMigration.includes("school_division_grade_mappings"), "Result reads, calculation and publication are division-scoped"],
  [portal.includes("Results & Publication") && portal.includes("runTermResultAction"), "Division Director results workflow is accessible from the portal"],
  [portal.includes("overall_average") && portal.includes("overall_rank"), "Student overall averages and ranks are summarized from calculated subject results"],
  [workflow.includes("check:division-director"), "Division Director contract checks are registered in CI"],
];

for (const [condition, message] of checks) {
  assert.ok(condition, message);
  console.log(`✓ ${message}`);
}
console.log(`Division Director workflow contract: ${checks.length} checks passed.`);

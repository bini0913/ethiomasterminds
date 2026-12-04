import fs from "node:fs";

const spec = fs.readFileSync("tests/e2e/school-teacher-workflows.spec.ts", "utf8");
const seed = fs.readFileSync("supabase/ci/portal_reliability_seed.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const identities = [
  "ci-teacher@masterminds.test",
  "ci-unassigned-teacher@masterminds.test",
  "ci-suspended-teacher@masterminds.test",
  "ci-cross-school-teacher@masterminds.test",
];
const checks = [
  ["CI seed provisions every distinct authorization identity", identities.every((email) => seed.includes(email))],
  ["CI seed includes a separate school tenant and section", seed.includes("CITEST02") && seed.includes("v_other_section_id")],
  ["Suspended fixture retains an assignment but is not active", seed.includes("v_suspended_membership") && seed.includes("status = 'suspended'")],
  ["Cross-school fixture has its own school assignment", seed.includes("v_other_school_id") && seed.includes("v_cross_school_membership")],
  ["Identity E2E signs in independently as each teacher", identities.every((email) => spec.includes(email)) && spec.includes("authenticateTeacherClient")],
  ["Identity E2E verifies assignment and student roster visibility", spec.includes("school_teacher_assignments") && spec.includes("school_memberships") && spec.includes("target student roster visibility")],
  ["Identity E2E exercises the guarded atomic quiz-authoring RPC", spec.includes('rpc("school_teacher_create_and_submit_quiz"') && spec.includes("must not create a quiz")],
  ["Responsive School Teacher suite is explicitly executed in CI", workflow.includes("npx playwright test tests/e2e/school-teacher-workflows.spec.ts --project=desktop-chromium --project=mobile-chromium")],
  ["Part 12 checker is registered in package scripts", packageJson.scripts["check:school-teacher-part12"] === "node scripts/check-school-teacher-part12.mjs"],
  ["Part 12 checker runs in signed-in portal CI", workflow.includes("check:school-teacher-part12")],
  ["Documentation states the identity-matrix scope and remaining gaps", docs.includes("Part 12 — identity-level authorization verification") && docs.includes("not a claim that every School Teacher mutation")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 12 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else {
  console.log("\nSchool Teacher Part 12 identity-security contract passed.");
}

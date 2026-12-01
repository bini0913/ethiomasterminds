import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

const checks = [
  ["Dashboard sections remain assignment-derived", portal.includes("assignedSectionIds") && portal.includes("assignedStudents") && portal.includes("Your teaching assignments")],
  ["Dashboard assessment action count includes draft and rejected states", portal.includes('assessments.filter((item) => ["draft", "rejected"].includes(item.status))') && portal.includes("Assessment drafts and returned work")],
  ["Dashboard homework action count includes actionable workflow states", portal.includes('homework.filter((item) => ["draft", "rejected", "pending"].includes(item.status))') && portal.includes("Homework workflow")],
  ["Dashboard student grading queue derives from loaded submissions", portal.includes("submissionsNeedingGrading") && portal.includes("Student work to grade")],
  ["Dashboard overdue and due-soon task indicators use assigned task records", portal.includes("overdueTasks") && portal.includes("dueSoonTasks") && portal.includes("Tasks due soon")],
  ["Dashboard behavior follow-up remains homeroom scoped", portal.includes("behaviorReportsForReview") && portal.includes("Student support")],
  ["Dashboard action cards navigate to existing teacher workflows", portal.includes("onClick={() => setPage(item.page)}")],
  ["Dashboard assignment table includes section, subject/role and student counts", portal.includes("Your teaching assignments") && portal.includes("Students") && portal.includes("assignment.assignment_kind")],
  ["Dashboard task list is membership-assigned and excludes closed tasks", portal.includes('assigned_to_membership_id", activeMembership.id') && portal.includes('["verified", "cancelled", "completed"].includes(task.status)')],
  ["Part 2 checker script is registered in package scripts", packageJson.scripts["check:school-teacher-part2"] === "node scripts/check-school-teacher-part2.mjs"],
  ["Part 2 checker is wired into portal reliability CI", workflow.includes("check:school-teacher-part2")],
  ["Roadmap documents Part 2 dashboard action indicators", docs.includes("Part 2 — dashboard and teaching workspace")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 2 dashboard contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 2 dashboard contract passed.");

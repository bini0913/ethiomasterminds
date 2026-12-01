import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const studentPortal = fs.readFileSync("src/pages/SchoolStudentPortal.tsx", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261201230000_school_teacher_homework_lifecycle.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_homework_part5.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Homework creation uses atomic server RPC", portal.includes("school_teacher_create_submit_homework") && !portal.includes('db.from("school_homework_assignments").insert')],
  ["Teacher can edit and resubmit draft or rejected work", portal.includes("school_teacher_update_submit_homework") && portal.includes("Edit & resubmit") && portal.includes("Resubmit updated homework")],
  ["UI validates assigned subject and homework text/points", portal.includes("assignment.assignment_kind === \"subject\" && assignment.subject_name === homeworkSubject") && portal.includes("homeworkInstructions.trim().length > 8000") && portal.includes("totalPoints > 10000")],
  ["Maximum score is persisted and shown in teacher workflow", portal.includes("total_points") && portal.includes("Maximum points") && portal.includes("Max: {item.total_points")],
  ["Backend create RPC binds authenticated teacher to assigned subject/section", migration.includes("membership.user_id = auth.uid()") && migration.includes("assignment.assignment_kind = 'subject'") && migration.includes("Active assigned subject teacher required")],
  ["Backend edit RPC only permits draft or rejected assignments", migration.includes("v_homework.status NOT IN ('draft','rejected')") && migration.includes("app.school_homework_edit")],
  ["Backend resubmission resets review feedback and moves pending", migration.includes("status='pending', review_feedback=NULL")],
  ["Grading and grade corrections use audited RPC with assignment maximum", portal.includes("school_teacher_grade_homework") && migration.includes("Grade must be between 0 and") && migration.includes("v_homework.total_points") && migration.includes("school_homework_grade_history") && migration.includes("app.school_homework_grade")],
  ["Backend submission trigger validates score and feedback bounds", migration.includes("NEW.grade > v_homework.total_points") && migration.includes("length(NEW.feedback)>5000")],
  ["Student response fields remain teacher-immutable", migration.includes("Teachers can grade submissions but cannot edit student responses")],
  ["Student upload UI supports private attachment submission and signed viewing", studentPortal.includes("school-homework-attachments") && studentPortal.includes("createSignedUrl") && studentPortal.includes("crypto.randomUUID") && studentPortal.includes("10 * 1024 * 1024")],
  ["Teacher UI downloads attachments through short-lived signed URL", portal.includes("school-homework-attachments") && portal.includes("createSignedUrl(path, 60)") && portal.includes("Open private student attachment")],
  ["Storage bucket private with scoped read/upload/delete policies and linked-file reads", migration.includes("public=false") && migration.includes("School homework attachment read scoped") && migration.includes("School students upload own homework attachments") && migration.includes("School students delete unreferenced own homework attachments") && migration.includes("linked_submission.attachment_path=name")],
  ["Homework Part 5 database test asserts RPC privileges, guardrails and grade audit", test.includes("authenticated can use atomic homework create/submit RPC") && test.includes("grading RPC enforces assignment maximum") && test.includes("grade history audit table exists") && test.includes("authenticated cannot alter grade history directly")],
  ["Part 5 contract script is registered", packageJson.scripts["check:school-teacher-part5"] === "node scripts/check-school-teacher-part5.mjs"],
  ["Part 5 contract is included in portal reliability CI", workflow.includes("check:school-teacher-part5")],
  ["Teacher workflow roadmap documents Part 5 lifecycle", docs.includes("Part 5 — homework") && docs.includes("atomic server-side creation and resubmission")],
];
const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 5 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 5 homework contract passed.");

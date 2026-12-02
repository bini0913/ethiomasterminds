import fs from "node:fs";

const portal = fs.readFileSync("src/pages/SchoolTeacherPortal.tsx", "utf8");
const library = fs.readFileSync("src/lib/libraryApi.ts", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261202210000_school_teacher_resources_part8.sql", "utf8");
const test = fs.readFileSync("supabase/tests/school_teacher_resources_part8.test.sql", "utf8");
const workflow = fs.readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));
const docs = fs.readFileSync("docs/portals/school-teacher-workflows.md", "utf8");

const checks = [
  ["Resource list is scoped to the active school and RLS-visible resources", portal.includes('db.from("library_books")') && portal.includes('.eq("school_id", schoolId)') && portal.includes('status !== "approved" && book.uploader_id !== user?.id')],
  ["Upload remains routed through the guarded school submission workflow", portal.includes("schoolSubmission: { schoolId: schoolId!, sectionId: section.id }") && library.includes("school_submit_library_book")],
  ["Upload subject must be assigned in the selected section", portal.includes("assignmentsForSection(section.id).some")],
  ["PDF preview uses a short-lived signed URL", portal.includes("getPdfPublicUrl(book.pdf_path)") && library.includes("createSignedUrl(normalizedPath, 3600)")],
  ["PDF download uses the existing permission-checked library helper", portal.includes("downloadBookPdf(book.pdf_path") && library.includes('storage.from("library-files").download(normalizedPath)')],
  ["Rejected resources can be corrected and resubmitted", portal.includes("editRejectedBook") && portal.includes('book.uploader_id !== user?.id') && portal.includes("school_teacher_resubmit_library_book") && portal.includes("updateBook(editingBookId")],
  ["Teacher resource resubmission requires the guarded existing ownership helper", migration.includes("school_can_manage_library_book(p_book_id)") && migration.includes("school_review_status NOT IN ('draft', 'rejected')")],
  ["Resubmission returns both book and upload moderation state to pending", migration.includes("UPDATE public.library_books") && migration.includes("UPDATE public.book_uploads") && migration.includes("school_review_status = 'pending'")],
  ["Resubmission uses the existing guarded transition and preserves school assignment", migration.includes("app.school_book_transition") && migration.includes("school_teacher_membership_id = v_book.school_teacher_membership_id")],
  ["Resubmission RPC is authenticated-only", migration.includes("REVOKE ALL ON FUNCTION public.school_teacher_resubmit_library_book(uuid) FROM PUBLIC, anon") && migration.includes("GRANT EXECUTE ON FUNCTION public.school_teacher_resubmit_library_book(uuid) TO authenticated")],
  ["PgTAP covers RPC privilege, security definer and resubmission constraints", test.includes("plan(9)") && test.includes("security definer transaction") && test.includes("active assigned teacher")],
  ["Part 8 contract is registered in package scripts", packageJson.scripts["check:school-teacher-part8"] === "node scripts/check-school-teacher-part8.mjs"],
  ["Part 8 contract is included in portal reliability CI", workflow.includes("check:school-teacher-part8")],
  ["Teacher resource workflow and remaining verification are documented", docs.includes("Part 8 — resources and library") && docs.includes("approved resource visibility for enrolled students")],
];

const failures = checks.filter(([, ok]) => !ok).map(([name]) => name);
for (const [name, ok] of checks) console.log((ok ? "PASS " : "FAIL ") + name);
if (failures.length) {
  console.error("\nSchool Teacher Part 8 contract failed:\n- " + failures.join("\n- "));
  process.exitCode = 1;
} else console.log("\nSchool Teacher Part 8 resources and library contract passed.");

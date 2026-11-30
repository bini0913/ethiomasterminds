import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const migration = read("../supabase/migrations/20261130110000_learn_curriculum_foundation.sql");
const learn = read("../src/pages/LearnPage.tsx");

for (const table of ["learn_curricula", "learn_units", "learn_topics", "learn_lessons", "learn_content_reviews", "learn_content_revisions"]) {
  assert.ok(migration.includes(`CREATE TABLE public.${table}`), `Missing ${table} table`);
  assert.ok(migration.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`), `RLS must be enabled for ${table}`);
}
for (const status of ["draft", "in_review", "approved", "published", "archived"]) {
  assert.ok(migration.includes(status), `Missing workflow state ${status}`);
}
assert.ok(migration.includes("source_verification = 'verified'"), "Published units must require verified sources");
assert.ok(migration.includes("learn_record_content_revision"), "Content edits must be versioned");
assert.ok(migration.includes("Authors cannot review their own content"), "Authors must not self-approve content");
assert.ok(migration.includes("A teacher approval for the current version is required"), "Publishing must require teacher approval");
assert.ok(migration.includes("Only an administrator can verify a curriculum source"), "Source verification must be restricted");
assert.ok(migration.includes("public.has_role(auth.uid(), 'teacher'::public.app_role)"), "Teacher authoring permissions must be role-gated");
assert.ok(migration.includes("learn_revisions_admin_read"), "Revision history must be restricted");
assert.ok(migration.includes("learn_units_reviewer_read"), "Teacher reviewers must be able to inspect submitted units");
assert.ok(learn.includes('db.from("learn_curricula")'), "Learn must resolve the student's published curriculum");
assert.ok(learn.includes('db.from("learn_units")'), "Learn must load published curriculum units");
assert.ok(learn.includes('db.from("learn_topics")') || learn.includes("topics:learn_topics"), "Unit overview must load its published topics");
assert.ok(learn.includes("Unit overview"), "Learn must provide a unit overview");
assert.ok(learn.includes("This overview does not mark the unit as completed or mastered"), "Opening an overview must not grant mastery");
assert.ok(learn.includes("upper_student_topic_progress"), "Existing practice history must remain available");

console.log("Learn curriculum foundation checks passed.");

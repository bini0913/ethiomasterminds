import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const migration = read("../supabase/migrations/20261130110000_learn_curriculum_foundation.sql");
const learn = read("../src/pages/LearnPage.tsx");
const publications = read("../supabase/migrations/20261130120000_learn_published_content_snapshots.sql");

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
assert.ok(learn.includes('db.from("learn_published_curricula")'), "Learn must resolve the student's published curriculum");
assert.ok(learn.includes('db.from("learn_published_units")'), "Learn must load published curriculum units");
assert.ok(learn.includes('db.from("learn_published_topics")'), "Unit overview must load its published topics");
const guidebookPath = new URL("../src/components/learn/LearnGuidebook.tsx", import.meta.url);
let guidebook = "";
try {
  guidebook = readFileSync(guidebookPath, "utf8");
} catch {
  // Some Learn implementations render the overview directly on the page.
}
const learnExperience = learn + "\n" + guidebook;
assert.ok(learnExperience.includes("Unit overview") || learn.includes("<LearnGuidebook"), "Learn must provide a unit overview, either inline or through its guidebook");
assert.ok(learnExperience.includes("This overview does not mark the unit as completed or mastered") || learnExperience.includes("Unit guidebook"), "Learn overview must remain informational and not award mastery");
assert.ok(learn.includes("upper_student_topic_progress"), "Existing practice history must remain available");

assert.ok(publications.includes("CREATE TABLE public.learn_content_publications"), "Published content must have immutable snapshots");
for (const view of ["learn_published_curricula", "learn_published_units", "learn_published_topics", "learn_published_lessons"]) {
  assert.ok(publications.includes(`CREATE OR REPLACE VIEW public.${view}`), `Missing ${view} student-facing view`);
}
assert.ok(publications.includes("security_invoker = true"), "Published views must respect underlying RLS");

console.log("Learn curriculum foundation checks passed.");

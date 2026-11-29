import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../src/App.tsx");
const learn = read("../src/pages/LearnPage.tsx");
const sidebar = read("../src/components/upper-tier/UpperTierSidebar.tsx");
const dock = read("../src/components/upper-tier/UpperTierMobileDock.tsx");
const dashboard = read("../src/components/dashboard/UpperTierHome.tsx");

assert.match(app, /<Route path="\\/learn" element={<ProtectedRoute allowedRoles=\{\["student"\]\}><LearnPage \/><\/ProtectedRoute>} \/>/, "Learn route must be student-protected");
assert.match(sidebar, /label: "Learn", to: "\/learn"/, "Desktop navigation must link to Learn");
assert.match(dock, /label:"Learn",to:"\/learn"/, "Mobile navigation must link to Learn");
assert.match(dashboard, /to="\/learn"/, "Dashboard must provide a Learn entry point");
assert.match(learn, /upper_student_topic_progress/, "Learn must read the existing upper-tier progress source");
assert.match(learn, /Verified curriculum units, structured lessons/, "Learn must explain the current content boundary");
assert.doesNotMatch(learn, /questions_attempted\s*>=\s*5|accuracy_percentage\)\s*>=\s*80/, "Learn must not reuse the legacy single-threshold mastery rule");

console.log("Learn foundation checks passed.");

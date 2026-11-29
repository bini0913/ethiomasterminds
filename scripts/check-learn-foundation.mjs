import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const app = read("../src/App.tsx");
const learn = read("../src/pages/LearnPage.tsx");
const sidebar = read("../src/components/upper-tier/UpperTierSidebar.tsx");
const dock = read("../src/components/upper-tier/UpperTierMobileDock.tsx");
const dashboard = read("../src/components/dashboard/UpperTierHome.tsx");

assert.ok(app.includes('<Route path="/learn" element={<ProtectedRoute allowedRoles={["student"]}><LearnPage /></ProtectedRoute>} />'), "Learn route must be student-protected");
assert.ok(sidebar.includes('label: "Learn", to: "/learn"'), "Desktop navigation must link to Learn");
assert.ok(dock.includes('label:"Learn",to:"/learn"'), "Mobile navigation must link to Learn");
assert.ok(dashboard.includes('to="/learn"'), "Dashboard must provide a Learn entry point");
assert.ok(learn.includes("upper_student_topic_progress"), "Learn must read the existing upper-tier progress source");
assert.ok(learn.includes("Verified curriculum units, structured lessons"), "Learn must explain the current content boundary");
assert.ok(!learn.includes("questions_attempted >= 5"), "Learn must not reuse the legacy single-threshold mastery rule");

console.log("Learn foundation checks passed.");

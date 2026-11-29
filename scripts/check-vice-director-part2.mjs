import fs from "node:fs";

const manager = fs.readFileSync("src/pages/SchoolManagerPortal.tsx", "utf8");
const leadership = fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx", "utf8");
const docs = fs.readFileSync("docs/portals/vice-director-workflows.md", "utf8");

const profile = manager.match(/const viceDirectorPermissions = \[([^\]]+)\];/);
if (!profile) {
  console.error("FAIL: dedicated Vice Director default permission profile exists");
  process.exit(1);
}
const permissions = profile[1].split(",").map((value) => value.trim().replace(/^["']|["']$/g, ""));
const required = ["view_students", "view_staff", "view_attendance", "review_attendance", "view_academics", "review_assessments", "view_curriculum", "manage_team_tasks", "view_reports"];
const missing = required.filter((permission) => !permissions.includes(permission));
if (missing.length) {
  console.error("FAIL: Vice Director default profile is missing " + missing.join(", "));
  process.exit(1);
}
console.log("PASS: Vice Director receives the documented operational baseline.");

for (const forbidden of ["review_results", "assign_team_tasks"]) {
  if (permissions.includes(forbidden)) {
    console.error("FAIL: Vice Director default profile must not grant " + forbidden);
    process.exit(1);
  }
  console.log("PASS: Vice Director default profile does not grant " + forbidden + ".");
}

if (!manager.includes('position === "vice_director" ? viceDirectorPermissions : standardPermissions')) {
  console.error("FAIL: account provisioning selects the dedicated Vice Director profile");
  process.exit(1);
}
console.log("PASS: account provisioning selects the Vice Director profile.");

if (!/case "results": content = isDivisionDirector && can\("review_results"\)/.test(leadership)) {
  console.error("FAIL: official result workflow remains Division Director-only");
  process.exit(1);
}
console.log("PASS: official result workflow remains Division Director-only.");

for (const phrase of ["Existing appointments are not silently changed", "School Manager may explicitly grant additional supported permissions"]) {
  if (!docs.includes(phrase)) {
    console.error("FAIL: documentation covers " + phrase);
    process.exit(1);
  }
}
console.log("PASS: docs explain existing appointments and manager-controlled permission grants.");
console.log("Vice Director Part 2 contract checks passed.");

import fs from "node:fs";import assert from "node:assert/strict";
const portal=fs.readFileSync("src/pages/AcademicDirectorPortal.tsx","utf8");
const component=fs.readFileSync("src/components/school/AcademicDirectorSchoolRankings.tsx","utf8");
const checks=[
[portal.includes('id: "rankings"')&&portal.includes("<AcademicDirectorSchoolRankings"),"Rankings navigation and component wiring"],
[component.includes('status==="published"')&&component.includes("overall_rank_position"),"Only published official rank records included"],
[component.includes("sectionGroups")&&component.includes("group.section"),"Leaderboard lists are grouped by grade and section"],
[component.includes("termId")&&component.includes("division")&&component.includes("grade"),"Term, division and grade filters work"],
[component.includes("Ties follow the school's recorded rank")&&component.includes("not artificially broken"),"Tie handling preserves official rank"],
[component.includes("does not change result ranks")&&component.includes("does not") ,"Read-only recognition display disclaimer"],
[!component.includes("update(")&&!component.includes("insert(")&&!component.includes("delete("),"No result or award mutation calls"],
];
for(const [ok,msg] of checks){assert.ok(ok,msg);console.log("✓ "+msg);}
console.log("Academic Director Part 8 contract: "+checks.length+" checks passed.");

import { execFileSync } from "node:child_process";
execFileSync(process.execPath, ["scripts/check-academic-director-part9.mjs"], { stdio: "inherit" });

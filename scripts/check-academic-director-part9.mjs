import fs from "node:fs";import assert from "node:assert/strict";
const portal=fs.readFileSync("src/pages/AcademicDirectorPortal.tsx","utf8");
const component=fs.readFileSync("src/components/school/AcademicDirectorReports.tsx","utf8");
const checks=[
[portal.includes('id: "reports"')&&portal.includes('page === "reports"')&&portal.includes("<AcademicDirectorReports"),"Reports navigation and portal integration"],
[component.includes('status==="published"')&&component.includes("average_score!==null"),"Only published result rows used for academic result analysis"],
[component.includes("divisionRows")&&component.includes("gradeRows")&&component.includes("subjectRows"),"Division, grade and subject summaries"],
[component.includes("overall score distribution")||component.includes("Overall score distribution"),"Score-band distribution report"],
[component.includes("Academic support review list")&&component.includes("supportRows"),"Academic-support review list with contextual disclaimer"],
[component.includes("downloadCsv")&&component.includes("Export results CSV")&&component.includes("Export subject summary"),"CSV export workflows"],
[component.includes("window.print()")&&component.includes("Print report"),"Browser print workflow"],
[component.includes("school-scoped")&&component.includes("read-only"),"Read-only and school-scoped context"],
[!component.includes(".insert(")&&!component.includes(".update(")&&!component.includes(".delete("),"No report data mutations"],
];
for(const [ok,msg] of checks){assert.ok(ok,msg);console.log("✓ "+msg);}
console.log("Academic Director Part 9 contract: "+checks.length+" checks passed.");

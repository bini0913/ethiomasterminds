import fs from "node:fs";
const portal=fs.readFileSync("src/pages/SchoolLeadershipPortal.tsx","utf8");
const workspace=fs.readFileSync("src/components/school/ViceDirectorWorkspaces.tsx","utf8");
const docs=fs.readFileSync("docs/portals/vice-director-workflows.md","utf8");
const checks=[
 ["Part 8 staff oversight is nav and route permission gated",portal.includes('id: "staff_oversight"')&&portal.includes('case "staff_oversight"')&&portal.includes('isViceDirector && can("view_staff")')],
 ["Staff oversight filters assignments to returned section IDs",workspace.includes("sectionIds.has(a.section_id)")&&workspace.includes("ViceDirectorStaffOversight")],
 ["Staff oversight is read-only and avoids lifecycle mutations",workspace.includes("Staff accounts, hiring, role changes and assignment edits remain with authorized leadership")&&!workspace.includes("school_memberships")],
 ["Part 9 academic monitoring is nav and route permission gated",portal.includes('id: "academic_monitoring"')&&portal.includes('case "academic_monitoring"')&&portal.includes('can("view_academics") || can("review_assessments")')],
 ["Academic records filtered to scoped sections",workspace.includes("assessments.filter(a=>sectionIds.has(a.section_id))")&&workspace.includes("homework.filter(h=>sectionIds.has(h.section_id))")],
 ["Review counts hidden without explicit review permission",workspace.includes('canReview?submitted.length:"—"')&&workspace.includes('canReview?v.pending:"—"')],
 ["Academic monitoring is explicitly read-only for official results",(() => { const academic=workspace.slice(workspace.indexOf("export function ViceDirectorAcademicMonitoring")); return academic.includes("does not edit assessment records, student marks, calculated averages, ranks, official results or publication status") && !["supabase.rpc(",".insert(",".update(",".upsert(",".delete("].some(token=>academic.includes(token)); })()],
 ["Docs Parts 8 and 9",docs.includes("Part 8 — staff oversight")&&docs.includes("Part 9 — academic monitoring")],
];
for(const [name,ok] of checks){console.log((ok?"PASS ":"FAIL ")+name);if(!ok)process.exitCode=1;}

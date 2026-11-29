import { readFileSync } from "node:fs";

const hr = readFileSync("src/pages/HRDirectorPortal.tsx", "utf8");
const workspace = readFileSync("src/components/school/HRDirectorCompletionWorkspace.tsx", "utf8");
const docs = readFileSync("docs/portals/hr-director-workflows.md", "utf8");
const workflow = readFileSync(".github/workflows/portal-reliability-tests.yml", "utf8");
const failures = [];
const check = (label, ok) => { if (!ok) failures.push(label); };

check("final insights workspace is integrated into the HR Director portal", hr.includes('id: "insights"') && hr.includes('page === "insights"') && hr.includes('<HRDirectorCompletionWorkspace mode="insights"'));
check("employment and compliance workspace is integrated", hr.includes('id: "compliance"') && hr.includes('page === "compliance"') && hr.includes('<HRDirectorCompletionWorkspace mode="compliance"'));
check("attendance history is school-scoped and permission-gated", hr.includes('if (can("manage_staff_attendance"))') && hr.includes('requests.attendanceHistory = (async () => {') && hr.includes('.range(from, from + pageSize - 1)') && hr.includes('.eq("school_id", schoolId)') && hr.includes('.gte("attendance_date", attendanceHistoryFrom)'));
check("HR audit history is permission-gated and school-scoped", hr.includes('if (can("manage_staff_attendance") || can("review_staff_leave") || can("manage_staff_documents"))') && hr.includes('requests.hrAuditEvents = db.from("school_staff_hr_audit_events")') && hr.includes('.eq("school_id", schoolId)'));
check("audit UI requests only non-sensitive event metadata", hr.includes('.select("id,actor_membership_id,subject_membership_id,event_type,record_id,created_at")') && !hr.includes('.select("id,actor_membership_id,subject_membership_id,event_type,record_id,old_data,new_data,created_at")'));
check("workforce insights use real attendance, leave and evaluation records", workspace.includes("recentAttendance") && workspace.includes("pendingLeave") && workspace.includes("averageRating"));
check("low evaluation ratings are presented as human follow-up signals", workspace.includes("Number(item.rating) <= 2") && workspace.includes("do not automatically change employment status"));
check("employment document lifecycle derives from registered metadata", workspace.includes('document_type === "employment_contract"') && workspace.includes('document_type === "appointment_letter"') && workspace.includes("expiry_date"));
check("missing employment documents are informational record-coverage gaps", workspace.includes("not a legal finding") && workspace.includes("does not hire, suspend, transfer or terminate staff"));
check("audit timeline does not render raw notes or document contents", workspace.includes("event.event_type.replace") && workspace.includes("staffName(event.subject_membership_id)") && !workspace.includes("event.old_data") && !workspace.includes("event.new_data"));
check("final HR delivery scope is documented", docs.includes("HR Director Part 12") && docs.includes("HR Director Part 13") && docs.includes("HR Director Part 14") && docs.includes("HR Director Part 15") && docs.includes("HR Director Part 16"));
check("final HR audit is wired into signed-in portal CI", workflow.includes("check:hr-director-final-completion"));

if (failures.length) {
  console.error("HR Director final completion audit failed:\\n- " + failures.join("\\n- "));
  process.exitCode = 1;
} else {
  console.log("HR Director final completion audit passed: school-scoped workforce insights, permission-gated attendance and audit reads, evaluation follow-up signals, employment document lifecycle, and authority boundaries.");
}

import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Users, UserCog, CalendarCheck, ClipboardCheck, Bell,
  ClipboardList, FileBarChart, RefreshCw, ShieldCheck, Network, PanelsTopLeft, UserPlus, KeyRound,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import { useSchoolLeadership } from "@/components/school/SchoolLeadershipGate";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import SchoolStaffLeaveWorkspace from "@/components/school/SchoolStaffLeaveWorkspace";
import AcademicDirectorPortal from "@/pages/AcademicDirectorPortal";
import HRDirectorPortal from "@/pages/HRDirectorPortal";
import DivisionDirectorNotifications from "@/components/school/DivisionDirectorNotifications";
import { ViceDirectorEscalations, ViceDirectorStudentOversight, ViceDirectorStaffOversight, ViceDirectorAcademicMonitoring } from "@/components/school/ViceDirectorWorkspaces";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
} from "@/components/school/SchoolPortalPrimitives";

const positionLabels: Record<string, string> = {
  academic_director: "Academic Director",
  hr_director: "HR Director / Business Manager",
  vice_director: "Vice Director",
  kg_director: "KG Director",
  elementary_director: "Elementary Director",
  middle_school_director: "Middle School Director",
  high_school_director: "High School Director",
  team_leader: "Team Leader",
};

type LeadershipPage = "my_leave" | "overview" | "students" | "staff" | "attendance" | "academics" | "results" | "discipline" | "tasks" | "reports" | "leadership" | "sections" | "people" | "notifications" | "coordination" | "escalations" | "student_oversight" | "staff_oversight" | "academic_monitoring";

export default function SchoolLeadershipPortal() {
  const { appointment } = useSchoolLeadership();
  if (appointment.position === "academic_director") return <AcademicDirectorPortal />;
  if (appointment.position === "hr_director") return <HRDirectorPortal />;
  return <ScopedLeadershipWorkspace />;
}

function ScopedLeadershipWorkspace() {
  const { activeSchool } = useSchoolPortal();
  const { appointment, membership } = useSchoolLeadership();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  const permissions = useMemo(() => new Set(appointment.permissions || []), [appointment.permissions]);
  const can = (permission: string) => permissions.has(permission);
  const title = positionLabels[appointment.position] || "School Leader";
  const divisionDetails: Record<string, { coverage: string; grades: string }> = {
    kg: { coverage: "Nursery through KG 2", grades: "Nursery, KG 1 and KG 2" },
    elementary: { coverage: "Grades 1–6", grades: "Grades 1, 2, 3, 4, 5 and 6" },
    middle_school: { coverage: "Grades 7–8", grades: "Grades 7 and 8" },
    high_school: { coverage: "Grades 9–12", grades: "Grades 9, 10, 11 and 12" },
  };
  const isDivisionDirector = ["kg_director", "elementary_director", "middle_school_director", "high_school_director"].includes(appointment.position);
  const isViceDirector = appointment.position === "vice_director";
  const divisionInfo = appointment.division_scope ? divisionDetails[appointment.division_scope] : null;
  const divisionFocusCopy: Record<string, { heading: string; description: string; supportingText: string }> = {
    kg: {
      heading: "Early learning and care",
      description: `${activeSchool?.name || "School"} · KG Division · Nursery through KG 2. Coordinate early-learning groups, staff, attendance and student support within the grades mapped to your division.`,
      supportingText: "Use the school's configured Nursery, KG 1 and KG 2 labels. Counts below come only from live school records visible to your appointment.",
    },
    elementary: {
      heading: "Foundational learning",
      description: `${activeSchool?.name || "School"} · Elementary Division · Grades 1–6. Monitor foundational learning, classroom coverage, attendance and assessment progress across your mapped grades.`,
      supportingText: "Review actual class sections, assessment submissions and homework records for the elementary grades configured by the School Manager.",
    },
    middle_school: {
      heading: "Middle school progress",
      description: `${activeSchool?.name || "School"} · Middle School Division · Grades 7–8. Coordinate the middle-school team and monitor attendance, student support and subject assessment progress.`,
      supportingText: "Keep oversight focused on the school's mapped Grade 7 and Grade 8 sections and their real teaching and assessment records.",
    },
    high_school: {
      heading: "Secondary academic progress",
      description: `${activeSchool?.name || "School"} · High School Division · Grades 9–12. Monitor subject assessment progress, submitted results, attendance and teacher follow-through across your mapped grades.`,
      supportingText: "Use actual assessment, homework and mark records for Grades 9–12. Result visibility and review actions depend on the permissions granted by the School Manager.",
    },
  };
  const scopeLabel = appointment.position === "team_leader"
    ? (appointment.team_name || "Assigned team")
    : appointment.division_scope
      ? appointment.division_scope.replace(/_/g, " ")
      : "Whole school";

  const navItems: SchoolNavItem[] = useMemo(() => {
    const items: SchoolNavItem[] = [{ id: "overview", label: "Overview", icon: LayoutDashboard }];
    if (["admin", "teacher", "finance"].includes(membership.school_role)) items.push({ id: "my_leave", label: "My Leave", icon: CalendarCheck });
    if (can("view_students")) items.push({ id: "students", label: "Students", icon: Users });
    if (can("view_staff")) items.push({ id: "staff", label: "Staff & Teachers", icon: UserCog });
    if (isViceDirector && can("view_staff")) items.push({ id: "coordination", label: "Division Coordination", icon: Network });
    if (isViceDirector && can("view_students")) items.push({ id: "student_oversight", label: "Student Oversight", icon: Users });\n    if (isViceDirector && can("view_staff")) items.push({ id: "staff_oversight", label: "Staff Oversight", icon: UserCog });\n    if (isViceDirector && (can("view_academics") || can("review_assessments"))) items.push({ id: "academic_monitoring", label: "Academic Monitoring", icon: ClipboardCheck });
    if ((isViceDirector || isDivisionDirector) && appointment.division_scope) items.push({ id: "escalations", label: "Escalations", icon: ClipboardList });
    if (can("view_attendance") || can("review_attendance")) items.push({ id: "attendance", label: "Attendance", icon: CalendarCheck });
    if (can("view_academics") || can("review_assessments") || can("review_results") || can("view_curriculum")) {
      items.push({ id: "academics", label: "Academic Oversight", icon: ClipboardCheck });
    }
    if (isDivisionDirector && can("review_results")) items.push({ id: "results", label: "Results & Publication", icon: FileBarChart });
    if (can("view_discipline") || can("review_discipline")) items.push({ id: "discipline", label: "Student Support", icon: ShieldCheck });
    if (can("manage_team_tasks") || can("assign_team_tasks")) {
      items.push({ id: "tasks", label: "Team Tasks", icon: ClipboardList });
    }
    if (can("view_reports")) items.push({ id: "reports", label: "Reports", icon: FileBarChart });
    if (isDivisionDirector && can("view_staff")) items.push({ id: "leadership", label: "Division Leadership", icon: Network });
    if (isDivisionDirector && can("view_staff")) items.push({ id: "people", label: "Team & Teachers", icon: UserCog });
    if (isDivisionDirector && (can("view_students") || can("view_staff"))) items.push({ id: "notifications", label: "Notifications", icon: Bell });
    if (isDivisionDirector) items.push({ id: "sections", label: "Class Sections", icon: PanelsTopLeft });
    return items;
  }, [appointment.permissions, isDivisionDirector, isViceDirector, membership.school_role]);

  const [page, setPage] = useState<LeadershipPage>("overview");
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [divisionStaffName, setDivisionStaffName] = useState("");
  const [divisionStaffKind, setDivisionStaffKind] = useState<"teacher" | "team_leader">("teacher");
  const [divisionStaffSectionId, setDivisionStaffSectionId] = useState("");
  const [divisionStaffAssignmentKind, setDivisionStaffAssignmentKind] = useState<"subject" | "homeroom">("subject");
  const [divisionStaffSubject, setDivisionStaffSubject] = useState("");
  const [divisionStaffTeamName, setDivisionStaffTeamName] = useState("");
  const [divisionStaffTeamLeaderAppointmentId, setDivisionStaffTeamLeaderAppointmentId] = useState("");
  const [divisionStaffCredentials, setDivisionStaffCredentials] = useState<any>(null);
  const [divisionStaffCreating, setDivisionStaffCreating] = useState(false);
  const [divisionStaffError, setDivisionStaffError] = useState<string | null>(null);
  const [sectionAcademicYearId, setSectionAcademicYearId] = useState("");
  const [sectionGradeLabel, setSectionGradeLabel] = useState("");
  const [sectionCount, setSectionCount] = useState(1);
  const [sectionNamesText, setSectionNamesText] = useState("A");
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentAge, setNewStudentAge] = useState("");
  const [newStudentGrade, setNewStudentGrade] = useState("");
  const [newStudentSectionId, setNewStudentSectionId] = useState("");
  const [newStudentParentUsernames, setNewStudentParentUsernames] = useState("");
  const [newStudentCreating, setNewStudentCreating] = useState(false);
  const [newStudentError, setNewStudentError] = useState<string | null>(null);
  const [newStudentCredentials, setNewStudentCredentials] = useState<any>(null);
  const [studentLifecycleId, setStudentLifecycleId] = useState<string | null>(null);
  const [studentLifecycleStatus, setStudentLifecycleStatus] = useState<"transferred" | "graduated" | "deactivated">("transferred");
  const [studentLifecycleReason, setStudentLifecycleReason] = useState("");
  const [studentLifecycleSaving, setStudentLifecycleSaving] = useState(false);
  const [studentPlacementId, setStudentPlacementId] = useState<string | null>(null);
  const [studentPlacementSectionId, setStudentPlacementSectionId] = useState("");
  const [studentPlacementSaving, setStudentPlacementSaving] = useState(false);
  const [resultTerms, setResultTerms] = useState<any[]>([]);
  const [selectedResultTermId, setSelectedResultTermId] = useState("");
  const [termResults, setTermResults] = useState<any[]>([]);
  const [termResultsLoading, setTermResultsLoading] = useState(false);
  const [termResultsError, setTermResultsError] = useState<string | null>(null);
  const [termResultEvents, setTermResultEvents] = useState<any[]>([]);
  const [termResultActionLoading, setTermResultActionLoading] = useState(false);

  useEffect(() => {
    if (!sectionAcademicYearId || !sectionGradeLabel) return;
    const existingNames = sections
      .filter((section) => section.academic_year_id === sectionAcademicYearId && section.grade_label === sectionGradeLabel)
      .map((section) => section.section_name);
    if (existingNames.length) {
      setSectionCount(existingNames.length);
      setSectionNamesText(existingNames.join(", "));
    } else {
      setSectionCount(1);
      setSectionNamesText("A");
    }
  }, [sectionAcademicYearId, sectionGradeLabel, sections]);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceDrafts, setAttendanceDrafts] = useState<Record<string, { status: string; note: string; reason: string }>>({});
  const [assessments, setAssessments] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [contentReviews, setContentReviews] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [behaviorReports, setBehaviorReports] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [divisionAppointments, setDivisionAppointments] = useState<any[]>([]);
  const [teamAssignments, setTeamAssignments] = useState<any[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<any[]>([]);
  const [divisionGradeMappings, setDivisionGradeMappings] = useState<any[]>([]);
  const [reviewFeedback, setReviewFeedback] = useState<Record<string, string>>({});
  const [taskTargetId, setTaskTargetId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = async () => {
    if (!schoolId) return;
    setLoading(true);
    setLoadError(null);
    try {
    const requests: Record<string, Promise<any>> = {};
    if (can("view_students") || can("view_staff") || can("view_academics") || can("review_results") || can("manage_team_tasks") || can("assign_team_tasks")) {
      const membershipRequest = db.from("school_memberships")
        .select("id,user_id,school_role,status,grade_label,section_id,school_username,ended_at,end_reason")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false });
      requests.members = isDivisionDirector ? membershipRequest : membershipRequest.eq("status", "active");
    }
    if (isDivisionDirector || can("view_students") || can("view_curriculum") || can("view_academics") || can("review_assessments") || can("review_results") || can("view_attendance") || can("review_attendance") || can("view_discipline") || can("review_discipline")) {
      requests.sections = db.from("school_sections")
        .select("id,academic_year_id,grade_label,section_name")
        .eq("school_id", schoolId)
        .order("grade_label");
    }
    if (can("view_attendance") || can("review_attendance")) {
      requests.sessions = db.from("school_attendance_sessions")
        .select("id,section_id,attendance_date,status")
        .eq("school_id", schoolId)
        .order("attendance_date", { ascending: false })
        .limit(100);
      requests.attendance = db.from("school_attendance_records")
        .select("id,session_id,student_membership_id,attendance_status,note")
        .eq("school_id", schoolId)
        .limit(1000);
    }
    if (can("view_academics") || can("review_assessments") || can("review_results")) {
      requests.assessments = db.from("school_assessments")
        .select("id,title,subject_name,section_id,status,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(100);
    }
    if (can("view_academics") || can("review_assessments")) {
      requests.homework = db.from("school_homework_assignments")
        .select("id,title,section_id,subject_name,due_at,status,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (can("review_assessments")) {
        requests.contentReviews = db.rpc("school_list_pending_content_reviews", { p_school_id: schoolId });
      }
    }
    if (can("review_results")) {
      requests.marks = db.from("school_student_marks")
        .select("id,assessment_id,student_membership_id,score,status,teacher_note")
        .eq("school_id", schoolId)
        .limit(500);
    }
    if (isDivisionDirector && can("review_results")) {
      requests.resultTerms = db.from("school_terms")
        .select("id,academic_year_id,name,term_number,starts_on,ends_on")
        .eq("school_id", schoolId)
        .order("term_number");
    }
    if (isDivisionDirector) {
      requests.academicYears = db.from("school_academic_years")
        .select("id,name,is_current,starts_on,ends_on")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .order("starts_on", { ascending: false });
      requests.divisionGradeMappings = db.rpc("school_list_division_grade_mappings", { p_school_id: schoolId });
      requests.subjects = db.from("school_subjects")
        .select("id,academic_year_id,grade_label,subject_name,active")
        .eq("school_id", schoolId)
        .eq("active", true)
        .order("grade_label");
      if (can("view_staff")) {
        requests.divisionAppointments = db.from("school_leadership_appointments")
          .select("id,membership_id,position,division_scope,team_name,status,start_date,end_date")
          .eq("school_id", schoolId)
          .eq("division_scope", appointment.division_scope)
          .in("position", ["vice_director", "team_leader"])
          .eq("status", "active")
          .order("position");
        requests.teamAssignments = db.from("school_leadership_team_members")
          .select("id,appointment_id,membership_id")
          .eq("school_id", schoolId);
      }
    }
    if (can("view_staff")) {
      requests.teacherAssignments = db.from("school_teacher_assignments")
        .select("id,teacher_membership_id,section_id,subject_name,assignment_kind")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false });
    }
    if (can("view_discipline") || can("review_discipline")) {
      requests.behavior = db.from("school_behavior_reports")
        .select("id,student_membership_id,section_id,report_type,severity,description,status,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(100);
    }
    if (can("manage_team_tasks") || can("assign_team_tasks")) {
      requests.tasks = db.from("school_staff_tasks")
        .select("id,title,assigned_to_membership_id,status,due_date,priority,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(100);
    }

    const entries = await Promise.all(Object.entries(requests).map(async ([key, request]) => [key, await request] as const));
    const results = Object.fromEntries(entries) as Record<string, any>;
    const failedResults = Object.entries(results).filter(([, result]) => result?.error);
    setLoadError(
      failedResults.length
        ? `Some workspace data could not be loaded: ${failedResults.map(([key, result]) => `${key}: ${result.error.message || "request failed"}`).join("; ")}`
        : null,
    );
    if (results.members) setMembers(results.members.data ?? []);
    if (results.sections) setSections(results.sections.data ?? []);
    if (results.subjects) setSubjects(results.subjects.data ?? []);
    if (results.academicYears) {
      const currentYears = results.academicYears.data ?? [];
      setAcademicYears(currentYears);
      if (currentYears[0] && !currentYears.some((year: any) => year.id === sectionAcademicYearId)) setSectionAcademicYearId(currentYears[0].id);
    }
    if (results.resultTerms) {
      const nextTerms = results.resultTerms.data ?? [];
      setResultTerms(nextTerms);
      if (!selectedResultTermId && nextTerms[0]) setSelectedResultTermId(nextTerms[0].id);
    }
    if (results.sessions) setAttendanceSessions(results.sessions.data ?? []);
    if (results.attendance) setAttendanceRecords(results.attendance.data ?? []);
    if (results.assessments) setAssessments(results.assessments.data ?? []);
    if (results.homework) setHomework(results.homework.data ?? []);
    if (results.contentReviews) setContentReviews(results.contentReviews.data ?? []);
    if (results.tasks) setTasks(results.tasks.data ?? []);
    if (results.behavior) setBehaviorReports(results.behavior.data ?? []);
    if (results.marks) setMarks(results.marks.data ?? []);
    if (results.divisionAppointments) setDivisionAppointments(results.divisionAppointments.data ?? []);
    if (results.teamAssignments) setTeamAssignments(results.teamAssignments.data ?? []);
    if (results.teacherAssignments) setTeacherAssignments(results.teacherAssignments.data ?? []);
    if (results.divisionGradeMappings) {
      const mappings = results.divisionGradeMappings.data ?? [];
      setDivisionGradeMappings(mappings);
      if (!sectionGradeLabel && mappings[0]) setSectionGradeLabel(mappings[0].grade_label);
      else if (sectionGradeLabel && !mappings.some((mapping: any) => mapping.grade_label === sectionGradeLabel)) setSectionGradeLabel(mappings[0]?.grade_label ?? "");
    }

    const userIds = [...new Set((results.members?.data ?? []).map((member: any) => member.user_id))];
    if (userIds.length) {
      const { data, error } = await db.from("profiles").select("id,name,username").in("id", userIds);
      if (!error) setProfiles(Object.fromEntries((data ?? []).map((profile: any) => [profile.id, profile])));
    }
    } catch (error: unknown) {
      console.error("[Master Minds] SchoolLeadershipPortal.tsx data load failed", error);
      setLoadError(error instanceof Error ? error.message : "School leadership records could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  const createDivisionStaff = async (event: React.FormEvent) => {
    event.preventDefault(); setDivisionStaffError(null); setDivisionStaffCredentials(null);
    const section = sections.find((item) => item.id === divisionStaffSectionId);
    if (!divisionStaffName.trim()) return setDivisionStaffError("Enter the person’s full name.");
    if (divisionStaffKind === "teacher" && (!section || !divisionGradeMappings.some((mapping) => mapping.grade_label === section.grade_label))) return setDivisionStaffError("Choose a class section in your division.");
    if (divisionStaffKind === "teacher" && divisionStaffAssignmentKind === "subject" && !divisionStaffSubject) return setDivisionStaffError("Choose the subject this person will teach.");
    if (divisionStaffKind === "team_leader" && !divisionStaffTeamName.trim()) return setDivisionStaffError("Enter the team name.");
    setDivisionStaffCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("school-provision-account", { body: { action: "create_division_staff", school_id: schoolId, position: divisionStaffKind, name: divisionStaffName.trim(), section_id: divisionStaffKind === "teacher" ? section?.id : null, assignment_kind: divisionStaffKind === "teacher" ? divisionStaffAssignmentKind : null, subject_name: divisionStaffAssignmentKind === "homeroom" ? "Homeroom" : divisionStaffSubject, team_name: divisionStaffKind === "team_leader" ? divisionStaffTeamName.trim() : null, team_leader_appointment_id: divisionStaffKind === "teacher" ? (divisionStaffTeamLeaderAppointmentId || null) : null } });
      if (error || data?.error || !data?.created?.membership_id) return setDivisionStaffError(data?.error || error?.message || "The account could not be created.");
      setDivisionStaffCredentials(data.created); setDivisionStaffName(""); setDivisionStaffTeamName(""); setDivisionStaffSubject(""); setDivisionStaffTeamLeaderAppointmentId("");
      toast.success(divisionStaffKind === "team_leader" ? "Team Leader account created." : "Teacher account created."); await load();
    } catch (error: any) { setDivisionStaffError(error?.message || "The account could not be created."); }
    finally { setDivisionStaffCreating(false); }
  };

  const renderDivisionPeople = () => {
    const currentYearId = academicYears[0]?.id;
    const divisionSections = sections.filter((section) => divisionGradeMappings.some((mapping) => mapping.grade_label === section.grade_label) && (!currentYearId || section.academic_year_id === currentYearId));
    const leaderMembershipIds = new Set(divisionTeamLeaders.map((leader) => leader.membership_id));
    const divisionTeachers = members.filter((member) => member.school_role === "teacher" && member.status === "active" && !leaderMembershipIds.has(member.id));
    return <div className="space-y-5">
      <SchoolPageHeading title="Team & teachers" description={`Create the Team Leaders and Teachers who work in your ${divisionInfo?.coverage || scopeLabel} division.`} />
      <SchoolPanel title="Create a team member" description="Create a Team Leader with a team name, or a Teacher with a class and subject assignment. Login details appear once.">
        <form onSubmit={createDivisionStaff} className="grid gap-3 md:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">Account type<select value={divisionStaffKind} onChange={(event) => setDivisionStaffKind(event.target.value as "teacher" | "team_leader")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="teacher">Teacher</option><option value="team_leader">Team Leader</option></select></label>
          <label className="text-xs font-medium text-slate-600">Full name<input required value={divisionStaffName} onChange={(event) => setDivisionStaffName(event.target.value)} placeholder="Enter full name" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" /></label>
          {divisionStaffKind === "teacher" && !divisionSections.length && <p className="md:col-span-2 text-xs text-amber-700">Create your class sections first to add Teachers. You can still create a Team Leader now.</p>}
          {divisionStaffKind === "teacher" && <>
            <label className="text-xs font-medium text-slate-600">Class section<select required value={divisionStaffSectionId} onChange={(event) => { setDivisionStaffSectionId(event.target.value); setDivisionStaffSubject(""); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="">Choose a class</option>{divisionSections.map((section) => <option key={section.id} value={section.id}>{section.grade_label} · {section.section_name}</option>)}</select></label>
            <label className="text-xs font-medium text-slate-600">Assignment<select value={divisionStaffAssignmentKind} onChange={(event) => setDivisionStaffAssignmentKind(event.target.value as "subject" | "homeroom")} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="subject">Subject teacher</option><option value="homeroom">Homeroom teacher</option></select></label>
            {divisionStaffAssignmentKind === "subject" && <label className="text-xs font-medium text-slate-600">Subject<select required value={divisionStaffSubject} onChange={(event) => setDivisionStaffSubject(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="">Choose a subject</option>{subjects.filter((subject) => subject.grade_label === divisionSections.find((section) => section.id === divisionStaffSectionId)?.grade_label && subject.academic_year_id === currentYearId).map((subject) => <option key={subject.id} value={subject.subject_name}>{subject.subject_name}</option>)}</select></label>}
            <label className="text-xs font-medium text-slate-600">Team Leader (optional)<select value={divisionStaffTeamLeaderAppointmentId} onChange={(event) => setDivisionStaffTeamLeaderAppointmentId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="">No Team Leader assignment</option>{divisionTeamLeaders.map((leader) => <option key={leader.id} value={leader.id}>{leader.team_name || "Team"} · {memberName(leader.membership_id)}</option>)}</select></label>
          </>}
          {divisionStaffKind === "team_leader" && <label className="text-xs font-medium text-slate-600">Team name<input required value={divisionStaffTeamName} onChange={(event) => setDivisionStaffTeamName(event.target.value)} placeholder="e.g. Grade 4 Team" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" /></label>}
          {divisionStaffError && <p role="alert" className="md:col-span-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{divisionStaffError}</p>}
          <div className="md:col-span-2"><button disabled={divisionStaffCreating || (divisionStaffKind === "teacher" && !divisionSections.length)} type="submit" className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{divisionStaffCreating ? "Creating account…" : `Create ${divisionStaffKind === "team_leader" ? "Team Leader" : "Teacher"}`}</button></div>
        </form>
        {divisionStaffCredentials && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-900">Account created — save these login details</p><div className="mt-2 grid gap-2 text-sm sm:grid-cols-2"><p>Username: <strong>{divisionStaffCredentials.username}</strong></p><p>Temporary password: <strong>{divisionStaffCredentials.initial_password}</strong></p></div><p className="mt-2 text-xs text-emerald-800">Share these details privately. The person must change the temporary password after signing in. They are shown only once.</p></div>}
      </SchoolPanel>
      <SchoolPanel title="People in your division"><div className="divide-y divide-slate-100">{divisionTeamLeaders.map((leader) => <div key={leader.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{memberName(leader.membership_id)}</p><p className="text-xs text-slate-500">Team Leader · {leader.team_name || "Team"}</p></div><SchoolStatus value={leader.status} /></div>)}{divisionTeachers.map((teacher) => <div key={teacher.id} className="flex items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{memberName(teacher.id)}</p><p className="text-xs text-slate-500">Teacher · {teacher.school_username}</p></div><SchoolStatus value={teacher.status} /></div>)}{!divisionTeamLeaders.length && !divisionTeachers.length && <SchoolEmptyState title="No team members yet" description="Create the first Teacher or Team Leader above." />}</div></SchoolPanel>
    </div>;
  };

  const createDivisionSections = async (event: React.FormEvent) => {
    event.preventDefault();
    const names = sectionNamesText.split(",").map((name) => name.trim()).filter(Boolean);
    if (!schoolId || !sectionAcademicYearId || !sectionGradeLabel) return toast.error("Choose the current academic year and one of your mapped grades.");
    if (names.length !== sectionCount) return toast.error(`Enter exactly ${sectionCount} section names, separated by commas.`);
    if (new Set(names.map((name) => name.toLocaleLowerCase())).size !== names.length) return toast.error("Section names must be unique.");
    const { data, error } = await db.rpc("school_division_director_create_sections", {
      p_school_id: schoolId,
      p_academic_year_id: sectionAcademicYearId,
      p_grade_label: sectionGradeLabel,
      p_section_names: names,
    });
    if (error) return toast.error(error.message || "The class sections could not be created.");
    toast.success(`${Number(data ?? 0)} new class section(s) created. Existing sections were kept.`);
    await load();
  };

  const createDivisionStudent = async (event: React.FormEvent) => {
    event.preventDefault();
    setNewStudentError(null);
    setNewStudentCredentials(null);
    const grade = newStudentGrade.trim();
    const section = sections.find((item) => item.id === newStudentSectionId);
    const age = Number(newStudentAge);
    if (!newStudentName.trim() || newStudentName.trim().length < 2) return setNewStudentError("Enter the student's full name.");
    if (!divisionGradeMappings.some((mapping) => mapping.grade_label === grade)) return setNewStudentError("Choose a grade mapped to your division.");
    if (!section || section.grade_label !== grade) return setNewStudentError("Choose a class section in the selected grade.");
    if (!Number.isInteger(age) || age < 3 || age > 120) return setNewStudentError("Enter a valid age at enrollment.");
    const parentUsernames = newStudentParentUsernames.split(/[\s,;]+/).map((value) => value.trim().toLowerCase()).filter(Boolean);
    setNewStudentCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke("school-provision-account", {
        body: {
          action: "create_accounts",
          school_id: schoolId,
          role: "student",
          accounts: [{
            name: newStudentName.trim(),
            grade_label: grade,
            age,
            section_id: section.id,
            parent_usernames: parentUsernames,
          }],
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Student account creation failed.");
      const created = data?.created?.[0];
      const failed = data?.failed?.[0];
      if (!created?.membership_id) throw new Error(failed?.message || "The student account was not created.");
      setNewStudentCredentials(created);
      setNewStudentName("");
      setNewStudentAge("");
      setNewStudentParentUsernames("");
      toast.success("Student account created and enrolled in your division.");
      await load();
    } catch (error: unknown) {
      setNewStudentError(error instanceof Error ? error.message : "Student account creation failed.");
    } finally {
      setNewStudentCreating(false);
    }
  };

  const updateDivisionStudentStatus = async () => {
    if (!studentLifecycleId || !studentLifecycleReason.trim()) return;
    setStudentLifecycleSaving(true);
    try {
      const { data, error } = await db.rpc("school_division_director_update_student_status", {
        p_membership_id: studentLifecycleId,
        p_status: studentLifecycleStatus,
        p_reason: studentLifecycleReason.trim(),
      });
      if (error) throw error;
      if (data !== true) throw new Error("The student record was not updated.");
      toast.success(studentLifecycleStatus === "transferred" ? "Student marked as transferred." : studentLifecycleStatus === "graduated" ? "Student marked as graduated." : "Student enrollment deactivated.");
      setStudentLifecycleId(null);
      setStudentLifecycleReason("");
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Student status could not be updated.");
    } finally {
      setStudentLifecycleSaving(false);
    }
  };

  const updateDivisionStudentPlacement = async () => {
    if (!studentPlacementId || !studentPlacementSectionId) return;
    setStudentPlacementSaving(true);
    try {
      const { data, error } = await db.rpc("school_division_director_update_student_placement", {
        p_membership_id: studentPlacementId,
        p_section_id: studentPlacementSectionId,
      });
      if (error) throw error;
      if (data !== true) throw new Error("The student placement was not updated.");
      toast.success("Student grade and section updated. Previous placement remains in the record history.");
      setStudentPlacementId(null);
      setStudentPlacementSectionId("");
      await load();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Student placement could not be updated.");
    } finally {
      setStudentPlacementSaving(false);
    }
  };

  const reviewAttendance = async (recordId: string, currentStatus: string, currentNote: string | null) => {
    const draft = attendanceDrafts[recordId] || { status: currentStatus, note: currentNote || "", reason: "" };
    if (!draft.reason.trim()) return toast.error("Enter a reason for this attendance correction.");
    const { error } = await db.rpc("school_leadership_correct_attendance", {
      p_record_id: recordId,
      p_attendance_status: draft.status,
      p_note: draft.note,
      p_reason: draft.reason.trim(),
    });
    if (error) return toast.error(error.message || "Attendance correction was rejected.");
    toast.success("Attendance corrected and added to the leadership audit history.");
    setAttendanceDrafts((current) => {
      const next = { ...current };
      delete next[recordId];
      return next;
    });
    await load();
  };

  const reviewAssessment = async (assessmentId: string, approve: boolean) => {
    const { error } = await db.rpc("school_review_assessment", {
      p_assessment_id: assessmentId,
      p_approve: approve,
      p_feedback: reviewFeedback[assessmentId] || null,
    });
    if (error) return toast.error(error.message || "Assessment review failed.");
    toast.success(approve ? "Assessment and submitted marks approved." : "Assessment returned to the teacher.");
    await load();
  };

  const reviewHomework = async (homeworkId: string, approve: boolean) => {
    const { error } = await db.rpc("school_review_homework", {
      p_homework_id: homeworkId,
      p_approved: approve,
      p_feedback: reviewFeedback[homeworkId] || null,
    });
    if (error) return toast.error(error.message || "Homework review failed.");
    toast.success(approve ? "Homework approved." : "Homework returned to the teacher.");
    await load();
  };

  const reviewContentItem = async (item: any, approve: boolean) => {
    const isQuiz = item.content_type === "quiz";
    const { error } = await db.rpc(
      isQuiz ? "school_review_quiz" : "school_review_library_book",
      isQuiz
        ? { p_quiz_id: item.content_id, p_approved: approve, p_feedback: reviewFeedback[item.content_id] || null }
        : { p_book_id: item.content_id, p_approved: approve, p_feedback: reviewFeedback[item.content_id] || null },
    );
    if (error) return toast.error(error.message || "Content review failed.");
    toast.success(approve ? "Learning content approved." : "Learning content returned to its teacher.");
    await load();
  };

  const reviewBehavior = async (reportId: string, approve: boolean) => {
    const { error } = await db.rpc("school_review_behavior_report", {
      p_report_id: reportId,
      p_approve: approve,
      p_review_note: reviewFeedback[reportId] || null,
    });
    if (error) return toast.error(error.message || "Student support review failed.");
    toast.success(approve ? "Behavior report approved." : "Behavior report rejected.");
    await load();
  };

  const reviewTeamTask = async (taskId: string, status: "verified" | "returned") => {
    const { error } = await db.from("school_staff_tasks")
      .update({ status })
      .eq("id", taskId)
      .eq("school_id", schoolId);
    if (error) return toast.error(error.message || "Task review failed.");
    toast.success(status === "verified" ? "Task verified." : "Task returned to the assigned teacher.");
    await load();
  };

  const createTeamTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!taskTargetId || !taskTitle.trim()) return toast.error("Choose a teacher and enter a task title.");
    const { error } = await db.from("school_staff_tasks").insert({
      school_id: schoolId,
      assigned_to_membership_id: taskTargetId,
      assigned_by_membership_id: membership.id,
      task_type: "academic",
      title: taskTitle.trim(),
      description: taskDescription.trim() || null,
      due_date: taskDueDate || null,
      priority: "normal",
    });
    if (error) return toast.error(error.message || "Task could not be assigned. Check that the teacher is in your assigned scope.");
    setTaskTargetId("");
    setTaskTitle("");
    setTaskDescription("");
    setTaskDueDate("");
    toast.success("Task assigned within your authorized leadership scope.");
    await load();
  };

  useEffect(() => { void load(); }, [schoolId, appointment.id]);
  useEffect(() => {
    let cancelled = false;
    const loadTermResults = async () => {
      if (!schoolId || !selectedResultTermId || !isDivisionDirector || !can("review_results")) {
        setTermResults([]);
        return;
      }
      setTermResultsLoading(true);
      setTermResultsError(null);
      const resultsResponse = await db.from("school_term_results")
        .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,calculated_at,published_at")
        .eq("school_id", schoolId)
        .eq("term_id", selectedResultTermId)
        .order("grade_label")
        .order("section_id")
        .order("subject_name");
      if (cancelled) return;
      if (resultsResponse.error) {
        setTermResultsError(resultsResponse.error.message || "Term results could not be loaded.");
        setTermResults([]);
        setTermResultEvents([]);
      } else {
        setTermResults(resultsResponse.data ?? []);
        const eventsResponse = await db.from("school_term_result_events")
          .select("id,event_type,grade_label,subject_name,reason,created_at")
          .eq("school_id", schoolId)
          .eq("term_id", selectedResultTermId)
          .order("created_at", { ascending: false })
          .limit(100);
        if (cancelled) return;
        if (eventsResponse.error) {
          setTermResultsError(eventsResponse.error.message || "Result history could not be loaded.");
          setTermResultEvents([]);
        } else {
          setTermResultEvents(eventsResponse.data ?? []);
        }
      }
      setTermResultsLoading(false);
    };
    void loadTermResults();
    return () => { cancelled = true; };
  }, [schoolId, selectedResultTermId, appointment.id, resultTerms]);

  const runTermResultAction = async (action: "calculate" | "publish") => {
    if (!selectedResultTermId || termResultActionLoading) return;
    if (action === "publish" && termResults.some((item) => item.status === "incomplete")) {
      return toast.error("Resolve incomplete subject results before publishing.");
    }
    if (action === "publish" && !window.confirm("Publish the calculated academic results for your division? Students and connected parents will then be able to view them.")) return;
    setTermResultActionLoading(true);
    const { data, error } = await db.rpc(
      action === "calculate" ? "school_calculate_term_results" : "school_publish_term_results",
      { p_term_id: selectedResultTermId },
    );
    if (error) {
      toast.error(error.message || (action === "calculate" ? "Results could not be calculated." : "Results could not be published."));
    } else {
      toast.success(action === "calculate"
        ? `Calculated or refreshed ${Number(data ?? 0)} subject result records for your division.`
        : `Published ${Number(data ?? 0)} subject result records. Students and connected parents can now view the results.`);
      const { data: refreshed, error: refreshError } = await db.from("school_term_results")
        .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,calculated_at,published_at")
        .eq("school_id", schoolId)
        .eq("term_id", selectedResultTermId)
        .order("grade_label")
        .order("section_id")
        .order("subject_name");
      if (refreshError) setTermResultsError(refreshError.message);
      else setTermResults(refreshed ?? []);
    }
    setTermResultActionLoading(false);
  };

  const reopenTermResult = async (result: any) => {
    const reason = window.prompt("Explain why this published result must be corrected (10–1000 characters):");
    if (reason === null) return;
    if (reason.trim().length < 10 || reason.trim().length > 1000) {
      toast.error("Enter a correction reason between 10 and 1000 characters.");
      return;
    }
    if (!window.confirm("Reopen this published subject result? Students and connected parents will no longer see it until it is recalculated and published again.")) return;
    setTermResultActionLoading(true);
    const { error } = await db.rpc("school_reopen_term_result", {
      p_result_id: result.id,
      p_reason: reason.trim(),
    });
    if (error) {
      toast.error(error.message || "The result could not be reopened.");
    } else {
      toast.success("Result reopened. Recalculate and publish it again after correcting the source marks.");
      const [resultsResponse, eventsResponse] = await Promise.all([
        db.from("school_term_results")
          .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,calculated_at,published_at")
          .eq("school_id", schoolId).eq("term_id", selectedResultTermId)
          .order("grade_label").order("section_id").order("subject_name"),
        db.from("school_term_result_events")
          .select("id,event_type,grade_label,subject_name,reason,created_at")
          .eq("school_id", schoolId).eq("term_id", selectedResultTermId)
          .order("created_at", { ascending: false }).limit(100),
      ]);
      if (resultsResponse.error) setTermResultsError(resultsResponse.error.message);
      else setTermResults(resultsResponse.data ?? []);
      if (eventsResponse.error) setTermResultsError(eventsResponse.error.message);
      else setTermResultEvents(eventsResponse.data ?? []);
    }
    setTermResultActionLoading(false);
  };

  const exportDivisionResultsCsv = () => {
    if (!termResults.length) return toast.error("There are no division results to export.");
    const columns = ["Student", "Grade", "Section", "Subject", "Average", "Letter grade", "Subject rank", "Overall average", "Overall rank", "Status"];
    const quote = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const rows = termResults.map((item) => {
      const section = sections.find((entry) => entry.id === item.section_id);
      return [memberName(item.student_membership_id), item.grade_label, section?.section_name ?? "", item.subject_name,
        item.average_score, item.letter_grade, item.rank_position, item.overall_average_score, item.overall_rank_position, item.status];
    });
    const csv = [columns, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
    const url = window.URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "division-results-" + selectedResultTermId + ".csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const studentTermSummaries = (() => {
    const grouped = new Map<string, any>();
    for (const result of termResults) {
      const key = `${result.student_membership_id}:${result.section_id}`;
      const current = grouped.get(key) || {
        student_membership_id: result.student_membership_id,
        grade_label: result.grade_label,
        section_id: result.section_id,
        overall_average: result.overall_average_score === null ? null : Number(result.overall_average_score),
        overall_rank: result.overall_rank_position === null ? null : Number(result.overall_rank_position),
        incomplete_count: 0,
        published_count: 0,
        result_count: 0,
      };
      current.result_count += 1;
      if (result.status === "incomplete") current.incomplete_count += 1;
      if (result.status === "published") current.published_count += 1;
      grouped.set(key, current);
    }
    return [...grouped.values()].sort((a, b) =>
      a.grade_label.localeCompare(b.grade_label)
      || Number(a.overall_rank ?? 999999) - Number(b.overall_rank ?? 999999)
    );
  })();


  const memberName = (memberId: string) => {
    const item = members.find((member) => member.id === memberId);
    return item ? profiles[item.user_id]?.name || item.school_username || "School member" : "School member";
  };
  const sectionName = (sectionId: string | null) => {
    const section = sections.find((item) => item.id === sectionId);
    return section ? `${section.grade_label} · ${section.section_name}` : "—";
  };
  const divisionStudents = members.filter((member) => member.school_role === "student");
  const activeStudents = divisionStudents.filter((member) => member.status === "active");
  const activeStaff = members.filter((member) => ["teacher", "finance"].includes(member.school_role) && member.status === "active");
  const pendingAssessments = assessments.filter((item) => item.status === "submitted");
  const today = new Date().toLocaleDateString("en-CA");
  const todaySessions = attendanceSessions.filter((session) => session.attendance_date === today);
  const divisionViceDirector = divisionAppointments.find((item) => item.position === "vice_director");
  const divisionTeamLeaders = divisionAppointments.filter((item) => item.position === "team_leader");

  const renderClassSections = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Class sections" description={`Set the number of classes and name each section for grades in your ${divisionInfo?.coverage || scopeLabel} division.`} />
      <SchoolPanel title="Create class sections" description="Set the total number and names of sections for each grade assigned to your division. Existing sections must remain in your submitted list; the system never removes or moves students from a class.">
        {divisionGradeMappings.length && academicYears.length ? (
          <form onSubmit={createDivisionSections} className="grid gap-3 md:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600">Academic year
              <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800" value={sectionAcademicYearId} onChange={(event) => setSectionAcademicYearId(event.target.value)}>
                {academicYears.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">Grade
              <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800" value={sectionGradeLabel} onChange={(event) => setSectionGradeLabel(event.target.value)}>
                {divisionGradeMappings.map((mapping) => <option key={mapping.id} value={mapping.grade_label}>{mapping.grade_label}</option>)}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">Number of classes
              <input type="number" min={1} max={30} step={1} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" value={sectionCount} onChange={(event) => { const count = Math.max(sections.filter((section) => section.academic_year_id === sectionAcademicYearId && section.grade_label === sectionGradeLabel).length, Math.min(30, Number(event.target.value) || 1)); const names = sectionNamesText.split(",").map((name) => name.trim()).filter(Boolean); while (names.length < count) { const index = names.length; const candidate = index < 26 ? String.fromCharCode(65 + index) : `A${index - 25}`; names.push(candidate); } setSectionCount(Math.min(30, count)); setSectionNamesText(names.slice(0, count).join(", ")); }} />
            </label>
            <label className="block text-xs font-medium text-slate-600">Section names (comma-separated)
              <input type="text" maxLength={400} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" value={sectionNamesText} onChange={(event) => setSectionNamesText(event.target.value)} placeholder="A, B, C" />
            </label>
            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <p className="text-xs leading-5 text-slate-500">Enter exactly {sectionCount} unique names. Existing sections are prefilled automatically; include all of them when adding new sections. Existing student and teacher links are never moved.</p>
              <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Create sections</button>
            </div>
          </form>
        ) : (
          <SchoolEmptyState title={!divisionGradeMappings.length ? "No grades mapped to this division" : "No current academic year"} description={!divisionGradeMappings.length ? "Ask the School Manager to map the grades belonging to your division before creating classes." : "Ask the School Manager to activate the academic year before creating class sections."} />
        )}
      </SchoolPanel>
      <SchoolPanel title="Sections in your division" description="Only sections belonging to your mapped grades are shown here.">
        <div className="space-y-3">
          {divisionGradeMappings.map((mapping) => {
            const gradeSections = sections.filter((section) => section.grade_label === mapping.grade_label && (!sectionAcademicYearId || section.academic_year_id === sectionAcademicYearId));
            return <div key={mapping.id} className="rounded-lg border border-slate-100 p-3">
              <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{mapping.grade_label}</p><span className="text-xs text-slate-500">{gradeSections.length} {gradeSections.length === 1 ? "class" : "classes"}</span></div>
              <div className="mt-2 flex flex-wrap gap-2">{gradeSections.map((section) => <span key={section.id} className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">{section.section_name}</span>)}</div>
              {!gradeSections.length && <p className="mt-2 text-xs text-slate-500">No classes configured for this grade yet.</p>}
            </div>;
          })}
        </div>
      </SchoolPanel>
    </div>
  );

  const renderDivisionLeadership = () => (
    <div className="space-y-5">
      <SchoolPageHeading
        title="Division leadership"
        description={`${title} · ${divisionInfo?.coverage || scopeLabel}. Review the leadership team and staff assignments within your division.`}
      />
      <SchoolPanel title="Division responsibility" description="This workspace is limited to the division assigned by the School Manager.">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="text-xs text-slate-500">Division</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900">{appointment.division_scope?.replace(/_/g, " ")}</p></div>
          <div><p className="text-xs text-slate-500">Expected grade coverage</p><p className="mt-1 text-sm font-semibold text-slate-900">{divisionInfo?.grades || "School-configured grades"}</p></div>
        </div>
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Actual school grade labels mapped to this division</p>
          {divisionGradeMappings.length
            ? <div className="flex flex-wrap gap-2">{divisionGradeMappings.map((mapping) => <span key={mapping.id} className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-800">{mapping.grade_label}</span>)}</div>
            : <SchoolEmptyState title="No grades mapped yet" description="Ask the School Manager to map the school's configured grade labels to this division. No grade records are invented here." />}
        </div>
      </SchoolPanel>
      <SchoolPanel title="Leadership reporting line" description="The Division Director oversees the full division. The Vice Director and Team Leaders work under the Director's direction.">
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">Division Director</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{memberName(membership.id)}</p>
            <p className="mt-1 text-xs text-slate-600">You · {divisionInfo?.coverage || scopeLabel}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vice Director</p>
            <p className="mt-2 text-sm font-semibold text-slate-900">{divisionViceDirector ? memberName(divisionViceDirector.membership_id) : "Position vacant"}</p>
            <p className="mt-1 text-xs text-slate-500">{divisionViceDirector ? "Active appointment" : "The School Manager can appoint an existing staff member."}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Team Leaders</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">{divisionTeamLeaders.length}</p>
            <p className="mt-1 text-xs text-slate-500">Active team leadership appointments</p>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {divisionTeamLeaders.map((leader) => {
            const assigned = teamAssignments.filter((item) => item.appointment_id === leader.id);
            return (
              <div key={leader.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{memberName(leader.membership_id)}</p>
                  <p className="mt-1 text-xs text-slate-500">{leader.team_name || "Assigned team"} · {assigned.length} assigned staff</p>
                </div>
                <SchoolStatus value={leader.status} />
              </div>
            );
          })}
          {!divisionTeamLeaders.length && <SchoolEmptyState title="No Team Leaders appointed" description="Team Leader appointments for this division will appear here when assigned by the School Manager." />}
        </div>
      </SchoolPanel>
      <SchoolPanel title="Division oversight boundaries">
        <p className="text-sm leading-6 text-slate-600">You oversee students, teachers, the Vice Director and Team Leaders within this division, subject to your granted permissions. The School Manager retains authority to appoint, suspend, replace and change leadership permissions. Cross-division academic policy remains under the Academic Director.</p>
      </SchoolPanel>
    </div>
  );

  const renderViceDirectorCoordination = () => {
    const assignedTeacherCount = new Set(teacherAssignments.map((item) => item.teacher_membership_id)).size;
    const unassignedTeachers = activeStaff.filter((member) =>
      member.school_role === "teacher" && !teacherAssignments.some((item) => item.teacher_membership_id === member.id)
    );
    const openTasks = tasks.filter((task) => !["completed", "cancelled", "closed"].includes(String(task.status).toLowerCase()));
    const exportCoordinationBrief = () => {
      const rows: Array<[string, string]> = [
        ["School", activeSchool?.name || "School"],
        ["Division", divisionInfo?.coverage || scopeLabel],
        ["Generated", new Date().toISOString()],
        ["Report", "Vice Director operational handoff summary"],
        ["Attendance sessions requiring follow-up", String((can("view_attendance") || can("review_attendance")) ? todaySessions.filter((session) => !["completed", "closed", "finalized"].includes(String(session.status).toLowerCase())).length : "Not authorized")],
        ["Assessments awaiting review", String((can("view_academics") || can("review_assessments")) ? pendingAssessments.length : "Not authorized")],
        ["Student-support records visible", String((can("view_discipline") || can("review_discipline")) ? behaviorReports.length : "Not authorized")],
        ["Open operational tasks visible", String((can("manage_team_tasks") || can("assign_team_tasks")) ? openTasks.length : "Not authorized")],
        ["Reporting note", "Indicators only; follow up in existing guarded workflows and escalate unresolved decisions to Division Director."],
      ];
      const quote = (value: string) => '"' + value.replace(/"/g, '""') + '"';
      const csv = rows.map(([label, value]) => [quote(label), quote(value)].join(",")).join("\\r\\n");
      const blob = new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "vice-director-handoff-summary.csv";
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Handoff summary exported.");
    };
    return (
      <div className="space-y-5">
        <SchoolPageHeading
          title="Division coordination"
          description={`Support the Division Director across ${divisionInfo?.coverage || scopeLabel}. Review live staffing, class coverage and follow-up work within your appointment permissions.`}
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Active students" value={can("view_students") ? activeStudents.length : "—"} detail="Visible in your authorized division" icon={Users} />
          <SchoolMetric label="Active staff" value={can("view_staff") ? activeStaff.length : "—"} detail="Visible in your authorized division" icon={UserCog} />
          <SchoolMetric label="Teachers with assignments" value={can("view_staff") ? assignedTeacherCount : "—"} detail="Based on current assignment records" icon={ClipboardCheck} />
          <SchoolMetric label="Open follow-up tasks" value={can("manage_team_tasks") || can("assign_team_tasks") ? openTasks.length : "—"} detail="Tasks visible to your appointment" icon={ClipboardList} />
        </div>
        <SchoolPanel title="Your division and reporting line" description="You support the Division Director; this workspace does not replace the Director's authority.">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><p className="text-xs font-medium text-slate-500">Assigned division</p><p className="mt-1 text-base font-semibold capitalize text-slate-900">{appointment.division_scope?.replace(/_/g, " ") || "Not assigned"}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Grade coverage</p><p className="mt-1 text-base font-semibold text-slate-900">{divisionInfo?.coverage || "School-configured scope"}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Appointment begins</p><p className="mt-1 text-sm text-slate-800">{appointment.start_date}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Appointment ends</p><p className="mt-1 text-sm text-slate-800">{appointment.end_date || "No end date set"}</p></div>
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm leading-6 text-slate-600">Follow the Division Director's instructions, coordinate teachers and Team Leaders, monitor assigned operational work, and escalate decisions outside your granted permissions. The School Manager controls appointments and permission changes.</p>
        </SchoolPanel>
        {can("view_staff") && <SchoolPanel title="Teacher assignment coverage" description="A read-only view of the teacher assignments available to your authorized scope.">
          {activeStaff.filter((member) => member.school_role === "teacher").length ? <div className="space-y-2">
            {activeStaff.filter((member) => member.school_role === "teacher").map((member) => {
              const assignments = teacherAssignments.filter((item) => item.teacher_membership_id === member.id);
              return <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3">
                <div><p className="text-sm font-semibold text-slate-800">{memberName(member.id)}</p><p className="mt-1 text-xs text-slate-500">{assignments.length ? assignments.map((item) => `${sectionName(item.section_id)} · ${item.subject_name || item.assignment_kind}`).join("  |  ") : "No current teaching assignment is visible"}</p></div>
                <SchoolStatus value={assignments.length ? "assigned" : "needs review"} />
              </div>;
            })}
          </div> : <SchoolEmptyState title="No teachers visible" description="Teacher records will appear when they are available within your assigned division and permissions." />}
          {unassignedTeachers.length > 0 && <p className="mt-3 text-xs text-amber-700">{unassignedTeachers.length} teacher(s) have no assignment visible here. Confirm with the Division Director before requesting a change.</p>}
        </SchoolPanel>}
        <SchoolPanel title="Operational follow-up" description="Open the workflows granted to your appointment. Actions are checked again by the existing backend permissions.">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(can("view_attendance") || can("review_attendance")) && <button type="button" onClick={() => setPage("attendance")} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50">Attendance oversight<span className="mt-1 block text-xs font-normal text-slate-500">Review submitted class attendance</span></button>}
            {(can("view_academics") || can("review_assessments")) && <button type="button" onClick={() => setPage("academics")} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50">Academic follow-up<span className="mt-1 block text-xs font-normal text-slate-500">Track assessment and homework review</span></button>}
            {(can("manage_team_tasks") || can("assign_team_tasks")) && <button type="button" onClick={() => setPage("tasks")} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50">Team tasks<span className="mt-1 block text-xs font-normal text-slate-500">Assign or follow up on permitted tasks</span></button>}
            {(can("view_discipline") || can("review_discipline")) && <button type="button" onClick={() => setPage("discipline")} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50">Student support<span className="mt-1 block text-xs font-normal text-slate-500">Review support reports within scope</span></button>}
            {can("view_reports") && <button type="button" onClick={() => setPage("reports")} className="rounded-lg border border-slate-200 px-3 py-3 text-left text-sm font-semibold text-slate-800 hover:bg-slate-50">Division reports<span className="mt-1 block text-xs font-normal text-slate-500">Review available operational indicators</span></button>}
          </div>
        </SchoolPanel>
        <SchoolPanel title="Handoff summary" description="Export a concise division-scoped summary of current follow-up indicators for your review with the Division Director. The export includes counts and reporting scope only—not student names, sensitive notes, or record details.">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">Includes only indicator counts that your appointment is allowed to view, plus the report date and division scope.</p>
            <button type="button" onClick={exportCoordinationBrief} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Export handoff summary (CSV)</button>
          </div>
        </SchoolPanel>
        <SchoolPanel title="Division review queue" description="A live, read-only checklist assembled from the records already visible to your appointment. Open each authorized workflow to review and follow up.">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(can("view_attendance") || can("review_attendance")) && <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Attendance sessions needing follow-up</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{todaySessions.filter((session) => !["completed", "closed", "finalized"].includes(String(session.status).toLowerCase())).length}</p><button type="button" onClick={() => setPage("attendance")} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">Open attendance</button></div>}
            {(can("view_academics") || can("review_assessments")) && <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Assessments awaiting review</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{pendingAssessments.length}</p><button type="button" onClick={() => setPage("academics")} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">Open academic oversight</button></div>}
            {(can("view_discipline") || can("review_discipline")) && <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Student-support records</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{behaviorReports.length}</p><button type="button" onClick={() => setPage("discipline")} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">Open student support</button></div>}
            {(can("manage_team_tasks") || can("assign_team_tasks")) && <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Open operational tasks</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{openTasks.length}</p><button type="button" onClick={() => setPage("tasks")} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">Open team tasks</button></div>}
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Counts reflect the records returned by the existing school permissions and division scope. They are workflow indicators, not judgments about teacher or student performance. Escalate unresolved items to the Division Director.</p>
        </SchoolPanel>
        <SchoolPanel title="Authority boundaries">
          <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
            <li>Do not create or deactivate student or staff accounts.</li>
            <li>Do not change class sections, teacher assignments, division mappings or leadership appointments.</li>
            <li>Do not approve or publish official division results unless a separately authorized workflow explicitly grants that authority.</li>
            <li>Escalate staffing, student placement, disciplinary and academic-policy decisions to the Division Director or the responsible school leader.</li>
          </ul>
        </SchoolPanel>
      </div>
    );
  };

  const renderOverview = () => (
    <div className="space-y-5">
      <SchoolPageHeading
        title={isDivisionDirector || isViceDirector ? `${title} · ${divisionInfo?.coverage || scopeLabel}` : title}
        description={isDivisionDirector
          ? divisionFocusCopy[appointment.division_scope || "elementary"].description
          : isViceDirector
            ? `${activeSchool?.name || "School"} · ${divisionInfo?.coverage || scopeLabel}. Support the Division Director and coordinate assigned follow-up within your approved permissions.`
            : `${activeSchool?.name || "School"} · ${scopeLabel} · Your appointment is limited to its assigned permissions and school scope.`}
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {can("view_students") && <SchoolMetric label="Students in scope" value={activeStudents.length} detail="Active student memberships visible to your appointment" icon={Users} />}
        {can("view_staff") && <SchoolMetric label="Staff in scope" value={activeStaff.length} detail="Active staff memberships visible to your appointment" icon={UserCog} />}
        {(can("view_attendance") || can("review_attendance")) && <SchoolMetric label="Today's attendance sessions" value={todaySessions.length} detail="Sessions in your authorized scope" icon={CalendarCheck} />}
        {(can("view_academics") || can("review_assessments")) && <SchoolMetric label="Pending assessments" value={pendingAssessments.length} detail="Submissions awaiting academic review" icon={ClipboardCheck} />}
        {(can("manage_team_tasks") || can("assign_team_tasks")) && <SchoolMetric label="Team tasks" value={tasks.length} detail="Tasks visible to your assigned team or division" icon={ClipboardList} />}
      </div>
      {isDivisionDirector && (
        <SchoolPanel
          title={divisionFocusCopy[appointment.division_scope || "elementary"].heading}
          description={divisionFocusCopy[appointment.division_scope || "elementary"].supportingText}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-100 p-3">
              <p className="text-xs text-slate-500">Mapped grades</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{divisionGradeMappings.length}</p>
              <p className="mt-1 text-xs text-slate-500">{divisionGradeMappings.map((mapping) => mapping.grade_label).join(" · ") || "No grade mappings configured"}</p>
            </div>
            {(can("view_students") || can("view_curriculum") || can("view_academics")) && (
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Visible class sections</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{sections.length}</p>
                <p className="mt-1 text-xs text-slate-500">Configured sections in your division scope</p>
              </div>
            )}
            {(can("view_academics") || can("review_assessments")) && (
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Assessment submissions</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{assessments.length}</p>
                <p className="mt-1 text-xs text-slate-500">{pendingAssessments.length} awaiting review</p>
              </div>
            )}
            {(can("view_academics") || can("review_assessments")) && (
              <div className="rounded-lg border border-slate-100 p-3">
                <p className="text-xs text-slate-500">Homework assignments</p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{homework.length}</p>
                <p className="mt-1 text-xs text-slate-500">Existing assignments in the mapped grades</p>
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {can("view_students") && <button onClick={() => setPage("students")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Student directory</button>}
            {can("view_staff") && <button onClick={() => setPage("staff")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Staff directory</button>}
            {(can("view_attendance") || can("review_attendance")) && <button onClick={() => setPage("attendance")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Attendance oversight</button>}
            {(can("view_academics") || can("review_assessments") || can("review_results")) && <button onClick={() => setPage("academics")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Academic oversight</button>}
            {(can("assign_team_tasks") || can("manage_team_tasks")) && <button onClick={() => setPage("tasks")} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Team tasks</button>}
          </div>
        </SchoolPanel>
      )}
      <SchoolPanel title="Leadership appointment">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className="text-xs text-slate-500">Position</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900">{title}</p></div>
          <div><p className="text-xs text-slate-500">Scope</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900">{scopeLabel}</p></div>
          <div><p className="text-xs text-slate-500">Start date</p><p className="mt-1 text-sm font-medium text-slate-800">{appointment.start_date}</p></div>
          <div><p className="text-xs text-slate-500">End date</p><p className="mt-1 text-sm font-medium text-slate-800">{appointment.end_date || "No scheduled end date"}</p></div>
        </div>
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Granted permissions</p>
          <div className="flex flex-wrap gap-2">{(appointment.permissions || []).map((permission) => <span key={permission} className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">{permission.replace(/_/g, " ")}</span>)}</div>
        </div>
      </SchoolPanel>
      <SchoolPanel title="Scope and access">
        <p className="text-sm leading-6 text-slate-600">Your workspace only displays records the school database authorizes for this appointment. Division Directors are restricted to their mapped grades. Team Leaders are restricted to their assigned team and linked sections. The School Manager controls appointments and permissions.</p>
      </SchoolPanel>
      {isDivisionDirector && can("view_staff") && <div>{renderDivisionLeadership()}</div>}
    </div>
  );

  const renderStudents = () => {
    const currentYearId = academicYears.find((year) => year.is_current)?.id || academicYears[0]?.id;
    const availableSections = sections.filter((section) =>
      divisionGradeMappings.some((mapping) => mapping.grade_label === section.grade_label)
      && (!currentYearId || section.academic_year_id === currentYearId)
      && (!newStudentGrade || section.grade_label === newStudentGrade)
    );
    return (
      <div className="space-y-5">
        <SchoolPageHeading title={isDivisionDirector ? "Students & accounts" : "Students"} description={isDivisionDirector ? `Create student portal accounts, enroll students in your ${divisionInfo?.coverage || scopeLabel} division, connect existing parent portals, and manage the division student directory.` : `Student records visible within your ${scopeLabel} appointment.`} />
        {isDivisionDirector && <SchoolPanel title="Create a student portal account" description="The system generates the student's school username/code and a one-time temporary password. The student must change the password after first sign-in.">
          <form onSubmit={createDivisionStudent} className="grid gap-3 md:grid-cols-2">
            <label className="text-xs font-medium text-slate-600">Student full name
              <input required minLength={2} maxLength={160} value={newStudentName} onChange={(event) => setNewStudentName(event.target.value)} placeholder="Enter full name" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
            </label>
            <label className="text-xs font-medium text-slate-600">Age at enrollment
              <input required type="number" min={3} max={120} step={1} value={newStudentAge} onChange={(event) => setNewStudentAge(event.target.value)} placeholder="Age" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
            </label>
            <label className="text-xs font-medium text-slate-600">Grade
              <select required value={newStudentGrade} onChange={(event) => { setNewStudentGrade(event.target.value); setNewStudentSectionId(""); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800">
                <option value="">Choose mapped grade</option>
                {divisionGradeMappings.map((mapping) => <option key={mapping.id} value={mapping.grade_label}>{mapping.grade_label}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">Class / section
              <select required value={newStudentSectionId} onChange={(event) => setNewStudentSectionId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800">
                <option value="">Choose class section</option>
                {availableSections.map((section) => <option key={section.id} value={section.id}>{section.grade_label} · {section.section_name}</option>)}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 md:col-span-2">Parent portal username(s), optional
              <input value={newStudentParentUsernames} onChange={(event) => setNewStudentParentUsernames(event.target.value)} placeholder="Existing parent usernames, separated by commas" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
              <span className="mt-1 block text-[11px] font-normal text-slate-500">Each username must belong to an active parent account in this school. Parent-child links are checked against your division.</span>
            </label>
            {newStudentError && <p role="alert" className="md:col-span-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{newStudentError}</p>}
            <div className="md:col-span-2"><button type="submit" disabled={newStudentCreating || !divisionGradeMappings.length || !availableSections.length} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><UserPlus className="h-4 w-4" />{newStudentCreating ? "Creating student account…" : "Create student account"}</button></div>
          </form>
          {newStudentCredentials && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><KeyRound className="h-4 w-4" />Student login credentials — save now</div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div><p className="text-xs text-emerald-800">Student code / username</p><p className="mt-1 break-all font-mono text-sm font-bold text-emerald-950">{newStudentCredentials.username}</p></div>
              <div><p className="text-xs text-emerald-800">Temporary password</p><p className="mt-1 break-all font-mono text-sm font-bold text-emerald-950">{newStudentCredentials.initial_password}</p></div>
              <div><p className="text-xs text-emerald-800">Student number</p><p className="mt-1 font-mono text-sm font-bold text-emerald-950">{newStudentCredentials.student_id ?? "Created"}</p></div>
            </div>
            <p className="mt-2 text-xs text-emerald-800">Credentials are shown once. Share them securely with the student and parent.</p>
          </div>}
        </SchoolPanel>}
        <SchoolPanel title="Division student directory" description="Current and former student enrollments in your mapped grades. Transfers and withdrawals remain available for historical reference.">
          {divisionStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">School code</th><th className="pb-2">Grade</th><th className="pb-2">Section</th><th className="pb-2">Status</th><th className="pb-2">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{divisionStudents.map((student) => {
            const canManageEnrollment = isDivisionDirector && ["active", "suspended"].includes(student.status);
            const placementOpen = studentPlacementId === student.id;
            const lifecycleOpen = studentLifecycleId === student.id;
            const currentYearId = academicYears.find((year) => year.is_current)?.id || academicYears[0]?.id;
            const destinationSections = sections.filter((section) =>
              divisionGradeMappings.some((mapping) => mapping.grade_label === section.grade_label)
              && (!currentYearId || section.academic_year_id === currentYearId)
            );
            return <React.Fragment key={student.id}>
              <tr>
                <td className="py-3 font-medium text-slate-800">{memberName(student.id)}{student.end_reason && <p className="mt-1 max-w-[220px] text-xs font-normal text-slate-500">{student.end_reason}</p>}</td>
                <td className="py-3 font-mono text-xs text-slate-600">{student.school_username || "—"}</td>
                <td className="py-3 text-slate-600">{student.grade_label || "—"}</td>
                <td className="py-3 text-slate-600">{sectionName(student.section_id)}</td>
                <td className="py-3"><SchoolStatus value={student.status} /></td>
                <td className="py-3"><div className="flex flex-wrap gap-2">
                  {canManageEnrollment && <button type="button" onClick={() => { setStudentPlacementId(placementOpen ? null : student.id); setStudentPlacementSectionId(student.section_id || ""); setStudentLifecycleId(null); }} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700">Change class</button>}
                  {canManageEnrollment && <button type="button" onClick={() => { setStudentLifecycleId(lifecycleOpen ? null : student.id); setStudentLifecycleReason(""); setStudentPlacementId(null); }} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700">Record exit</button>}
                  {!canManageEnrollment && <span className="text-xs text-slate-500">Historical record</span>}
                </div></td>
              </tr>
              {placementOpen && <tr><td colSpan={6} className="bg-slate-50 p-3"><div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <label className="text-xs font-medium text-slate-600">New class section
                  <select value={studentPlacementSectionId} onChange={(event) => setStudentPlacementSectionId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800">
                    <option value="">Choose section</option>
                    {destinationSections.map((section) => <option key={section.id} value={section.id}>{section.grade_label} · {section.section_name}</option>)}
                  </select>
                </label>
                <div className="flex gap-2"><button type="button" onClick={() => setStudentPlacementId(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button><button type="button" onClick={() => void updateDivisionStudentPlacement()} disabled={studentPlacementSaving || !studentPlacementSectionId} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{studentPlacementSaving ? "Saving…" : "Save placement"}</button></div>
              </div><p className="mt-2 text-xs text-slate-500">Only current-year sections mapped to your division are available. Earlier assessment and report records are retained.</p></td></tr>}
              {lifecycleOpen && <tr><td colSpan={6} className="bg-slate-50 p-3"><div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">Enrollment outcome
                  <select value={studentLifecycleStatus} onChange={(event) => setStudentLifecycleStatus(event.target.value as typeof studentLifecycleStatus)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800"><option value="transferred">Transferred to another school</option><option value="graduated">Graduated</option><option value="deactivated">Withdrawn / deactivated</option></select>
                </label>
                <label className="text-xs font-medium text-slate-600">Reason (required)
                  <input value={studentLifecycleReason} onChange={(event) => setStudentLifecycleReason(event.target.value)} minLength={5} maxLength={500} placeholder="Record the reason for this enrollment change" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
                </label>
                <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" onClick={() => setStudentLifecycleId(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button><button type="button" onClick={() => void updateDivisionStudentStatus()} disabled={studentLifecycleSaving || studentLifecycleReason.trim().length < 5} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{studentLifecycleSaving ? "Saving…" : "Confirm enrollment change"}</button></div>
              </div><p className="mt-2 text-xs text-amber-700">This ends the active enrollment and parent access to this student’s school records. Historical student and academic records are retained.</p></td></tr>}
            </React.Fragment>;
          })}</tbody></table></div> : <SchoolEmptyState title="No students in this division yet" description={isDivisionDirector ? "Create the first student portal account above." : "Student records will appear here when assigned to your authorized scope."} />}
        </SchoolPanel>
      </div>
    );
  };

  const renderStaff = () => {
    const staffRows = isDivisionDirector
      ? activeStaff.filter((member) => member.school_role === "teacher" && !divisionTeamLeaders.some((leader) => leader.membership_id === member.id))
      : activeStaff;
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Staff and teachers" description="Teacher assignments and Team Leader coverage within your authorized division." />
        <SchoolPanel title={isDivisionDirector ? "Teacher assignment register" : "Staff directory"} description={isDivisionDirector ? "Current class, subject and Team Leader assignments for active teachers in your division." : "Staff memberships visible to your division or assigned Team Leader scope."}>
          {staffRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Teacher</th><th className="pb-2">Class / section</th><th className="pb-2">Subject / role</th><th className="pb-2">Team Leader</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{staffRows.map((member) => {
            const assignments = teacherAssignments.filter((item) => item.teacher_membership_id === member.id);
            const leaders = teamAssignments.filter((item) => item.membership_id === member.id).map((item) => divisionAppointments.find((appointment) => appointment.id === item.appointment_id)).filter(Boolean);
            return <tr key={member.id}>
              <td className="py-3 font-medium text-slate-800">{memberName(member.id)}<p className="mt-1 text-xs font-normal text-slate-500">{member.school_username || "—"}</p></td>
              <td className="py-3 text-slate-600">{assignments.length ? assignments.map((item) => <p key={item.id}>{sectionName(item.section_id)}</p>) : "No teaching assignment"}</td>
              <td className="py-3 text-slate-600">{assignments.length ? assignments.map((item) => <p key={item.id}>{item.assignment_kind === "homeroom" ? "Homeroom" : item.subject_name}</p>) : "—"}</td>
              <td className="py-3 text-slate-600">{leaders.length ? leaders.map((leader) => <p key={leader.id}>{leader.team_name || "Team"} · {memberName(leader.membership_id)}</p>) : "—"}</td>
              <td className="py-3"><SchoolStatus value={member.status} /></td>
            </tr>;
          })}</tbody></table></div> : <SchoolEmptyState title="No active teachers in this scope" description="Active teachers and their class assignments will appear here when provisioned for your division." />}
        </SchoolPanel>
        {isDivisionDirector && <SchoolPanel title="Team Leader coverage" description="Team Leaders and the teachers assigned to each team.">
          {divisionTeamLeaders.length ? <div className="divide-y divide-slate-100">{divisionTeamLeaders.map((leader) => {
            const assignedTeachers = teamAssignments.filter((item) => item.appointment_id === leader.id).map((item) => members.find((member) => member.id === item.membership_id)).filter((member) => member?.status === "active");
            return <div key={leader.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold text-slate-800">{memberName(leader.membership_id)}</p><p className="mt-1 text-xs text-slate-500">{leader.team_name || "Team"} · {assignedTeachers.length} active teacher(s)</p><p className="mt-1 text-xs text-slate-600">{assignedTeachers.map((teacher) => memberName(teacher!.id)).join(", ") || "No active teachers assigned"}</p></div><SchoolStatus value={leader.status} /></div>;
          })}</div> : <SchoolEmptyState title="No Team Leaders appointed" description="Team Leader appointments will appear here when assigned by the School Manager." />}
        </SchoolPanel>}
      </div>
    );
  };

  const renderAttendance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Attendance oversight" description="Attendance sessions and records from the grades or team your appointment covers." />
      <div className="grid gap-3 sm:grid-cols-4">{["present", "absent", "late", "excused"].map((status) => <SchoolMetric key={status} label={status} value={attendanceRecords.filter((record) => record.attendance_status === status).length} detail="Visible attendance records" icon={CalendarCheck} />)}</div>
      <SchoolPanel title="Recent attendance sessions">
        {attendanceSessions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Date</th><th className="pb-2">Section</th><th className="pb-2">Records</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{attendanceSessions.map((session) => <tr key={session.id}><td className="py-3 text-slate-700">{session.attendance_date}</td><td className="py-3 text-slate-600">{sectionName(session.section_id)}</td><td className="py-3 text-slate-600">{attendanceRecords.filter((record) => record.session_id === session.id).length}</td><td className="py-3"><SchoolStatus value={session.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No attendance sessions" description="Attendance records will appear here when teachers submit them." />}
      </SchoolPanel>
      {can("review_attendance") && <SchoolPanel title="Attendance corrections" description="Corrections require a reason and are written to the leadership audit history.">
        {attendanceRecords.length ? <div className="space-y-3">{attendanceRecords.slice(0, 50).map((record) => {
          const session = attendanceSessions.find((item) => item.id === record.session_id);
          const draft = attendanceDrafts[record.id] || { status: record.attendance_status, note: record.note || "", reason: "" };
          return <div key={record.id} className="rounded-lg border border-slate-100 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">{memberName(record.student_membership_id)}</p><p className="mt-1 text-xs text-slate-500">{session?.attendance_date || "—"} · {sectionName(session?.section_id || null)}</p></div><SchoolStatus value={record.attendance_status} /></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="text-xs font-medium text-slate-600">Attendance status<select value={draft.status} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [record.id]: { ...draft, status: event.target.value } }))} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select></label>
              <label className="text-xs font-medium text-slate-600">Attendance note<input value={draft.note} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [record.id]: { ...draft, note: event.target.value } }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Optional note" /></label>
              <label className="text-xs font-medium text-slate-600 sm:col-span-2">Reason for correction<input value={draft.reason} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [record.id]: { ...draft, reason: event.target.value } }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="Required — explain why the original record is being corrected" /></label>
            </div>
            <div className="mt-3"><button onClick={() => void reviewAttendance(record.id, record.attendance_status, record.note)} disabled={draft.status === record.attendance_status && draft.note === (record.note || "")} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Save correction</button></div>
          </div>;
        })}</div> : <SchoolEmptyState title="No attendance records to correct" description="Records will appear here after teachers submit attendance." />}
      </SchoolPanel>}
    </div>
  );

  const renderAcademics = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Academic oversight" description="Assessment and homework progress within your authorized school scope." />
      <SchoolPanel title="Assessment submissions">
        {assessments.length ? <div className="space-y-2">{assessments.map((item) => <div key={item.id} className="rounded-lg border border-slate-100 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name} · {sectionName(item.section_id)}</p></div><SchoolStatus value={item.status} /></div>{can("review_assessments") && item.status === "submitted" && <div className="mt-3 flex flex-col gap-2"><input value={reviewFeedback[item.id] || ""} onChange={(event) => setReviewFeedback((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Optional review feedback" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-2"><button onClick={() => void reviewAssessment(item.id, true)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Approve assessment</button><button onClick={() => void reviewAssessment(item.id, false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Return to teacher</button></div></div>}</div>)}</div> : <SchoolEmptyState title="No assessments in scope" description="Teacher assessment submissions will appear here." />}
      </SchoolPanel>
      <SchoolPanel title="Homework oversight">
        {homework.length ? <div className="space-y-2">{homework.map((item) => <div key={item.id} className="rounded-lg border border-slate-100 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name} · {sectionName(item.section_id)} · Due {item.due_at ? new Date(item.due_at).toLocaleDateString() : "—"}</p></div><SchoolStatus value={item.status} /></div>{can("review_assessments") && item.status === "pending" && <div className="mt-3 flex flex-col gap-2"><input value={reviewFeedback[item.id] || ""} onChange={(event) => setReviewFeedback((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Optional review feedback" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-2"><button onClick={() => void reviewHomework(item.id, true)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Approve homework</button><button onClick={() => void reviewHomework(item.id, false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Return to teacher</button></div></div>}</div>)}</div> : <SchoolEmptyState title="No homework records in scope" description="Homework assignments will appear here." />}
      </SchoolPanel>
      {can("review_assessments") && <SchoolPanel title="Pending quizzes and library resources" description="Review school quizzes and uploaded learning resources within your active division permissions.">
        {contentReviews.length ? <div className="space-y-3">{contentReviews.map((item) => (
          <div key={`${item.content_type}:${item.content_id}`} className="rounded-lg border border-slate-100 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.content_type === "quiz" ? "School quiz" : "Library resource"} · {item.subject_name} · {item.grade_label} · {sectionName(item.section_id)}</p><p className="mt-1 text-xs text-slate-500">Submitted by {item.submitted_by_name} · {new Date(item.submitted_at).toLocaleDateString()}</p></div><SchoolStatus value="pending" /></div>
            <input value={reviewFeedback[item.content_id] || ""} onChange={(event) => setReviewFeedback((current) => ({ ...current, [item.content_id]: event.target.value }))} placeholder="Optional review feedback" className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void reviewContentItem(item, true)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Approve</button><button onClick={() => void reviewContentItem(item, false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Return to teacher</button></div>
          </div>
        ))}</div> : <SchoolEmptyState title="No pending quizzes or resources" description="Teacher-submitted school quizzes and library resources will appear here when they need review." />}
      </SchoolPanel>}
      {can("review_results") && <SchoolPanel title="Marks and results oversight" description="Marks visible to your appointment. Official calculation and publication remain with the authorized school academic leadership workflow.">
        {marks.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Assessment</th><th className="pb-2">Class</th><th className="pb-2">Score</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{marks.map((mark) => { const student = members.find((item) => item.id === mark.student_membership_id); const assessment = assessments.find((item) => item.id === mark.assessment_id); return <tr key={mark.id}><td className="py-3 font-medium text-slate-800">{memberName(mark.student_membership_id)}</td><td className="py-3 text-slate-600">{assessment?.title || "Assessment"}</td><td className="py-3 text-slate-600">{student?.grade_label || "—"}</td><td className="py-3 tabular-nums text-slate-700">{mark.score ?? "—"}</td><td className="py-3"><SchoolStatus value={mark.status} /></td></tr>; })}</tbody></table></div> : <SchoolEmptyState title="No marks available" description="Teacher-entered marks will appear here when records are available within your scope." />}
      </SchoolPanel>}

    </div>
  );

  const renderResults = () => {
    const selectedTerm = resultTerms.find((term) => term.id === selectedResultTermId);
    const incompleteCount = termResults.filter((item) => item.status === "incomplete").length;
    const calculatedCount = termResults.filter((item) => item.status === "calculated").length;
    const publishedCount = termResults.filter((item) => item.status === "published").length;
    const canPublish = termResults.length > 0 && incompleteCount === 0 && calculatedCount > 0;
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Academic results & publication" description={`Review academic results for your ${divisionInfo?.coverage || scopeLabel} division after teachers have recorded and submitted their marks.`} />
        <SchoolPanel title="Select academic term" description="Only results belonging to your assigned division are available in this workspace.">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto] sm:items-end">
            <label className="text-xs font-medium text-slate-600">Academic term
              <select value={selectedResultTermId} onChange={(event) => setSelectedResultTermId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800">
                <option value="">Choose term</option>
                {resultTerms.map((term) => <option key={term.id} value={term.id}>{term.name} · Term {term.term_number}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void runTermResultAction("calculate")} disabled={!selectedResultTermId || termResultActionLoading} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{termResultActionLoading ? "Processing…" : "Calculate / refresh"}</button>
            <button type="button" onClick={() => void runTermResultAction("publish")} disabled={!canPublish || termResultActionLoading} className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 disabled:opacity-50">Publish division results</button>
            <button type="button" onClick={exportDivisionResultsCsv} disabled={!termResults.length} className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Export CSV</button>
          </div>
          {selectedTerm && <p className="mt-2 text-xs text-slate-500">{selectedTerm.starts_on} – {selectedTerm.ends_on} · {termResults.length} subject result records</p>}
        </SchoolPanel>
        {termResultsError && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{termResultsError}</div>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Student results" value={studentTermSummaries.length} detail="Students with a subject result row" icon={Users} />
          <SchoolMetric label="Calculated" value={calculatedCount} detail="Subject results ready for publication" icon={ClipboardCheck} />
          <SchoolMetric label="Incomplete" value={incompleteCount} detail="Missing required marks or grading inputs" icon={RefreshCw} />
          <SchoolMetric label="Published" value={publishedCount} detail="Visible to students and connected parents" icon={FileBarChart} />
        </div>
        <SchoolPanel title="Student term averages and ranks" description="Overall average is calculated from the student's subject averages. Overall rank follows the configured grade-or-section ranking scope.">
          {termResultsLoading ? <p className="text-sm text-slate-500">Loading term results…</p> : studentTermSummaries.length ? (
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Grade / section</th><th className="pb-2">Subjects</th><th className="pb-2">Overall average</th><th className="pb-2">Overall rank</th><th className="pb-2">Publication</th></tr></thead><tbody className="divide-y divide-slate-100">{studentTermSummaries.map((item) => <tr key={`${item.student_membership_id}:${item.section_id}`}><td className="py-3 font-medium text-slate-800">{memberName(item.student_membership_id)}</td><td className="py-3 text-slate-600">{item.grade_label} · {sectionName(item.section_id)}</td><td className="py-3 tabular-nums text-slate-600">{item.result_count}</td><td className="py-3 tabular-nums font-semibold text-slate-800">{item.incomplete_count || item.overall_average === null ? "Incomplete" : item.overall_average.toFixed(2) + "%"}</td><td className="py-3 tabular-nums text-slate-700">{item.overall_rank ? "#" + item.overall_rank : "—"}</td><td className="py-3"><SchoolStatus value={item.incomplete_count ? "incomplete" : item.published_count === item.result_count ? "published" : "calculated"} /></td></tr>)}</tbody></table></div>
          ) : <SchoolEmptyState title={selectedTerm ? "No calculated results for this division" : "Choose an academic term"} description={selectedTerm ? "After teachers submit marks and required academic reviews are complete, calculate term results to preview averages and ranks." : "Select a term to review your division's academic results."} />}
        </SchoolPanel>
        <SchoolPanel title="Subject results" description="Subject averages and ranks use approved teacher marks and the school's configured grading weights.">
          {termResults.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Grade / section</th><th className="pb-2">Subject</th><th className="pb-2">Average</th><th className="pb-2">Letter</th><th className="pb-2">Subject rank</th><th className="pb-2">Status</th><th className="pb-2">Correction</th></tr></thead><tbody className="divide-y divide-slate-100">{termResults.map((item) => <tr key={item.id}><td className="py-3 font-medium text-slate-800">{memberName(item.student_membership_id)}</td><td className="py-3 text-slate-600">{item.grade_label} · {sectionName(item.section_id)}</td><td className="py-3 text-slate-600">{item.subject_name}</td><td className="py-3 tabular-nums text-slate-700">{item.average_score === null ? "—" : Number(item.average_score).toFixed(2) + "%"}</td><td className="py-3 text-slate-600">{item.letter_grade || "—"}</td><td className="py-3 tabular-nums text-slate-600">{item.rank_position ? "#" + item.rank_position : "—"}</td><td className="py-3"><SchoolStatus value={item.status} /></td><td className="py-3">{item.status === "published" ? <button type="button" onClick={() => void reopenTermResult(item)} disabled={termResultActionLoading} className="rounded-md border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-800 disabled:opacity-50">Reopen</button> : <span className="text-xs text-slate-400">—</span>}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No subject results yet" description="Calculated teacher-mark results will appear here." />}
        </SchoolPanel>
        <SchoolPanel title="Publication & correction history" description="Every calculation, publication, and reopening is recorded with its before-and-after state.">
          {termResultEvents.length ? <div className="space-y-2">{termResultEvents.map((event) => <div key={event.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-100 p-3"><div><p className="text-sm font-semibold capitalize text-slate-800">{event.event_type} · {event.subject_name}</p><p className="mt-1 text-xs text-slate-500">{event.grade_label} · {new Date(event.created_at).toLocaleString()}</p>{event.reason && <p className="mt-2 text-sm text-slate-600">Reason: {event.reason}</p>}</div><SchoolStatus value={event.event_type} /></div>)}</div> : <SchoolEmptyState title="No result history yet" description="Calculation and publication events will appear here after the first result workflow action." />}
        </SchoolPanel>
        <SchoolPanel title="Publication rules"><p className="text-sm leading-6 text-slate-600">Calculation uses existing assessment-category weights, approved teacher assessments and marks, required-category policy, grade scales and rank scope. Publication is blocked while any subject result in your division is incomplete. Once published, student and linked parent portals can read the published results. This workspace cannot publish another division's results.</p></SchoolPanel>
      </div>
    );
  };

  const renderTasks = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Team tasks" description="Work assigned to staff members within your leadership team or division." />
      {can("assign_team_tasks") && <SchoolPanel title="Assign a team task">
        <form onSubmit={createTeamTask} className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">Teacher in your scope
            <select required value={taskTargetId} onChange={(event) => setTaskTargetId(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
              <option value="">Choose teacher</option>{members.filter((member) => member.school_role === "teacher" && member.status === "active").map((member) => <option key={member.id} value={member.id}>{memberName(member.id)}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">Due date
            <input type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">Task title
            <input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" placeholder="e.g. Submit the weekly lesson coverage report" />
          </label>
          <label className="text-xs font-medium text-slate-600 sm:col-span-2">Instructions
            <textarea value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <div className="sm:col-span-2"><button type="submit" className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Assign task</button></div>
        </form>
      </SchoolPanel>}
      <SchoolPanel title="Task register">
        {tasks.length ? <div className="space-y-2">{tasks.map((task) => <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 p-3"><div><p className="text-sm font-semibold text-slate-800">{task.title}</p><p className="mt-1 text-xs text-slate-500">{memberName(task.assigned_to_membership_id)} · Due {task.due_date || "Not set"}</p></div><div className="flex flex-wrap items-center gap-2"><SchoolStatus value={task.status} />{can("assign_team_tasks") && task.status === "submitted" && <><button onClick={() => void reviewTeamTask(task.id, "verified")} className="rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white">Verify</button><button onClick={() => void reviewTeamTask(task.id, "returned")} className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700">Return</button></>}</div></div>)}</div> : <SchoolEmptyState title="No team tasks" description="Tasks assigned within your scope will appear here." />}
      </SchoolPanel>
    </div>
  );

  const renderDiscipline = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Student support" description="Behavior and student-support reports within your appointed scope." />
      <SchoolPanel title="Behavior reports">
        {behaviorReports.length ? <div className="space-y-3">{behaviorReports.map((report) => <div key={report.id} className="rounded-lg border border-slate-100 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-800">{memberName(report.student_membership_id)} · {report.report_type}</p><SchoolStatus value={report.status} /></div><p className="mt-1 text-xs text-slate-500">{sectionName(report.section_id)} · {report.severity} severity · {new Date(report.created_at).toLocaleDateString()}</p><p className="mt-2 text-sm text-slate-700">{report.description}</p>{can("review_discipline") && report.status === "pending" && <div className="mt-3 space-y-2"><input value={reviewFeedback[report.id] || ""} onChange={(event) => setReviewFeedback((current) => ({ ...current, [report.id]: event.target.value }))} placeholder="Optional review note" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /><div className="flex flex-wrap gap-2"><button onClick={() => void reviewBehavior(report.id, true)} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white">Approve report</button><button onClick={() => void reviewBehavior(report.id, false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Reject report</button></div></div>}</div>)}</div> : <SchoolEmptyState title="No student support reports" description="Teacher-submitted behavior reports will appear here." />}
      </SchoolPanel>
    </div>
  );

  const renderReports = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Reports" description="Operational indicators calculated from records visible to your appointment." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {can("view_students") && <SchoolMetric label="Students" value={activeStudents.length} detail="Visible active students" icon={Users} />}
        {can("view_staff") && <SchoolMetric label="Staff" value={activeStaff.length} detail="Visible active staff" icon={UserCog} />}
        {can("view_attendance") && <SchoolMetric label="Attendance records" value={attendanceRecords.length} detail="Visible records" icon={CalendarCheck} />}
        {(can("view_academics") || can("review_assessments")) && <SchoolMetric label="Assessments" value={assessments.length} detail="Visible submissions" icon={ClipboardCheck} />}
      </div>
      <SchoolPanel title="Academic results report" description="A division-only snapshot for the currently selected academic term.">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500">{resultTerms.find((term) => term.id === selectedResultTermId)?.name || "No term selected"}</p>
          <button type="button" onClick={exportDivisionResultsCsv} disabled={!termResults.length} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Export results CSV</button>
        </div>
        {termResults.length ? <div className="grid gap-3 sm:grid-cols-3">
          <SchoolMetric label="Published subject results" value={termResults.filter((item) => item.status === "published").length} detail="Officially released" icon={FileBarChart} />
          <SchoolMetric label="Incomplete subject results" value={termResults.filter((item) => item.status === "incomplete").length} detail="Need mark or grading follow-up" icon={RefreshCw} />
          <SchoolMetric label="Average subject score" value={(() => { const scores = termResults.filter((item) => item.average_score !== null); return scores.length ? (scores.reduce((sum, item) => sum + Number(item.average_score), 0) / scores.length).toFixed(2) + "%" : "—"; })()} detail="Across calculated rows in this division" icon={ClipboardCheck} />
        </div> : <SchoolEmptyState title="No term results to report" description="Select a term and calculate results to populate the division report." />}
      </SchoolPanel>
      <SchoolPanel title="Reporting boundary"><p className="text-sm leading-6 text-slate-600">These figures are scoped to the records your appointment can read. They are not school-wide totals unless your appointment covers the whole school.</p></SchoolPanel>
    </div>
  );

  let content: React.ReactNode;
  switch (page) {
    case "my_leave": content = ["admin", "teacher", "finance"].includes(membership.school_role) && schoolId ? <><SchoolPageHeading title="My Leave" description="Submit leave requests and follow their review status." /><SchoolStaffLeaveWorkspace schoolId={schoolId} membershipId={membership.id} /></> : renderOverview(); break;
    case "students": content = can("view_students") ? renderStudents() : renderOverview(); break;
    case "staff": content = can("view_staff") ? renderStaff() : renderOverview(); break;
    case "attendance": content = can("view_attendance") || can("review_attendance") ? renderAttendance() : renderOverview(); break;
    case "academics": content = can("view_academics") || can("review_assessments") || can("review_results") || can("view_curriculum") ? renderAcademics() : renderOverview(); break;
    case "results": content = isDivisionDirector && can("review_results") ? renderResults() : renderOverview(); break;
    case "discipline": content = can("view_discipline") || can("review_discipline") ? renderDiscipline() : renderOverview(); break;
    case "tasks": content = can("manage_team_tasks") || can("assign_team_tasks") ? renderTasks() : renderOverview(); break;
    case "reports": content = can("view_reports") ? renderReports() : renderOverview(); break;
    case "leadership": content = isDivisionDirector && can("view_staff") ? renderDivisionLeadership() : renderOverview(); break;
    case "people": content = isDivisionDirector && can("view_staff") ? renderDivisionPeople() : renderOverview(); break;
    case "sections": content = isDivisionDirector ? renderClassSections() : renderOverview(); break;
    case "coordination": content = isViceDirector && can("view_staff") ? renderViceDirectorCoordination() : renderOverview(); break;
    case "student_oversight": content = isViceDirector && can("view_students") ? <ViceDirectorStudentOversight students={activeStudents} sections={sections} attendanceSessions={attendanceSessions} attendanceRecords={attendanceRecords} behaviorReports={behaviorReports} assessments={assessments} canAttendance={can("view_attendance") || can("review_attendance")} canSupport={can("view_discipline") || can("review_discipline")} canAcademic={can("view_academics") || can("review_assessments")} /> : renderOverview(); break;\n    case "staff_oversight": content = isViceDirector && can("view_staff") ? <ViceDirectorStaffOversight staff={activeStaff} assignments={teacherAssignments} sections={sections} profileNames={Object.fromEntries(Object.entries(profiles).map(([userId,p])=>[userId,p?.name||""]))} /> : renderOverview(); break;\n    case "academic_monitoring": content = isViceDirector && (can("view_academics") || can("review_assessments")) ? <ViceDirectorAcademicMonitoring assessments={assessments} homework={homework} sections={sections} canReview={can("review_assessments")} /> : renderOverview(); break;
    case "escalations": content = (isViceDirector || isDivisionDirector) && appointment.division_scope ? <ViceDirectorEscalations schoolId={schoolId || ""} divisionScope={appointment.division_scope} canReview={isDivisionDirector} /> : renderOverview(); break;
    case "notifications": content = isDivisionDirector && (can("view_students") || can("view_staff")) ? <DivisionDirectorNotifications schoolId={schoolId || ""} divisionScope={appointment.division_scope || ""} members={members} sections={sections} gradeMappings={divisionGradeMappings} profiles={profiles} canViewStudents={can("view_students")} canViewStaff={can("view_staff")} /> : renderOverview(); break;
    default: content = renderOverview();
  }

  return (
    <SchoolPortalShell
      role={membership.school_role}
      roleLabelOverride={title}
      title={title}
      navItems={navItems}
      activeItem={page}
      onNavigate={(next) => setPage(next as LeadershipPage)}
      headerActions={<button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />Refresh</button>}
    >
      {loading && <div className="mb-3 text-xs text-slate-500">Refreshing authorized school records…</div>}
      {loadError && <div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{loadError}</div>}
      {content}
      <div className="mt-6 flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-500"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />Read access is enforced by school-level row policies. This workspace does not grant permissions beyond the appointment issued by the School Manager.</div>
    </SchoolPortalShell>
  );
}

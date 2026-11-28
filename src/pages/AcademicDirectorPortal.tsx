import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, BookOpen, BookOpenCheck, ClipboardCheck, Layers, Users, CalendarDays, CalendarCheck,
  RefreshCw, GraduationCap, Network, CheckCircle2, Search, Trophy, UserRound, Activity, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import { useSchoolLeadership } from "@/components/school/SchoolLeadershipGate";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import AcademicDirectorTeacherPerformance from "@/components/school/AcademicDirectorTeacherPerformance";
import AcademicDirectorCurriculumCoverage from "@/components/school/AcademicDirectorCurriculumCoverage";
import AcademicDirectorEvents from "@/components/school/AcademicDirectorEvents";
import AcademicDirectorQuestionBank from "@/components/school/AcademicDirectorQuestionBank";
import AcademicDirectorChallengeReadiness from "@/components/school/AcademicDirectorChallengeReadiness";
import AcademicDirectorSchoolRankings from "@/components/school/AcademicDirectorSchoolRankings";
import AcademicDirectorReports from "@/components/school/AcademicDirectorReports";
import AcademicDirectorInterventions from "@/components/school/AcademicDirectorInterventions";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton,
} from "@/components/school/SchoolPortalPrimitives";

type Page = "overview" | "students" | "teachers" | "teacher_performance" | "performance" | "app_performance" | "divisions" | "assessments" | "curriculum" | "curriculum_coverage" | "events" | "question_bank" | "challenge_readiness" | "rankings" | "reports" | "interventions" | "leadership";

const divisions = [
  { id: "kg", label: "KG", coverage: "Nursery through KG 2" },
  { id: "elementary", label: "Elementary", coverage: "Grades 1–6" },
  { id: "middle_school", label: "Middle School", coverage: "Grades 7–8" },
  { id: "high_school", label: "High School", coverage: "Grades 9–12" },
] as const;

const divisionLabel = (value: string | null) =>
  divisions.find((division) => division.id === value)?.label || "Unmapped";

export default function AcademicDirectorPortal() {
  const { activeSchool } = useSchoolPortal();
  const { appointment, membership } = useSchoolLeadership();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  // Respect the exact permission set granted to this appointment; never widen it in the client.
  const permissions = useMemo(() => new Set(appointment.permissions || []), [appointment.permissions]);
  const can = (permission: string) => permissions.has(permission);
  const canManageAcademicEvents = Array.isArray(appointment.permissions) && appointment.permissions.includes("manage_meetings");

  const [page, setPage] = useState<Page>("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mappings, setMappings] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [assessments, setAssessments] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [contentReviews, setContentReviews] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [termResults, setTermResults] = useState<any[]>([]);
  const [appAnalytics, setAppAnalytics] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [directorySearch, setDirectorySearch] = useState("");
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [leaders, setLeaders] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
    const requests: Record<string, Promise<any>> = {
      mappings: db.from("school_division_grade_mappings")
        .select("id,division_scope,grade_label")
        .eq("school_id", schoolId)
        .order("grade_label"),
    };
    if (can("view_app_analytics")) {
      requests.appAnalytics = db.rpc("school_academic_director_app_analytics", { p_school_id: schoolId });
    }
    if (can("view_staff")) {
      requests.teacherAssignments = db.from("school_teacher_assignments")
        .select("teacher_membership_id,section_id,subject_name,assignment_kind")
        .eq("school_id", schoolId)
        .limit(2000);
    }
    if (can("view_students") || can("view_staff")) {
      requests.members = db.from("school_memberships")
        .select("id,user_id,school_role,status,grade_label,section_id,school_username")
        .eq("school_id", schoolId)
        .eq("status", "active");
    }
    if (can("view_students") || can("view_curriculum") || can("view_academics") || can("review_assessments") || can("review_results") || can("view_attendance")) {
      requests.sections = db.from("school_sections")
        .select("id,grade_label,section_name,academic_year_id")
        .eq("school_id", schoolId)
        .order("grade_label");
    }
    if (can("view_academics") || can("review_assessments")) {
      requests.assessments = db.from("school_assessments")
        .select("id,title,subject_name,section_id,status,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(500);
      requests.homework = db.from("school_homework_assignments")
        .select("id,title,section_id,subject_name,due_at,status,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (can("review_assessments")) {
        requests.contentReviews = db.rpc("school_list_pending_content_reviews", { p_school_id: schoolId });
      }
    }
    if (can("review_results")) {
      requests.terms = db.from("school_terms")
        .select("id,name,term_number,starts_on,ends_on")
        .eq("school_id", schoolId)
        .order("starts_on", { ascending: false });
      requests.termResults = db.from("school_term_results")
        .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,updated_at")
        .eq("school_id", schoolId)
        .order("updated_at", { ascending: false, nullsFirst: false })
        .limit(2000);
      requests.marks = db.from("school_student_marks")
        .select("id,assessment_id,student_membership_id,score,status")
        .eq("school_id", schoolId)
        .limit(2000);
    }
    if (can("view_attendance")) {
      requests.attendanceSessions = db.from("school_attendance_sessions")
        .select("id,section_id,attendance_date,status")
        .eq("school_id", schoolId)
        .order("attendance_date", { ascending: false })
        .limit(500);
      requests.attendanceRecords = db.from("school_attendance_records")
        .select("id,session_id,attendance_status")
        .eq("school_id", schoolId)
        .limit(5000);
    }
    if (can("view_staff")) {
      requests.leaders = db.from("school_leadership_appointments")
        .select("id,membership_id,position,division_scope,team_name,status,start_date,end_date")
        .eq("school_id", schoolId)
        .in("position", ["kg_director", "elementary_director", "middle_school_director", "high_school_director", "vice_director", "team_leader"])
        .eq("status", "active")
        .order("position");
    }

    const entries = await Promise.all(Object.entries(requests).map(async ([key, request]) => [key, await request] as const));
    const results = Object.fromEntries(entries) as Record<string, any>;
    const failed = Object.entries(results).find(([, result]) => result.error);
    if (failed) {
      setError(failed[1].error.message || "Academic records could not be loaded.");
      setLoading(false);
      return;
    }
    if (results.mappings) setMappings(results.mappings.data ?? []);
    if (results.sections) setSections(results.sections.data ?? []);
    if (results.members) setMembers(results.members.data ?? []);
    if (results.teacherAssignments) setTeacherAssignments(results.teacherAssignments.data ?? []);
    if (results.assessments) setAssessments(results.assessments.data ?? []);
    if (results.homework) setHomework(results.homework.data ?? []);
    if (results.contentReviews) setContentReviews(results.contentReviews.data ?? []);
    if (results.marks) setMarks(results.marks.data ?? []);
    if (results.termResults) setTermResults(results.termResults.data ?? []);
    if (results.appAnalytics) setAppAnalytics(results.appAnalytics.data ?? []);
    if (results.terms) setTerms(results.terms.data ?? []);
    if (results.attendanceSessions) setAttendanceSessions(results.attendanceSessions.data ?? []);
    if (results.attendanceRecords) setAttendanceRecords(results.attendanceRecords.data ?? []);
    if (results.leaders) setLeaders(results.leaders.data ?? []);

    const userIds = [...new Set((results.members?.data ?? []).map((item: any) => item.user_id))];
    if (userIds.length) {
      const { data, error: profileError } = await db.from("profiles").select("id,name,username,xp,level,rank,badges").in("id", userIds);
      if (!profileError) setProfiles(Object.fromEntries((data ?? []).map((profile: any) => [profile.id, profile])));
    }
    } catch (error: unknown) {
      console.error("[Master Minds] AcademicDirectorPortal.tsx data load failed", error);
      setError(error instanceof Error ? error.message : "Academic records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, appointment.id, appointment.position, appointment.permissions]);

  useEffect(() => { void load(); }, [load]);

  const gradeDivision = useMemo(() => new Map(mappings.map((item) => [item.grade_label, item.division_scope])), [mappings]);
  const memberName = (membershipId: string) => {
    const member = members.find((item) => item.id === membershipId);
    return member ? profiles[member.user_id]?.name || member.school_username || "School member" : "School member";
  };
  const section = (sectionId: string | null) => sections.find((item) => item.id === sectionId);
  const sectionDivision = (sectionId: string | null) => {
    const row = section(sectionId);
    return row ? gradeDivision.get(row.grade_label) || null : null;
  };
  const students = members.filter((item) => item.school_role === "student");
  const teachers = members.filter((item) => item.school_role === "teacher");
  const pendingAssessments = assessments.filter((item) => item.status === "submitted");
  const pendingHomework = homework.filter((item) => item.status === "pending");

  const reviewAssessment = async (id: string, approve: boolean) => {
    const { error: rpcError } = await db.rpc("school_review_assessment", {
      p_assessment_id: id,
      p_approve: approve,
      p_feedback: feedback[id] || null,
    });
    if (rpcError) return toast.error(rpcError.message || "Assessment review failed.");
    toast.success(approve ? "Assessment and submitted marks approved." : "Assessment returned to the teacher.");
    await load();
  };
  const reviewHomework = async (id: string, approve: boolean) => {
    const { error: rpcError } = await db.rpc("school_review_homework", {
      p_homework_id: id,
      p_approved: approve,
      p_feedback: feedback[id] || null,
    });
    if (rpcError) return toast.error(rpcError.message || "Homework review failed.");
    toast.success(approve ? "Homework approved." : "Homework returned to the teacher.");
    await load();
  };
  const reviewContentItem = async (item: any, approve: boolean) => {
    const isQuiz = item.content_type === "quiz";
    const { error: rpcError } = await db.rpc(
      isQuiz ? "school_review_quiz" : "school_review_library_book",
      isQuiz
        ? { p_quiz_id: item.content_id, p_approved: approve, p_feedback: feedback[item.content_id] || null }
        : { p_book_id: item.content_id, p_approved: approve, p_feedback: feedback[item.content_id] || null },
    );
    if (rpcError) return toast.error(rpcError.message || "Content review failed.");
    toast.success(approve ? "Learning content approved." : "Learning content returned to its teacher.");
    await load();
  };

  const navItems: SchoolNavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    ...(can("view_students") ? [{ id: "students", label: "All Students", icon: Users }] : []),
    ...(can("view_staff") ? [{ id: "teachers", label: "Teachers", icon: GraduationCap }] : []),
    ...(can("view_staff") && can("review_results") ? [{ id: "teacher_performance", label: "Teacher Performance", icon: Activity }] : []),
    ...(can("review_results") ? [{ id: "performance", label: "Student Performance", icon: Trophy }, { id: "rankings", label: "School Rankings", icon: Trophy }, { id: "reports", label: "Academic Reports", icon: FileText }] : []),
    ...(can("review_results") && can("view_students") ? [{ id: "interventions", label: "Student Support Plans", icon: ClipboardCheck }] : []),
    ...(can("view_app_analytics") ? [{ id: "app_performance", label: "App Performance", icon: Activity }] : []),
    ...(can("view_academics") || can("review_assessments") || can("review_results") ? [{ id: "assessments", label: "Academic Oversight", icon: ClipboardCheck }] : []),
    ...(can("view_curriculum") ? [{ id: "curriculum", label: "Curriculum Setup", icon: BookOpen }] : []),
    ...(can("view_curriculum") ? [{ id: "curriculum_coverage", label: "Curriculum Delivery", icon: BookOpenCheck }] : []),
    ...(can("review_assessments") ? [{ id: "question_bank", label: "Question Bank", icon: ClipboardCheck }] : []),
    ...(canManageAcademicEvents ? [{ id: "events", label: "Competitions & Events", icon: CalendarCheck }, { id: "challenge_readiness", label: "Challenge Readiness", icon: CheckCircle2 }] : []),
    ...(can("view_students") || can("view_staff") ? [{ id: "divisions", label: "Division Performance", icon: Layers }] : []),
    ...(can("view_staff") ? [{ id: "leadership", label: "Division Directors", icon: Network }] : []),
  ];

  const divisionStats = divisions.map((division) => {
    const gradeLabels = new Set(mappings.filter((item) => item.division_scope === division.id).map((item) => item.grade_label));
    const divisionStudents = students.filter((item) => gradeLabels.has(item.grade_label));
    const divisionTeacherIds = new Set(teacherAssignments
      .filter((assignment) => {
        const assignedSection = sections.find((item) => item.id === assignment.section_id);
        return assignedSection && gradeLabels.has(assignedSection.grade_label);
      })
      .map((assignment) => assignment.teacher_membership_id));
    const divisionTeachers = teachers.filter((item) => divisionTeacherIds.has(item.id));
    const divisionAssessments = assessments.filter((item) => sectionDivision(item.section_id) === division.id);
    const divisionHomework = homework.filter((item) => sectionDivision(item.section_id) === division.id);
    const divisionMarks = marks.filter((mark) => {
      const assessment = assessments.find((item) => item.id === mark.assessment_id);
      return assessment && sectionDivision(assessment.section_id) === division.id;
    });
    const divisionSessions = attendanceSessions.filter((item) => sectionDivision(item.section_id) === division.id);
    return {
      ...division,
      gradeLabels: [...gradeLabels],
      students: divisionStudents.length,
      teachers: divisionTeachers.length,
      assessments: divisionAssessments.length,
      homework: divisionHomework.length,
      approvedMarks: divisionMarks.filter((item) => item.status === "approved").length,
      pendingReviews: divisionAssessments.filter((item) => item.status === "submitted").length + divisionHomework.filter((item) => item.status === "pending").length,
      attendanceSessions: divisionSessions.length,
    };
  });

  const renderOverview = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Academic Director" description="School-wide academic leadership across KG, Elementary, Middle School and High School." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {!mappings.length && <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No grade-to-division mappings are configured yet. Academic records remain governed by the school's actual mappings; ask the School Manager to complete them before relying on cross-division comparisons.</div>}
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && <p className="text-sm text-slate-500">Loading school academic records…</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {can("view_students") && <SchoolMetric label="Students in scope" value={students.length} detail="Active memberships in mapped grades" icon={Users} />}
        {can("view_staff") && <SchoolMetric label="Teachers in scope" value={teachers.length} detail="Visible under academic staff permissions" icon={GraduationCap} />}
        {can("review_assessments") && <SchoolMetric label="Pending academic reviews" value={pendingAssessments.length + pendingHomework.length} detail="Submitted assessments and pending homework" icon={ClipboardCheck} />}
        {can("view_attendance") && <SchoolMetric label="Attendance sessions" value={attendanceSessions.length} detail={`${attendanceRecords.length} visible attendance records`} icon={CalendarDays} />}
      </div>
      <SchoolPanel title="Four-division academic overview" description="Counts are calculated from records visible under this appointment and the school's configured grade mappings.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {divisionStats.map((item) => (
            <div key={item.id} className="rounded-lg border border-slate-200 p-3">
              <p className="text-sm font-semibold text-slate-900">{item.label}</p>
              <p className="mt-1 text-xs text-slate-500">{item.coverage}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {can("view_students") && <div><p className="text-lg font-semibold tabular-nums">{item.students}</p><p className="text-[11px] text-slate-500">Students</p></div>}
                {can("review_assessments") && <div><p className="text-lg font-semibold tabular-nums">{item.pendingReviews}</p><p className="text-[11px] text-slate-500">Pending reviews</p></div>}
                {can("view_academics") && <div><p className="text-lg font-semibold tabular-nums">{item.assessments}</p><p className="text-[11px] text-slate-500">Assessments</p></div>}
                {can("view_attendance") && <div><p className="text-lg font-semibold tabular-nums">{item.attendanceSessions}</p><p className="text-[11px] text-slate-500">Attendance sessions</p></div>}
              </div>
              <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500">{item.gradeLabels.length ? item.gradeLabels.join(" · ") : "No grades mapped"}</p>
            </div>
          ))}
        </div>
      </SchoolPanel>
      <SchoolPanel title="Academic Director's responsibilities" description="Coordinate the four Division Directors and maintain consistent learning standards across the school.">
        <ul className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
          <li className="rounded-md bg-slate-50 p-3">Review curriculum coverage and academic progress across all mapped grades.</li>
          <li className="rounded-md bg-slate-50 p-3">Review submitted assessments, homework and examination results where permission is granted.</li>
          <li className="rounded-md bg-slate-50 p-3">Coordinate KG, Elementary, Middle School and High School Directors.</li>
          <li className="rounded-md bg-slate-50 p-3">Report school-wide academic issues and recommendations to the School Manager.</li>
        </ul>
      </SchoolPanel>
    </div>
  );

  const renderDivisions = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Division performance" description="Compare academic activity across the four divisions without mixing their underlying grade scopes." />
      <div className="grid gap-3 xl:grid-cols-2">
        {divisionStats.map((item) => (
          <SchoolPanel key={item.id} title={item.label} description={item.coverage}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {can("view_students") && <SchoolMetric label="Students" value={item.students} icon={Users} />}
              {can("view_staff") && <SchoolMetric label="Teachers" value={item.teachers} icon={GraduationCap} />}
              {can("view_academics") && <SchoolMetric label="Assessments" value={item.assessments} icon={ClipboardCheck} />}
              {can("view_academics") && <SchoolMetric label="Homework" value={item.homework} icon={BookOpen} />}
              {can("review_results") && <SchoolMetric label="Approved marks" value={item.approvedMarks} icon={CheckCircle2} />}
              {can("review_assessments") && <SchoolMetric label="Pending reviews" value={item.pendingReviews} icon={CalendarDays} />}
            </div>
            <p className="mt-3 text-xs text-slate-500">Mapped grades: {item.gradeLabels.length ? item.gradeLabels.join(", ") : "None configured"}</p>
          </SchoolPanel>
        ))}
      </div>
    </div>
  );

  const renderAssessments = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Academic oversight" description="Review academic work submitted by teachers across the four mapped divisions." />
      {can("review_assessments") && (
        <>
          <SchoolPanel title="Submitted assessments" description="Approving an assessment also approves its submitted marks through the existing guarded review workflow.">
            {pendingAssessments.length ? <div className="space-y-3">{pendingAssessments.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name} · {section(item.section_id)?.grade_label || "Unmapped grade"} · {divisionLabel(sectionDivision(item.section_id))}</p></div><SchoolStatus value={item.status} /></div>
                <input value={feedback[item.id] || ""} onChange={(event) => setFeedback((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Optional review feedback" className="mt-3 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                <div className="mt-3 flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void reviewAssessment(item.id, true)}>Approve assessment</SchoolPrimaryButton><SchoolSecondaryButton onClick={() => void reviewAssessment(item.id, false)}>Return to teacher</SchoolSecondaryButton></div>
              </div>
            ))}</div> : <SchoolEmptyState title="No submitted assessments" description="Submitted teacher assessments will appear here when they are within your appointment scope." />}
          </SchoolPanel>
          <SchoolPanel title="Pending homework" description="Review homework assignments and return them to teachers with feedback when needed.">
            {pendingHomework.length ? <div className="space-y-3">{pendingHomework.map((item) => (
              <div key={item.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name} · {section(item.section_id)?.grade_label || "Unmapped grade"} · {divisionLabel(sectionDivision(item.section_id))}</p></div><SchoolStatus value={item.status} /></div>
                <input value={feedback[item.id] || ""} onChange={(event) => setFeedback((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Optional review feedback" className="mt-3 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                <div className="mt-3 flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void reviewHomework(item.id, true)}>Approve homework</SchoolPrimaryButton><SchoolSecondaryButton onClick={() => void reviewHomework(item.id, false)}>Return to teacher</SchoolSecondaryButton></div>
              </div>
            ))}</div> : <SchoolEmptyState title="No pending homework" description="Homework awaiting academic review will appear here." />}
          </SchoolPanel>
          <SchoolPanel title="Pending quizzes and library resources" description="Review school quizzes and uploaded learning resources within your active academic-leadership permissions.">
            {contentReviews.length ? <div className="space-y-3">{contentReviews.map((item) => (
              <div key={`${item.content_type}:${item.content_id}`} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-900">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.content_type === "quiz" ? "School quiz" : "Library resource"} · {item.subject_name} · {item.grade_label} · {section(item.section_id)?.section_name || "Section"}</p><p className="mt-1 text-xs text-slate-500">Submitted by {item.submitted_by_name} · {new Date(item.submitted_at).toLocaleDateString()}</p></div><SchoolStatus value="pending" /></div>
                <input value={feedback[item.content_id] || ""} onChange={(event) => setFeedback((current) => ({ ...current, [item.content_id]: event.target.value }))} placeholder="Optional review feedback" className="mt-3 h-10 w-full rounded-md border border-slate-200 px-3 text-sm" />
                <div className="mt-3 flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void reviewContentItem(item, true)}>Approve</SchoolPrimaryButton><SchoolSecondaryButton onClick={() => void reviewContentItem(item, false)}>Return to teacher</SchoolSecondaryButton></div>
              </div>
            ))}</div> : <SchoolEmptyState title="No pending quizzes or resources" description="Teacher-submitted school quizzes and library resources will appear here when they need review." />}
          </SchoolPanel>
        </>
      )}
      {can("review_results") && <SchoolPanel title="Examination results" description="Read-only visibility of marks already entered in the school assessment workflow.">
        {marks.length ? <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Assessment</th><th className="pb-2">Division</th><th className="pb-2">Student</th><th className="pb-2">Score</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{marks.slice(0, 300).map((mark) => { const assessment = assessments.find((item) => item.id === mark.assessment_id); const student = members.find((item) => item.id === mark.student_membership_id); return <tr key={mark.id}><td className="py-2">{assessment?.title || "Assessment"}</td><td className="py-2">{divisionLabel(sectionDivision(assessment?.section_id || null))}</td><td className="py-2">{student ? memberName(student.id) : "Student"}</td><td className="py-2 tabular-nums">{mark.score ?? "—"}</td><td className="py-2"><SchoolStatus value={mark.status} /></td></tr>; })}</tbody></table></div> : <SchoolEmptyState title="No examination marks available" description="Marks will appear here when teachers submit them and your appointment has result-review access." />}
      </SchoolPanel>}
    </div>
  );

  const filteredStudents = students.filter((student) => {
    const search = directorySearch.trim().toLowerCase();
    if (!search) return true;
    const name = (profiles[student.user_id]?.name || "").toLowerCase();
    return name.includes(search) || (student.school_username || "").toLowerCase().includes(search) ||
      (student.grade_label || "").toLowerCase().includes(search);
  });
  const filteredTeachers = teachers.filter((teacher) => {
    const search = directorySearch.trim().toLowerCase();
    if (!search) return true;
    const name = (profiles[teacher.user_id]?.name || "").toLowerCase();
    return name.includes(search) || (teacher.school_username || "").toLowerCase().includes(search);
  });

  const renderStudents = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="School-wide student directory" description="Every active student across the school's mapped divisions, grades and sections." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input aria-label="Search students" value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder="Search by student name, username or grade" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm sm:max-w-md" /></div>
      <SchoolPanel title={`Students (${filteredStudents.length})`} description="Student visibility is limited to active memberships in this school.">
        {filteredStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Username</th><th className="pb-2">Grade</th><th className="pb-2">Section</th><th className="pb-2">Division</th><th className="pb-2">App XP</th><th className="pb-2">Level</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredStudents.map((student) => <tr key={student.id}><td className="py-2 font-medium text-slate-900">{profiles[student.user_id]?.name || "Student"}</td><td className="py-2">{student.school_username || "—"}</td><td className="py-2">{student.grade_label || "—"}</td><td className="py-2">{section(student.section_id)?.section_name || "Unassigned"}</td><td className="py-2">{divisionLabel(gradeDivision.get(student.grade_label) || null)}</td><td className="py-2 tabular-nums">{Number(profiles[student.user_id]?.xp || 0).toLocaleString()}</td><td className="py-2 tabular-nums">{profiles[student.user_id]?.level || 1}</td><td className="py-2"><SchoolStatus value={student.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No students found" description="No active student memberships match this search." />}
      </SchoolPanel>
    </div>
  );

  const renderTeachers = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="School-wide teacher directory" description="Review all active teachers and their assigned teaching sections across the four divisions." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input aria-label="Search teachers" value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder="Search by teacher name or username" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm sm:max-w-md" /></div>
      <SchoolPanel title={`Teachers (${filteredTeachers.length})`} description="Assignments are read from the existing school teacher-assignment records.">
        {filteredTeachers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Teacher</th><th className="pb-2">Username</th><th className="pb-2">Assigned sections</th><th className="pb-2">Subjects / roles</th><th className="pb-2">Divisions</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredTeachers.map((teacher) => { const assignments = teacherAssignments.filter((item) => item.teacher_membership_id === teacher.id); const assignedSections = [...new Set(assignments.map((item) => item.section_id))].map((id) => sections.find((item) => item.id === id)).filter(Boolean); const scopes = [...new Set(assignedSections.map((item) => gradeDivision.get(item.grade_label)).filter(Boolean))]; return <tr key={teacher.id}><td className="py-2 font-medium text-slate-900">{profiles[teacher.user_id]?.name || "Teacher"}</td><td className="py-2">{teacher.school_username || "—"}</td><td className="py-2">{assignedSections.length ? assignedSections.map((item) => `${item.grade_label} · ${item.section_name}`).join(", ") : "No active assignment"}</td><td className="py-2">{[...new Set(assignments.map((item) => item.subject_name).filter(Boolean))].join(", ") || "—"}</td><td className="py-2">{scopes.map((scope) => divisionLabel(scope)).join(", ") || "Unmapped"}</td></tr>; })}</tbody></table></div> : <SchoolEmptyState title="No teachers found" description="No active teacher memberships match this search." />}
      </SchoolPanel>
    </div>
  );

  const renderPerformance = () => {
    const publishedResults = termResults.filter((item) => item.status === "published" && item.overall_average_score !== null);
    const studentIds = [...new Set(publishedResults.map((item) => item.student_membership_id))];
    const rankedStudents = studentIds.map((studentId) => {
      const result = publishedResults.find((item) => item.student_membership_id === studentId);
      const student = students.find((item) => item.id === studentId);
      return result && student ? { student, result } : null;
    }).filter(Boolean).sort((a: any, b: any) => Number(b.result.overall_average_score) - Number(a.result.overall_average_score));
    return <div className="space-y-5">
      <SchoolPageHeading title="Student academic performance" description="Published official averages and rank positions from the existing term-results workflow." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SchoolMetric label="Students with published results" value={studentIds.length} icon={Users} />
        <SchoolMetric label="Published subject results" value={publishedResults.length} icon={ClipboardCheck} />
        <SchoolMetric label="Top published average" value={rankedStudents[0] ? `${Number((rankedStudents[0] as any).result.overall_average_score).toFixed(2)}%` : "—"} icon={Trophy} />
      </div>
      <SchoolPanel title="Top published student results" description="Official rank positions retain the school's configured grade or section ranking scope; averages across different grades are shown for visibility, not as an official cross-grade rank.">
        {rankedStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Grade</th><th className="pb-2">Division</th><th className="pb-2">Overall average</th><th className="pb-2">Official rank</th><th className="pb-2">App XP</th><th className="pb-2">App level</th><th className="pb-2">Term</th></tr></thead><tbody className="divide-y divide-slate-100">{rankedStudents.slice(0, 100).map((entry: any) => <tr key={entry.student.id}><td className="py-2 font-medium text-slate-900">{profiles[entry.student.user_id]?.name || entry.student.school_username || "Student"}</td><td className="py-2">{entry.result.grade_label}</td><td className="py-2">{divisionLabel(gradeDivision.get(entry.result.grade_label) || null)}</td><td className="py-2 tabular-nums">{Number(entry.result.overall_average_score).toFixed(2)}%</td><td className="py-2">#{entry.result.overall_rank_position ?? "—"}</td><td className="py-2 tabular-nums">{Number(profiles[entry.student.user_id]?.xp || 0).toLocaleString()}</td><td className="py-2 tabular-nums">{profiles[entry.student.user_id]?.level || 1}</td><td className="py-2">{terms.find((term) => term.id === entry.result.term_id)?.name || `Term ${terms.find((term) => term.id === entry.result.term_id)?.term_number || "—"}` }</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No published results yet" description="Students appear here after Division Directors publish complete term results." />}
      </SchoolPanel>
    </div>;
  };

  const renderAppPerformance = () => {
    const sum = (key: string) => appAnalytics.reduce((total, student) => total + Number(student[key] || 0), 0);
    const activeStudents = appAnalytics.filter((student) => [
      "quiz_attempts", "study_sessions", "books_opened", "flashcards_reviewed",
      "multiplayer_matches", "tournament_entries", "early_activities", "videos_watched",
    ].some((key) => Number(student[key] || 0) > 0));
    const quizAttempts = sum("quiz_attempts");
    const quizCorrect = sum("quiz_correct");
    const quizAccuracy = quizAttempts ? `${(quizCorrect / quizAttempts * 100).toFixed(1)}%` : "—";
    const sortedStudents = [...appAnalytics].sort((a, b) =>
      Number(b.xp || 0) - Number(a.xp || 0) || Number(b.level || 1) - Number(a.level || 1),
    );
    const lastActivity = (value: string | null) => value ? new Date(value).toLocaleDateString() : "No activity recorded";
    return <div className="space-y-5">
      <SchoolPageHeading title="Master Minds app performance" description="School-wide, read-only activity records across learning, study tools, reading, flashcards and competitions." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <SchoolMetric label="Active students with app records" value={`${activeStudents.length} / ${appAnalytics.length}`} icon={Users} />
        <SchoolMetric label="Verified quiz questions" value={quizAttempts.toLocaleString()} detail={`Overall recorded accuracy ${quizAccuracy}`} icon={ClipboardCheck} />
        <SchoolMetric label="Study time recorded" value={`${(sum("study_minutes") / 60).toFixed(1)} hrs`} detail={`${sum("completed_study_sessions").toLocaleString()} completed sessions`} icon={CalendarDays} />
        <SchoolMetric label="Books completed" value={sum("books_completed").toLocaleString()} detail={`${sum("books_opened").toLocaleString()} reading records`} icon={BookOpen} />
        <SchoolMetric label="Flashcard reviews" value={sum("flashcards_reviewed").toLocaleString()} detail={`${sum("flashcard_repetitions").toLocaleString()} recorded repetitions`} icon={Layers} />
        <SchoolMetric label="Multiplayer matches" value={sum("multiplayer_matches").toLocaleString()} detail={`${sum("multiplayer_wins").toLocaleString()} first-place finishes`} icon={Trophy} />
      </div>
      <SchoolPanel title="Student app activity and progression" description="Every active school student remains listed, including students with no recorded events. XP, level and rank are app progression; activity counts are usage signals, not proof of attention or academic comprehension.">
        {sortedStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[1320px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Grade</th><th className="pb-2">Division</th><th className="pb-2">XP</th><th className="pb-2">Level</th><th className="pb-2">Rank</th><th className="pb-2">Quiz attempts</th><th className="pb-2">Accuracy</th><th className="pb-2">Study hours</th><th className="pb-2">Books done</th><th className="pb-2">Cards reviewed</th><th className="pb-2">Matches / wins</th><th className="pb-2">Tournaments</th><th className="pb-2">Last activity</th></tr></thead><tbody className="divide-y divide-slate-100">{sortedStudents.map((student) => <tr key={student.membership_id}><td className="py-2 font-medium text-slate-900">{student.student_name || "Student"}<span className="block text-xs font-normal text-slate-500">{student.school_username || ""}</span></td><td className="py-2">{student.grade_label || "—"}</td><td className="py-2">{divisionLabel(gradeDivision.get(student.grade_label) || null)}</td><td className="py-2 tabular-nums">{Number(student.xp || 0).toLocaleString()}</td><td className="py-2 tabular-nums">{student.level || 1}</td><td className="py-2">{student.rank || "—"}</td><td className="py-2 tabular-nums">{Number(student.quiz_attempts || 0).toLocaleString()}</td><td className="py-2 tabular-nums">{student.quiz_accuracy == null ? "—" : `${Number(student.quiz_accuracy).toFixed(1)}%`}</td><td className="py-2 tabular-nums">{(Number(student.study_minutes || 0) / 60).toFixed(1)}</td><td className="py-2 tabular-nums">{Number(student.books_completed || 0)}</td><td className="py-2 tabular-nums">{Number(student.flashcards_reviewed || 0)}</td><td className="py-2 tabular-nums">{Number(student.multiplayer_matches || 0)} / {Number(student.multiplayer_wins || 0)}</td><td className="py-2 tabular-nums">{Number(student.tournament_entries || 0)}</td><td className="py-2 text-xs text-slate-500">{lastActivity(student.last_app_activity)}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No active students found" description="Active student memberships in this school will appear here." />}
      </SchoolPanel>
      <SchoolPanel title="Additional learning-system activity" description="These counts are included to give the Academic Director a wider view of how school members use Master Minds.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Early-learning activities" value={sum("early_activities").toLocaleString()} icon={BookOpen} />
          <SchoolMetric label="Learning videos watched" value={sum("videos_watched").toLocaleString()} detail={`${sum("videos_completed").toLocaleString()} marked complete`} icon={Activity} />
          <SchoolMetric label="Revision items" value={sum("revision_items").toLocaleString()} detail={`${sum("revision_reviews").toLocaleString()} reviews recorded`} icon={RefreshCw} />
          <SchoolMetric label="Study plans completed" value={`${sum("completed_study_plans").toLocaleString()} / ${sum("study_plans").toLocaleString()}`} icon={CheckCircle2} />
          <SchoolMetric label="Study tasks completed" value={`${sum("completed_study_tasks").toLocaleString()} / ${sum("study_tasks").toLocaleString()}`} icon={ClipboardCheck} />
          <SchoolMetric label="Study Mode calls joined" value={sum("study_mode_calls").toLocaleString()} icon={Users} />
          <SchoolMetric label="Study competitions joined" value={sum("study_competitions").toLocaleString()} icon={Trophy} />
          <SchoolMetric label="Tournament registrations" value={sum("tournament_entries").toLocaleString()} icon={Trophy} />
        </div>
      </SchoolPanel>
      <p className="text-xs text-slate-500">All figures come from existing app records. A zero means no record was found in that source table. Reading, study time, participation and app progression are engagement indicators; they are not a substitute for published school results.</p>
    </div>;
  };

  const renderCurriculum = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Curriculum and grade coverage" description="Use the school's own grade-to-division mapping and section records. Unmapped grades are not assigned to a division automatically." />
      <SchoolPanel title="Configured grade coverage" description="These mappings are managed by the School Manager.">
        {mappings.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{divisions.map((division) => {
          const grades = mappings.filter((item) => item.division_scope === division.id);
          return <div key={division.id} className="rounded-lg border border-slate-200 p-3"><p className="text-sm font-semibold">{division.label}</p><p className="mt-1 text-xs text-slate-500">{division.coverage}</p><div className="mt-3 flex flex-wrap gap-1.5">{grades.length ? grades.map((grade) => <span key={grade.id} className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">{grade.grade_label}</span>) : <span className="text-xs text-slate-500">No grades mapped</span>}</div></div>;
        })}</div> : <SchoolEmptyState title="No grade mappings configured" description="Ask the School Manager to map the school's actual grade labels to the four divisions." />}
      </SchoolPanel>
      <SchoolPanel title="Section coverage" description="Sections visible through your academic permissions.">
        {sections.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Grade</th><th className="pb-2">Section</th><th className="pb-2">Division</th></tr></thead><tbody className="divide-y divide-slate-100">{sections.map((item) => <tr key={item.id}><td className="py-2">{item.grade_label}</td><td className="py-2">{item.section_name}</td><td className="py-2">{divisionLabel(gradeDivision.get(item.grade_label) || null)}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No sections visible" description="Sections appear when they are configured and your appointment has curriculum or student visibility." />}
      </SchoolPanel>
    </div>
  );

  const renderLeadership = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Division Directors" description="Coordinate the appointed Directors responsible for each division. Appointment and permission changes remain with the School Manager." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {divisions.map((division) => {
          const director = leaders.find((item) => item.position === `${division.id === "middle_school" ? "middle_school" : division.id}_director` && item.division_scope === division.id);
          const vice = leaders.find((item) => item.position === "vice_director" && item.division_scope === division.id);
          return <SchoolPanel key={division.id} title={division.label} description={division.coverage}>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Division Director</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{director ? memberName(director.membership_id) : "Position vacant"}</p>
            <div className="mt-4 border-t border-slate-100 pt-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vice Director</p><p className="mt-1 text-sm font-semibold text-slate-900">{vice ? memberName(vice.membership_id) : "Position vacant"}</p></div>
            <div className="mt-4 border-t border-slate-100 pt-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Team Leaders</p>{leaders.filter((item) => item.position === "team_leader" && item.division_scope === division.id).map((item) => <p key={item.id} className="mt-1 text-sm text-slate-700">{memberName(item.membership_id)} · {item.team_name}</p>)}</div>
          </SchoolPanel>;
        })}
      </div>
    </div>
  );

  const content = page === "overview" ? renderOverview()
    : page === "students" ? renderStudents()
      : page === "teachers" ? renderTeachers()
        : page === "teacher_performance" ? <AcademicDirectorTeacherPerformance schoolId={schoolId} />
          : page === "performance" ? renderPerformance()
          : page === "rankings" ? <AcademicDirectorSchoolRankings results={termResults} students={students} profiles={profiles} terms={terms} mappings={mappings} />
          : page === "reports" ? <AcademicDirectorReports results={termResults} students={students} profiles={profiles} terms={terms} mappings={mappings} sections={sections} assessments={assessments} marks={marks} homework={homework} attendanceSessions={attendanceSessions} attendanceRecords={attendanceRecords} />
          : page === "interventions" ? <AcademicDirectorInterventions schoolId={schoolId} students={students} sections={sections} profiles={profiles} />
            : page === "app_performance" ? renderAppPerformance()
            : page === "divisions" ? renderDivisions()
            : page === "assessments" ? renderAssessments()
              : page === "curriculum" ? renderCurriculum()
                : page === "curriculum_coverage" ? <AcademicDirectorCurriculumCoverage schoolId={schoolId} />
                  : page === "events" ? <AcademicDirectorEvents schoolId={schoolId} />
                    : page === "question_bank" ? <AcademicDirectorQuestionBank schoolId={schoolId} />
                      : page === "challenge_readiness" ? <AcademicDirectorChallengeReadiness schoolId={schoolId} />
                        : renderLeadership();

  return <SchoolPortalShell role={membership.school_role} roleLabelOverride="Academic Director" title="Academic Director Portal" navItems={navItems} activeItem={page} onNavigate={(id) => setPage(id as Page)}>
    {content}
  </SchoolPortalShell>;
}

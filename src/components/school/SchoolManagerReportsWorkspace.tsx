import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, BarChart3, CalendarDays, GraduationCap, RefreshCw, Users, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState, SchoolField, SchoolMetric, SchoolPageHeading, SchoolPanel,
  SchoolSecondaryButton, schoolSelectClass,
} from "@/components/school/SchoolPortalPrimitives";

type Props = {
  schoolId?: string;
  years: any[];
  terms: any[];
  sections: any[];
  members: any[];
  profiles: Record<string, any>;
  invoices: any[];
};

type ResultRow = {
  id: string;
  term_id: string | null;
  student_membership_id: string;
  section_id: string | null;
  grade_label: string | null;
  subject_name: string;
  average_score: number | null;
  status: string;
  published_at: string | null;
};

type AttendanceSession = {
  id: string;
  section_id: string;
  attendance_date: string;
  status: string;
};

type AttendanceRecord = {
  id: string;
  session_id: string;
  student_membership_id: string;
  attendance_status: "present" | "absent" | "late" | "excused";
};

const PAGE_SIZE = 500;

async function loadAllRows<T>(queryFactory: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const result = await queryFactory(offset, offset + PAGE_SIZE - 1);
    if (result.error) throw new Error(result.error.message);
    const page = result.data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export default function SchoolManagerReportsWorkspace({ schoolId, years, terms, sections, members, profiles, invoices }: Props) {
  const db = supabase as any;
  const [results, setResults] = useState<ResultRow[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [yearFilter, setYearFilter] = useState("all");
  const [termFilter, setTermFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;
    if (!schoolId) {
      setResults([]);
      setSessions([]);
      setAttendance([]);
      setErrors([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrors([]);
    try {
      const [nextResults, nextSessions, nextAttendance] = await Promise.all([
        loadAllRows<ResultRow>((from, to) => db.from("school_term_results")
          .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,status,published_at")
          .eq("school_id", schoolId).order("updated_at", { ascending: false }).range(from, to)),
        loadAllRows<AttendanceSession>((from, to) => db.from("school_attendance_sessions")
          .select("id,section_id,attendance_date,status")
          .eq("school_id", schoolId).order("attendance_date", { ascending: false }).range(from, to)),
        loadAllRows<AttendanceRecord>((from, to) => db.from("school_attendance_records")
          .select("id,session_id,student_membership_id,attendance_status")
          .eq("school_id", schoolId).order("updated_at", { ascending: false }).range(from, to)),
      ]);
      if (requestId !== requestSequence.current) return;
      setResults(nextResults);
      setSessions(nextSessions);
      setAttendance(nextAttendance);
    } catch (error) {
      if (requestId === requestSequence.current) {
        setErrors([error instanceof Error ? error.message : "Some school reports could not be loaded."]);
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [db, schoolId]);

  useEffect(() => {
    void load();
    return () => { requestSequence.current += 1; };
  }, [load]);

  const sectionById = useMemo(() => new Map(sections.map((section) => [section.id, section])), [sections]);
  const scopedSections = useMemo(() => sections.filter((section) =>
    (yearFilter === "all" || section.academic_year_id === yearFilter)
    && (gradeFilter === "all" || section.grade_label === gradeFilter)
  ), [sections, yearFilter, gradeFilter]);
  const scopedSectionIds = useMemo(() => new Set(scopedSections.map((section) => section.id)), [scopedSections]);
  const scopedResults = useMemo(() => results.filter((row) => {
    const section = row.section_id ? sectionById.get(row.section_id) : null;
    const rowYearId = terms.find((term) => term.id === row.term_id)?.academic_year_id || section?.academic_year_id;
    const rowGrade = row.grade_label || section?.grade_label || "Unassigned";
    return row.status === "published" && Boolean(row.published_at)
      && (yearFilter === "all" || rowYearId === yearFilter)
      && (termFilter === "all" || row.term_id === termFilter)
      && (gradeFilter === "all" || rowGrade === gradeFilter)
      && row.average_score !== null && Number.isFinite(Number(row.average_score));
  }), [results, sectionById, terms, yearFilter, termFilter, gradeFilter]);
  const scopedSessions = useMemo(() => sessions.filter((session) => scopedSectionIds.has(session.section_id)), [sessions, scopedSectionIds]);
  const sessionIds = useMemo(() => new Set(scopedSessions.map((session) => session.id)), [scopedSessions]);
  const scopedAttendance = useMemo(() => attendance.filter((row) => sessionIds.has(row.session_id)), [attendance, sessionIds]);
  const activeStudents = members.filter((member) => member.school_role === "student" && member.status === "active");
  const activeStaff = members.filter((member) => !["student", "parent"].includes(member.school_role) && member.status === "active");

  const enrollmentData = useMemo(() => {
    const counts = new Map<string, number>();
    activeStudents.forEach((student) => {
      const grade = student.grade_label || "Unassigned";
      counts.set(grade, (counts.get(grade) || 0) + 1);
    });
    return [...counts.entries()].map(([grade, students]) => ({ grade, students }))
      .sort((a, b) => a.grade.localeCompare(b.grade));
  }, [activeStudents]);

  const academicData = useMemo(() => {
    const groups = new Map<string, { total: number; count: number }>();
    scopedResults.forEach((row) => {
      const grade = row.grade_label || sectionById.get(row.section_id || "")?.grade_label || "Unassigned";
      const current = groups.get(grade) || { total: 0, count: 0 };
      current.total += Number(row.average_score);
      current.count += 1;
      groups.set(grade, current);
    });
    return [...groups.entries()].map(([grade, value]) => ({
      grade, average: Number((value.total / value.count).toFixed(1)), results: value.count,
    })).sort((a, b) => a.grade.localeCompare(b.grade));
  }, [scopedResults, sectionById]);

  const attendanceSummary = useMemo(() => {
    const counts = { present: 0, absent: 0, late: 0, excused: 0 };
    scopedAttendance.forEach((row) => { counts[row.attendance_status] += 1; });
    const recorded = counts.present + counts.absent + counts.late + counts.excused;
    return { ...counts, recorded, attendanceRate: recorded ? Math.round((counts.present / recorded) * 100) : null };
  }, [scopedAttendance]);

  const staffData = useMemo(() => [
    { name: "Teachers", value: activeStaff.filter((member) => member.school_role === "teacher").length },
    { name: "Finance", value: activeStaff.filter((member) => member.school_role === "finance").length },
    { name: "School admins", value: activeStaff.filter((member) => member.school_role === "admin").length },
    { name: "Other staff", value: activeStaff.filter((member) => !["teacher", "finance", "admin"].includes(member.school_role)).length },
  ].filter((item) => item.value > 0), [activeStaff]);

  const selectedStudents = gradeFilter === "all" ? [] : activeStudents.filter((student) => (student.grade_label || "Unassigned") === gradeFilter);
  const balancesByCurrency = invoices.filter((invoice) => Number(invoice.balance || 0) > 0).reduce((totals: Record<string, number>, invoice) => {
    const currency = invoice.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(invoice.balance || 0);
    return totals;
  }, {});
  const gradeOptions = [...new Set(sections.filter((section) => yearFilter === "all" || section.academic_year_id === yearFilter).map((section) => section.grade_label).filter(Boolean))].sort();

  return (
    <div className="space-y-5">
      <SchoolPageHeading
        title="Reports & analytics"
        description="School-scoped decision support for enrollment, published academic results, attendance, staffing, and fee balances."
        action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />{loading ? "Refreshing…" : "Refresh reports"}</SchoolSecondaryButton>}
      />
      {errors.length > 0 && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Some report sources could not be loaded. Affected sections are not presented as complete.
        <ul className="mt-2 list-disc pl-5">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
      </div>}
      <SchoolPanel title="Report scope" description="Academic year and grade apply to academic results and attendance; term applies to published results. Enrollment and staffing remain current active-membership snapshots.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <SchoolField label="Academic year"><select className={schoolSelectClass} value={yearFilter} onChange={(event) => { setYearFilter(event.target.value); setTermFilter("all"); }}><option value="all">All academic years</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}{year.is_current ? " · Current" : ""}</option>)}</select></SchoolField>
          <SchoolField label="Term"><select className={schoolSelectClass} value={termFilter} onChange={(event) => setTermFilter(event.target.value)}><option value="all">All terms</option>{terms.filter((term) => yearFilter === "all" || term.academic_year_id === yearFilter).map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}</select></SchoolField>
          <SchoolField label="Grade"><select className={schoolSelectClass} value={gradeFilter} onChange={(event) => setGradeFilter(event.target.value)}><option value="all">All grades</option>{gradeOptions.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></SchoolField>
        </div>
      </SchoolPanel>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Active enrollment" value={activeStudents.length} detail="Current active student memberships" icon={GraduationCap} />
        <SchoolMetric label="Active staff" value={activeStaff.length} detail="Current active staff memberships" icon={Users} />
        <SchoolMetric label="Published result rows" value={scopedResults.length} detail="Published subject-result records in scope" icon={BarChart3} />
        <SchoolMetric label="Attendance records" value={attendanceSummary.recorded} detail="Recorded statuses in selected year and grade" icon={CalendarDays} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SchoolPanel title="Enrollment by grade" description="Select a grade bar to inspect the current active student roster.">
          {enrollmentData.length ? <div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={enrollmentData} margin={{ top: 12, right: 12, bottom: 36, left: 0 }} onClick={(event: any) => { const grade = event?.activePayload?.[0]?.payload?.grade; if (grade) setGradeFilter(String(grade)); }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="grade" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={58} /><YAxis allowDecimals={false} width={32} /><Tooltip /><Bar dataKey="students" name="Active students" fill="#2563eb" radius={[6, 6, 0, 0]} cursor="pointer" /></BarChart></ResponsiveContainer></div> : <SchoolEmptyState title="No active enrollment" description="Enrollment counts appear when active student memberships exist." />}
        </SchoolPanel>
        <SchoolPanel title="Published academic performance" description="Mean of published subject-result rows only; unpublished or missing results are excluded.">
          {academicData.length ? <div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={academicData}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="grade" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} /><Tooltip /><Bar dataKey="average" name="Mean published score" fill="#0f766e" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <SchoolEmptyState title="No published academic results in this scope" description="Only school_term_results with published status and published_at are included. The report does not estimate missing scores." />}
          {academicData.length > 0 && <p className="mt-2 text-xs text-slate-500">{academicData.reduce((sum, item) => sum + item.results, 0)} published result rows included.</p>}
        </SchoolPanel>
        <SchoolPanel title="Attendance distribution" description="Recorded present, absent, late, and excused statuses for sessions in the selected academic year and grade.">
          {attendanceSummary.recorded ? <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{(["present", "absent", "late", "excused"] as const).map((status) => <div key={status} className="rounded-lg border border-slate-100 p-3"><p className="text-xs capitalize text-slate-500">{status}</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{attendanceSummary[status]}</p></div>)}</div>
            <p className="mt-3 text-sm text-slate-700">Present share of recorded attendance: <strong>{attendanceSummary.attendanceRate}%</strong></p>
          </> : <SchoolEmptyState title="No attendance records in this scope" description="The report only counts submitted attendance records; missing students are not counted as absences." />}
        </SchoolPanel>
        <SchoolPanel title="Staff composition" description="Current active school memberships by role.">
          {staffData.length ? <div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={staffData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={88} innerRadius={52} paddingAngle={3}>{staffData.map((entry, index) => <Cell key={entry.name} fill={["#1d4ed8", "#0f766e", "#d97706", "#64748b"][index % 4]} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="flex flex-wrap justify-center gap-4 text-xs text-slate-600">{staffData.map((item) => <span key={item.name}>{item.name}: <strong>{item.value}</strong></span>)}</div></div> : <SchoolEmptyState title="No active staff" description="Staff composition appears after staff memberships are active." />}
        </SchoolPanel>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SchoolPanel title="Outstanding balances by currency" description="Complete invoice ledger balances; different currencies are never combined.">
          {Object.keys(balancesByCurrency).length ? <div className="space-y-2">{(Object.entries(balancesByCurrency) as [string, number][]).map(([currency, amount]) => <div key={currency} className="flex items-center justify-between rounded-lg bg-slate-50 p-3"><span className="text-sm font-medium text-slate-700">{currency}</span><span className="text-lg font-semibold tabular-nums text-slate-900">{amount.toLocaleString()}</span></div>)}</div> : <SchoolEmptyState title="No outstanding balances" description="Unpaid and partially paid invoices will appear here." />}
        </SchoolPanel>
        <SchoolPanel title={gradeFilter === "all" ? "Grade drill-down" : gradeFilter + " student roster"} description={gradeFilter === "all" ? "Select a grade in the enrollment chart to inspect its current roster." : selectedStudents.length + " active students in this grade."} action={gradeFilter !== "all" ? <SchoolSecondaryButton onClick={() => setGradeFilter("all")}>Clear grade</SchoolSecondaryButton> : undefined}>
          {gradeFilter !== "all" ? selectedStudents.length ? <div className="max-h-80 space-y-2 overflow-y-auto">{selectedStudents.map((student) => <div key={student.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{profiles[student.user_id]?.name || student.school_username || "Student"}</p><p className="text-xs text-slate-500">{student.grade_label || "Grade"} · {student.student_number || "Student number not assigned"}</p></div><span className="text-xs text-slate-500">{sections.find((section) => section.id === student.section_id)?.section_name || "No section"}</span></div>)}</div> : <SchoolEmptyState title="No active students in this grade" description="Choose another grade or clear the filter." /> : <SchoolEmptyState title="No grade selected" description="Use the enrollment chart to open a grade-level roster." />}
        </SchoolPanel>
      </div>
      <p className="rounded-lg border border-blue-100 bg-blue-50/60 p-3 text-xs leading-5 text-blue-900"><AlertTriangle className="mr-1 inline h-4 w-4" />Reports are read-only. Academic scores include published results only; attendance excludes unmarked students; finance totals remain separated by currency. Use the linked operational workspaces to take authorized action.</p>
      <div className="flex flex-wrap gap-2"><SchoolSecondaryButton onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to report filters</SchoolSecondaryButton><span className="self-center text-xs text-slate-500">{loading ? "Refreshing source records…" : "Source records refreshed from the active school."}</span></div>
    </div>
  );
}

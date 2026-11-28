import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Plus, RefreshCw, Save, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState,
  SchoolMetric,
  SchoolPageHeading,
  SchoolPanel,
  SchoolSecondaryButton,
  SchoolPrimaryButton,
  SchoolStatus,
} from "@/components/school/SchoolPortalPrimitives";

type Student = {
  id: string;
  user_id: string | null;
  school_username: string | null;
  grade_label: string | null;
  section_id: string | null;
};
type Section = { id: string; grade_label: string; section_name: string; academic_year_id?: string };
type Intervention = {
  intervention_id: string;
  student_membership_id: string;
  student_name: string;
  school_username: string | null;
  grade_label: string;
  section_id: string;
  section_name: string;
  academic_year_id: string;
  academic_year_name: string;
  subject_name: string;
  category: string;
  concern: string;
  action_plan: string;
  target_date: string | null;
  status: string;
  outcome: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};
type Draft = {
  interventionId: string | null;
  studentId: string;
  subject: string;
  category: string;
  concern: string;
  actionPlan: string;
  targetDate: string;
  status: string;
  outcome: string;
};
const emptyDraft = (): Draft => ({
  interventionId: null, studentId: "", subject: "", category: "academic_performance",
  concern: "", actionPlan: "", targetDate: "", status: "open", outcome: "",
});
const categories = [
  ["academic_performance", "Academic performance"],
  ["attendance_impact", "Attendance impact"],
  ["homework_support", "Homework support"],
  ["learning_support", "Learning support"],
  ["other", "Other"],
];

export default function AcademicDirectorInterventions({
  schoolId,
  students,
  sections,
  profiles,
}: {
  schoolId?: string;
  students: Student[];
  sections: Section[];
  profiles: Record<string, any>;
}) {
  const db = supabase as any;
  const [rows, setRows] = useState<Intervention[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [draft, setDraft] = useState<Draft>(emptyDraft());

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await db.rpc("school_academic_director_interventions", {
      p_school_id: schoolId,
    });
    if (rpcError) {
      setError(rpcError.message || "Support plans could not be loaded.");
      setRows([]);
    } else {
      setRows((data || []) as Intervention[]);
    }
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  const selectedStudent = students.find((student) => student.id === draft.studentId);
  const selectedSection = sections.find((section) => section.id === selectedStudent?.section_id);
  const filtered = useMemo(() => rows.filter((row) => {
    const matchesStatus = statusFilter === "all"
      || (statusFilter === "active" && ["open", "in_progress"].includes(row.status))
      || row.status === statusFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [
      row.student_name, row.school_username, row.grade_label, row.section_name,
      row.subject_name, row.concern, row.action_plan,
    ].some((value) => String(value || "").toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  }), [rows, statusFilter, search]);

  const startEdit = (row: Intervention) => setDraft({
    interventionId: row.intervention_id,
    studentId: row.student_membership_id,
    subject: row.subject_name || "",
    category: row.category,
    concern: row.concern,
    actionPlan: row.action_plan,
    targetDate: row.target_date || "",
    status: row.status,
    outcome: row.outcome || "",
  });

  const save = async () => {
    if (!schoolId || !selectedStudent?.section_id || !selectedSection?.academic_year_id) {
      toast.error("Choose a student with an active section and academic year.");
      return;
    }
    if (draft.subject.trim().length < 1 || draft.subject.trim().length > 120) {
      toast.error("Enter the configured subject for this student.");
      return;
    }
    if (draft.concern.trim().length < 5 || draft.actionPlan.trim().length < 5) {
      toast.error("Add a clear learning concern and an actionable support plan.");
      return;
    }
    if (["resolved", "closed"].includes(draft.status) && draft.outcome.trim().length < 5) {
      toast.error("Record the outcome before resolving or closing this plan.");
      return;
    }
    setSaving(true);
    const { error: saveError } = await db.rpc("school_academic_director_save_intervention", {
      p_school_id: schoolId,
      p_student_membership_id: draft.studentId,
      p_section_id: selectedStudent.section_id,
      p_academic_year_id: selectedSection.academic_year_id,
      p_subject_name: draft.subject.trim(),
      p_category: draft.category,
      p_concern: draft.concern.trim(),
      p_action_plan: draft.actionPlan.trim(),
      p_target_date: draft.targetDate || null,
      p_status: draft.status,
      p_outcome: draft.outcome.trim(),
      p_intervention_id: draft.interventionId,
    });
    setSaving(false);
    if (saveError) {
      toast.error(saveError.message || "Support plan could not be saved.");
      return;
    }
    toast.success(draft.interventionId ? "Support plan updated." : "Support plan created.");
    setDraft(emptyDraft());
    await load();
  };

  const activeCount = rows.filter((row) => ["open", "in_progress"].includes(row.status)).length;
  const overdueCount = rows.filter((row) =>
    ["open", "in_progress"].includes(row.status) && row.target_date && row.target_date < new Date().toISOString().slice(0, 10),
  ).length;
  const completedCount = rows.filter((row) => ["resolved", "closed"].includes(row.status)).length;

  return <div className="space-y-5">
    <SchoolPageHeading
      title="Academic planning & student support"
      description="Coordinate structured support plans from published academic evidence, teacher feedback and attendance context. Plans are reviewed with the student’s assigned division team."
      action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>}
    />
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-3 sm:grid-cols-3">
      <SchoolMetric label="Active support plans" value={activeCount} detail="Open or in progress" icon={ClipboardList} />
      <SchoolMetric label="Past target date" value={overdueCount} detail="Follow-up date has passed" icon={RefreshCw} />
      <SchoolMetric label="Completed plans" value={completedCount} detail="Resolved or closed with an outcome" icon={ClipboardList} />
    </div>
    <SchoolPanel title={draft.interventionId ? "Update support plan" : "Create support plan"} description="Use factual, respectful language. Support plans are not diagnoses or permanent labels. The database records an audit event for each create or update.">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Student</span>
          <select value={draft.studentId} onChange={(event) => setDraft((current) => ({ ...current, studentId: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3">
            <option value="">Select student</option>
            {students.filter((student) => student.section_id && sections.some((section) => section.id === student.section_id && section.academic_year_id)).map((student) => (
              <option key={student.id} value={student.id}>{profiles[student.user_id || ""]?.name || student.school_username || "Student"} · {student.grade_label || "Unmapped"}</option>
            ))}
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Subject</span>
          <input value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} placeholder="e.g. Mathematics" required className="h-10 w-full rounded-lg border border-slate-200 px-3" />
        </label>
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Support area</span>
          <select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3">
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Follow-up target date</span>
          <input type="date" value={draft.targetDate} onChange={(event) => setDraft((current) => ({ ...current, targetDate: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 px-3" />
        </label>
        <label className="text-sm sm:col-span-2"><span className="mb-1 block text-xs font-medium text-slate-600">Learning concern / evidence</span>
          <textarea value={draft.concern} onChange={(event) => setDraft((current) => ({ ...current, concern: event.target.value }))} rows={3} maxLength={2000} placeholder="Describe the specific learning gap or support need, using evidence and neutral language." className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
        </label>
        <label className="text-sm sm:col-span-2"><span className="mb-1 block text-xs font-medium text-slate-600">Action plan</span>
          <textarea value={draft.actionPlan} onChange={(event) => setDraft((current) => ({ ...current, actionPlan: event.target.value }))} rows={3} maxLength={3000} placeholder="List the agreed teaching/support actions and who will coordinate them." className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
        </label>
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
          <select value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3">
            <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
          </select>
        </label>
        <label className="text-sm"><span className="mb-1 block text-xs font-medium text-slate-600">Outcome / review notes</span>
          <input value={draft.outcome} onChange={(event) => setDraft((current) => ({ ...current, outcome: event.target.value }))} maxLength={3000} placeholder="Required when resolving or closing" className="h-10 w-full rounded-lg border border-slate-200 px-3" />
        </label>
      </div>
      {selectedStudent && <p className="mt-3 text-xs text-slate-500">Assigned context: Grade {selectedStudent.grade_label || "—"} · {selectedSection?.section_name || "Section unavailable"} · {selectedSection?.academic_year_id ? "Academic year linked" : "Academic year unavailable"}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <SchoolPrimaryButton onClick={() => void save()} disabled={saving || loading}><Save className="mr-2 h-4 w-4" />{saving ? "Saving…" : draft.interventionId ? "Save changes" : "Create support plan"}</SchoolPrimaryButton>
        {draft.interventionId && <SchoolSecondaryButton onClick={() => setDraft(emptyDraft())}>Cancel edit</SchoolSecondaryButton>}
      </div>
    </SchoolPanel>
    <SchoolPanel title={`Support plans (${filtered.length})`} description="Review active, overdue and completed plans. Overdue dates are follow-up reminders, not judgments about students or staff.">
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search support plans" placeholder="Search student, grade, subject or plan" className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm" /></div>
        <select aria-label="Filter support plans by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm">
          <option value="active">Active plans</option><option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
        </select>
      </div>
      {loading ? <p className="text-sm text-slate-500">Loading support plans…</p> : filtered.length ? <div className="space-y-3">
        {filtered.map((row) => <article key={row.intervention_id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="font-semibold text-slate-900">{row.student_name}</p><p className="text-xs text-slate-500">{row.school_username || "No username"} · Grade {row.grade_label} · {row.section_name} · {row.academic_year_name}</p></div>
            <div className="flex items-center gap-2"><SchoolStatus value={row.status} /><SchoolSecondaryButton onClick={() => startEdit(row)}>Edit / review</SchoolSecondaryButton></div>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div><p className="text-xs font-medium text-slate-500">Subject / area</p><p className="text-sm">{row.subject_name || "General"} · {categories.find(([value]) => value === row.category)?.[1] || row.category}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Follow-up target</p><p className="text-sm">{row.target_date || "Not set"}</p></div>
            <div><p className="text-xs font-medium text-slate-500">Last updated</p><p className="text-sm">{new Date(row.updated_at).toLocaleDateString()}</p></div>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2"><div><p className="text-xs font-medium text-slate-500">Evidence / concern</p><p className="whitespace-pre-wrap text-sm">{row.concern}</p></div><div><p className="text-xs font-medium text-slate-500">Agreed action plan</p><p className="whitespace-pre-wrap text-sm">{row.action_plan}</p></div></div>
          {row.outcome && <div className="mt-3 rounded-md bg-slate-50 p-3"><p className="text-xs font-medium text-slate-500">Outcome / review</p><p className="whitespace-pre-wrap text-sm">{row.outcome}</p></div>}
        </article>)}
      </div> : <SchoolEmptyState title="No support plans match these filters" description="Create a plan when a student needs coordinated academic support, or change the status filter to review completed plans." />}
    </SchoolPanel>
    <p className="text-xs text-slate-500">This workspace uses existing school intervention records and their append-only audit events. It does not automatically diagnose, rank, penalize or notify students. Coordinate student-facing actions through the appropriate division staff and school communication workflows.</p>
  </div>;
}

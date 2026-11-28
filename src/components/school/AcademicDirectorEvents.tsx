import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, RefreshCw, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState,
  SchoolMetric,
  SchoolPageHeading,
  SchoolPanel,
  SchoolPrimaryButton,
  SchoolSecondaryButton,
} from "@/components/school/SchoolPortalPrimitives";

type Mapping = { id: string; division_scope: string; grade_label: string };
type AcademicYear = { id: string; name: string; is_current: boolean };
type AcademicEvent = {
  id: string; academic_year_id: string; academic_year_name: string;
  event_type: "competition" | "tournament" | "challenge"; title: string;
  description: string; division_scopes: string[]; grade_labels: string[];
  subject_name: string; rules: string; question_count: number | null;
  starts_at: string; ends_at: string; registration_opens_at: string | null;
  registration_closes_at: string | null;
  status: "draft" | "scheduled" | "registration_open" | "active" | "completed" | "cancelled";
};
type EventAudit = { event_type: string; actor_name: string; created_at: string; previous_status: string | null; new_status: string | null };
type EventForm = {
  academic_year_id: string; event_type: AcademicEvent["event_type"]; title: string;
  description: string; grade_labels: string[]; subject_name: string; rules: string;
  question_count: string; starts_at: string; ends_at: string;
  registration_opens_at: string; registration_closes_at: string;
  status: AcademicEvent["status"];
};

const divisions = [
  { id: "kg", label: "KG" },
  { id: "elementary", label: "Elementary" },
  { id: "middle_school", label: "Middle School" },
  { id: "high_school", label: "High School" },
];
const statuses: AcademicEvent["status"][] = ["draft", "scheduled", "registration_open", "active", "completed", "cancelled"];
const statusLabels: Record<string, string> = {
  draft: "Draft", scheduled: "Scheduled", registration_open: "Registration open",
  active: "Active", completed: "Completed", cancelled: "Cancelled",
};
const emptyForm: EventForm = {
  academic_year_id: "", event_type: "competition", title: "", description: "",
  grade_labels: [], subject_name: "", rules: "", question_count: "",
  starts_at: "", ends_at: "", registration_opens_at: "", registration_closes_at: "",
  status: "draft",
};
const toIso = (value: string) => value ? new Date(value).toISOString() : null;
const toLocalInput = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

export default function AcademicDirectorEvents({ schoolId }: { schoolId?: string }) {
  const db = supabase as any;
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [auditByEvent, setAuditByEvent] = useState<Record<string, EventAudit[]>>({});
  const [openAuditId, setOpenAuditId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    const [eventResult, mappingResult, yearResult] = await Promise.all([
      db.rpc("school_academic_director_list_events", { p_school_id: schoolId }),
      db.from("school_division_grade_mappings").select("id,division_scope,grade_label").eq("school_id", schoolId).order("grade_label"),
      db.from("school_academic_years").select("id,name,is_current").eq("school_id", schoolId).order("starts_on", { ascending: false }),
    ]);
    const failed = eventResult.error || mappingResult.error || yearResult.error;
    if (failed) {
      setError(failed.message || "Academic events could not be loaded.");
      setEvents([]);
    } else {
      setEvents((eventResult.data ?? []) as AcademicEvent[]);
      setMappings((mappingResult.data ?? []) as Mapping[]);
      const nextYears = (yearResult.data ?? []) as AcademicYear[];
      setYears(nextYears);
      setForm((current) => current.academic_year_id ? current : { ...current, academic_year_id: nextYears.find((year) => year.is_current)?.id || nextYears[0]?.id || "" });
    }
    setLoading(false);
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  const groupedMappings = useMemo(
    () => divisions.map((division) => ({ ...division, grades: mappings.filter((item) => item.division_scope === division.id) })),
    [mappings],
  );
  const counts = {
    planned: events.filter((event) => ["draft", "scheduled"].includes(event.status)).length,
    open: events.filter((event) => event.status === "registration_open").length,
    active: events.filter((event) => event.status === "active").length,
    completed: events.filter((event) => event.status === "completed").length,
  };

  const toggleAudit = async (eventId: string) => {
    if (openAuditId === eventId) { setOpenAuditId(null); return; }
    setOpenAuditId(eventId);
    if (auditByEvent[eventId]) return;
    const { data, error: auditError } = await db.rpc("school_academic_director_event_audit", { p_school_id: schoolId, p_event_id: eventId });
    if (auditError) { toast.error(auditError.message || "Event history could not be loaded."); return; }
    setAuditByEvent((current) => ({ ...current, [eventId]: (data ?? []) as EventAudit[] }));
  };

  const startEdit = (event: AcademicEvent) => {
    setEditingId(event.id);
    setForm({
      academic_year_id: event.academic_year_id, event_type: event.event_type,
      title: event.title, description: event.description,
      grade_labels: event.grade_labels, subject_name: event.subject_name,
      rules: event.rules, question_count: event.question_count?.toString() || "",
      starts_at: toLocalInput(event.starts_at), ends_at: toLocalInput(event.ends_at),
      registration_opens_at: toLocalInput(event.registration_opens_at),
      registration_closes_at: toLocalInput(event.registration_closes_at), status: event.status,
    });
  };
  const resetForm = () => {
    setEditingId(null);
    setForm({ ...emptyForm, academic_year_id: years.find((year) => year.is_current)?.id || years[0]?.id || "" });
  };

  const save = async () => {
    if (!schoolId || !form.academic_year_id || !form.title.trim() || !form.starts_at || !form.ends_at || !form.grade_labels.length) {
      toast.error("Add a title, academic year, at least one mapped grade, and event start/end times.");
      return;
    }
    if (Number.isNaN(new Date(form.starts_at).getTime()) || Number.isNaN(new Date(form.ends_at).getTime())) {
      toast.error("Enter valid event dates.");
      return;
    }
    const selectedMappings = mappings.filter((item) => form.grade_labels.includes(item.grade_label));
    const divisionScopes = [...new Set(selectedMappings.map((item) => item.division_scope))];
    if (selectedMappings.length !== form.grade_labels.length) {
      toast.error("Remove any grade that is no longer mapped to a school division.");
      return;
    }
    setSaving(true);
    const { error: saveError } = await db.rpc("school_academic_director_save_event", {
      p_school_id: schoolId,
      p_event_id: editingId,
      p_academic_year_id: form.academic_year_id,
      p_event_type: form.event_type,
      p_title: form.title.trim(),
      p_description: form.description,
      p_division_scopes: divisionScopes,
      p_grade_labels: form.grade_labels,
      p_subject_name: form.subject_name,
      p_rules: form.rules,
      p_question_count: form.question_count ? Number(form.question_count) : null,
      p_starts_at: toIso(form.starts_at),
      p_ends_at: toIso(form.ends_at),
      p_registration_opens_at: toIso(form.registration_opens_at),
      p_registration_closes_at: toIso(form.registration_closes_at),
      p_status: form.status,
    });
    setSaving(false);
    if (saveError) {
      toast.error(saveError.message || "Academic event could not be saved.");
      return;
    }
    toast.success(editingId ? "Academic event updated." : "Academic event created.");
    resetForm();
    await load();
  };

  return (
    <div className="space-y-5">
      <SchoolPageHeading title="Academic competitions and events" description="Plan school-owned competitions, tournaments and challenges across mapped divisions and grades." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Total events" value={events.length} detail="School-planned activities" icon={CalendarDays} />
        <SchoolMetric label="Planned" value={counts.planned} detail="Draft or scheduled" icon={ClipboardList} />
        <SchoolMetric label="Registration open" value={counts.open} detail="Within configured registration window" icon={Users} />
        <SchoolMetric label="Completed" value={counts.completed} detail={`${counts.active} currently active`} icon={Trophy} />
      </div>
      <SchoolPanel title={editingId ? "Edit academic event" : "Plan a new academic event"} description="Events are school-scoped. Creating one does not publish a public multiplayer tournament, enroll students, or charge coins.">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Event type</span><select value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value as EventForm["event_type"] })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="competition">Academic competition</option><option value="tournament">Academic tournament</option><option value="challenge">Academic challenge</option></select></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Academic year</span><select value={form.academic_year_id} onChange={(e) => setForm({ ...form, academic_year_id: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="">Choose academic year</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}{year.is_current ? " · Current" : ""}</option>)}</select></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium text-slate-700">Event title</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={160} placeholder="e.g. School-wide Mathematics Challenge" className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium text-slate-700">Description</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={3000} rows={2} className="w-full rounded-lg border border-slate-200 p-3" placeholder="Purpose and expected learning outcomes" /></label>
        </div>
        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium text-slate-700">Participating grades</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {groupedMappings.map((division) => <div key={division.id} className="rounded-lg border border-slate-200 p-3"><p className="text-sm font-semibold text-slate-900">{division.label}</p>{division.grades.length ? <div className="mt-2 flex flex-wrap gap-2">{division.grades.map((grade) => <label key={grade.id} className="flex items-center gap-1.5 text-xs text-slate-700"><input type="checkbox" checked={form.grade_labels.includes(grade.grade_label)} onChange={(e) => setForm({ ...form, grade_labels: e.target.checked ? [...form.grade_labels, grade.grade_label] : form.grade_labels.filter((value) => value !== grade.grade_label) })} />{grade.grade_label}</label>)}</div> : <p className="mt-2 text-xs text-slate-500">No grades mapped</p>}</div>)}
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Subject (optional)</span><input value={form.subject_name} onChange={(e) => setForm({ ...form, subject_name: e.target.value })} maxLength={120} placeholder="Mathematics, English, General…" className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Question count (optional)</span><input type="number" min={1} max={200} value={form.question_count} onChange={(e) => setForm({ ...form, question_count: e.target.value })} placeholder="e.g. 25" className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Starts at</span><input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Ends at</span><input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Registration opens (optional)</span><input type="datetime-local" value={form.registration_opens_at} onChange={(e) => setForm({ ...form, registration_opens_at: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Registration closes (optional)</span><input type="datetime-local" value={form.registration_closes_at} onChange={(e) => setForm({ ...form, registration_closes_at: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium text-slate-700">Status</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as EventForm["status"] })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3">{statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}</select></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium text-slate-700">Rules and question requirements</span><textarea value={form.rules} onChange={(e) => setForm({ ...form, rules: e.target.value })} maxLength={5000} rows={3} placeholder="Eligibility, format, judging criteria and question requirements" className="w-full rounded-lg border border-slate-200 p-3" /></label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void save()} disabled={saving || loading}>{saving ? "Saving…" : editingId ? "Save changes" : "Create event"}</SchoolPrimaryButton>{editingId && <SchoolSecondaryButton onClick={resetForm} disabled={saving}>Cancel edit</SchoolSecondaryButton>}</div>
      </SchoolPanel>
      <SchoolPanel title={`School academic events (${events.length})`} description="Event records and changes are retained in the school audit history.">
        {loading && <p className="py-3 text-sm text-slate-500">Loading events…</p>}
        {!loading && !events.length && <SchoolEmptyState title="No academic events yet" description="Create a draft or scheduled school competition, tournament or challenge above." />}
        {!loading && events.length > 0 && <div className="space-y-3">{events.map((event) => <div key={event.id} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-slate-900">{event.title}</p><p className="mt-1 text-xs text-slate-500">{event.event_type} · {event.academic_year_name} · {event.subject_name || "Multiple subjects"}</p></div><span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">{statusLabels[event.status]}</span></div>
          <p className="mt-2 text-sm text-slate-600">{event.description || "No description added."}</p>
          <p className="mt-2 text-xs text-slate-500">Grades: {event.grade_labels.join(", ")} · {new Date(event.starts_at).toLocaleString()} – {new Date(event.ends_at).toLocaleString()}</p>
          <div className="mt-3 flex flex-wrap gap-2"><SchoolSecondaryButton onClick={() => startEdit(event)}>Edit event</SchoolSecondaryButton><SchoolSecondaryButton onClick={() => void toggleAudit(event.id)}>{openAuditId === event.id ? "Hide history" : "View history"}</SchoolSecondaryButton></div>
          {openAuditId === event.id && <div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-slate-500">Change history</p>{!auditByEvent[event.id] ? <p className="mt-2 text-xs text-slate-500">Loading history…</p> : auditByEvent[event.id].length ? <div className="mt-2 space-y-2">{auditByEvent[event.id].map((entry, index) => <div key={`${entry.created_at}-${index}`} className="border-l-2 border-slate-300 pl-3"><p className="text-xs font-medium text-slate-800">{entry.event_type.replace("_", " ")} · {entry.actor_name}</p><p className="text-xs text-slate-500">{new Date(entry.created_at).toLocaleString()}{entry.previous_status || entry.new_status ? ` · ${entry.previous_status || "new"} → ${entry.new_status || "—"}` : ""}</p></div>)}</div> : <p className="mt-2 text-xs text-slate-500">No audit entries recorded.</p>}</div>}
        </div>)}</div>}
      </SchoolPanel>
      <p className="text-xs text-slate-500">This is an academic planning and coordination workflow. Student registration, question-bank assembly, live brackets, scoring and prizes are not activated by creating an event.</p>
    </div>
  );
}

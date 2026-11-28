import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarClock, ClipboardCheck, RefreshCw, ShieldCheck, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState, SchoolMetric, SchoolPageHeading, SchoolPanel, SchoolSecondaryButton, SchoolStatus,
} from "@/components/school/SchoolPortalPrimitives";

type Member = {
  id: string;
  user_id: string;
  school_role: string;
  status: string;
  grade_label?: string | null;
};

type Task = {
  id: string;
  title: string;
  assigned_to_membership_id: string;
  assigned_by_membership_id: string;
  status: string;
  due_date?: string | null;
  priority: string;
  task_type: string;
  created_at: string;
};

type Props = {
  schoolId?: string;
  tasks: Task[];
  members: Member[];
  profiles: Record<string, { name?: string; username?: string }>;
  onOpenStaffSupport: () => void;
  onOpenCurriculum: () => void;
};

type AuditEvent = {
  id: string;
  source: string;
  eventType: string;
  actorId?: string | null;
  createdAt: string;
  summary: string;
  searchable: string;
};

const db = supabase as any;

function safeSummary(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}

export default function SchoolManagerAccountabilityWorkspace({
  schoolId, tasks, members, profiles, onOpenStaffSupport, onOpenCurriculum,
}: Props) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [interventions, setInterventions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadErrors, setLoadErrors] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");

  const memberName = useCallback((membershipId?: string | null) => {
    if (!membershipId) return "Not recorded";
    const member = members.find((item) => item.id === membershipId);
    if (!member) return "School member";
    return profiles[member.user_id]?.name || profiles[member.user_id]?.username || "School member";
  }, [members, profiles]);

  const actorName = useCallback((actorId?: string | null) => {
    if (!actorId) return "Not recorded";
    return profiles[actorId]?.name || profiles[actorId]?.username || memberName(actorId);
  }, [profiles, memberName]);

  const load = useCallback(async () => {
    if (!schoolId) {
      setEvents([]);
      setInterventions([]);
      return;
    }
    setLoading(true);
    const sources = [
      {
        label: "Student and staff records",
        query: db.from("school_record_events").select("id,membership_id,event_type,details,actor_id,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Student and staff records", eventType: row.event_type,
          actorId: row.actor_id, createdAt: row.created_at,
          summary: safeSummary(row.details),
          searchable: safeSummary(row.details) + " " + row.event_type + " " + memberName(row.membership_id),
        }),
      },
      {
        label: "School structure",
        query: db.from("school_leadership_structure_events").select("id,actor_user_id,event_type,details,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "School structure", eventType: row.event_type,
          actorId: row.actor_user_id, createdAt: row.created_at,
          summary: safeSummary(row.details),
          searchable: safeSummary(row.details) + " " + row.event_type,
        }),
      },
      {
        label: "Leadership appointments",
        query: db.from("school_leadership_audit_events").select("id,appointment_id,actor_user_id,event_type,reason,created_at,after_state")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Leadership appointments", eventType: row.event_type,
          actorId: row.actor_user_id, createdAt: row.created_at,
          summary: [row.reason, safeSummary(row.after_state)].filter(Boolean).join(" · "),
          searchable: [row.reason, safeSummary(row.after_state), row.event_type].join(" "),
        }),
      },
      {
        label: "Leadership operations",
        query: db.from("school_leadership_action_events").select("id,actor_user_id,action_type,target_table,target_id,reason,created_at,before_state,after_state")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Leadership operations", eventType: row.action_type,
          actorId: row.actor_user_id, createdAt: row.created_at,
          summary: [row.target_table, row.reason, safeSummary(row.after_state)].filter(Boolean).join(" · "),
          searchable: [row.target_table, row.reason, safeSummary(row.before_state), safeSummary(row.after_state), row.action_type].join(" "),
        }),
      },
      {
        label: "Finance",
        query: db.from("school_finance_audit_events").select("id,actor_id,entity_type,entity_id,event_type,details,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Finance", eventType: row.event_type,
          actorId: row.actor_id, createdAt: row.created_at,
          summary: row.entity_type + " · " + safeSummary(row.details),
          searchable: row.entity_type + " " + row.event_type + " " + safeSummary(row.details),
        }),
      },
      {
        label: "Timetable and calendar",
        query: db.from("school_operations_audit_events").select("id,actor_user_id,entity_type,entity_id,action_type,reason,before_state,after_state,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Timetable and calendar", eventType: row.action_type + " " + row.entity_type,
          actorId: row.actor_user_id, createdAt: row.created_at,
          summary: row.reason,
          searchable: [row.reason, row.entity_type, row.action_type, safeSummary(row.before_state), safeSummary(row.after_state)].join(" "),
        }),
      },
      {
        label: "Curriculum units",
        query: db.from("school_curriculum_unit_events").select("id,actor_user_id,event_type,unit_snapshot,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Curriculum units", eventType: row.event_type,
          actorId: row.actor_user_id, createdAt: row.created_at,
          summary: safeSummary(row.unit_snapshot),
          searchable: safeSummary(row.unit_snapshot) + " " + row.event_type,
        }),
      },
      {
        label: "Curriculum delivery",
        query: db.from("school_curriculum_progress_events").select("id,actor_membership_id,previous_status,new_status,note,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Curriculum delivery", eventType: row.previous_status ? row.previous_status + " → " + row.new_status : row.new_status,
          actorId: row.actor_membership_id, createdAt: row.created_at,
          summary: row.note || "Curriculum delivery status updated",
          searchable: [row.previous_status, row.new_status, row.note].join(" "),
        }),
      },
      {
        label: "Academic support plans",
        query: db.from("school_academic_intervention_events").select("id,actor_membership_id,previous_status,new_status,reason,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
        map: (row: any): AuditEvent => ({
          id: row.id, source: "Academic support plans", eventType: row.previous_status ? row.previous_status + " → " + row.new_status : row.new_status,
          actorId: row.actor_membership_id, createdAt: row.created_at,
          summary: row.reason,
          searchable: [row.previous_status, row.new_status, row.reason].join(" "),
        }),
      },
    ];

    const results = await Promise.all([
      ...sources.map((source) => source.query),
      db.from("school_academic_interventions")
        .select("id,student_membership_id,section_id,academic_year_id,subject_name,category,target_date,status,created_by_membership_id,updated_at")
        .eq("school_id", schoolId).order("updated_at", { ascending: false }).limit(100),
    ]);
    const nextEvents: AuditEvent[] = [];
    const errors: string[] = [];
    sources.forEach((source, index) => {
      const result = results[index];
      if (result.error) {
        errors.push(source.label);
        return;
      }
      (result.data ?? []).forEach((row: any) => nextEvents.push(source.map(row)));
    });
    const interventionResult = results[sources.length];
    if (interventionResult.error) errors.push("Academic improvement plans");
    setEvents(nextEvents.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    setInterventions(interventionResult.data ?? []);
    setLoadErrors(errors);
    setLoading(false);
  }, [schoolId, memberName]);

  useEffect(() => { void load(); }, [load]);

  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const actionTasks = tasks.filter((task) => ["follow_up", "academic", "oversight", "finance"].includes(task.task_type));
  const openTasks = actionTasks.filter((task) => ["open", "in_progress", "submitted", "returned"].includes(task.status));
  const overdueTasks = openTasks.filter((task) => task.due_date && task.due_date < today);
  const filteredEvents = useMemo(() => events.filter((event) => {
    const matchesSource = sourceFilter === "all" || event.source === sourceFilter;
    const term = search.trim().toLowerCase();
    return matchesSource && (!term || [event.source, event.eventType, event.summary, event.searchable, actorName(event.actorId)].join(" ").toLowerCase().includes(term));
  }), [events, search, sourceFilter, actorName]);

  const interventionOpen = interventions.filter((item) => ["open", "in_progress"].includes(item.status));
  const interventionOverdue = interventionOpen.filter((item) => item.target_date && item.target_date < today);
  const sourceOptions = [...new Set(events.map((event) => event.source))].sort();

  return (
    <div className="space-y-5">
      <SchoolPageHeading
        title="School accountability & improvement"
        description="Track existing school follow-ups, academic support plans, and auditable operational decisions. This workspace is read-only and uses records already stored for this school."
        action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh records</SchoolSecondaryButton>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Open follow-up actions" value={openTasks.length} detail="Existing staff task register" icon={ClipboardCheck} />
        <SchoolMetric label="Overdue follow-ups" value={overdueTasks.length} detail="Open actions past their due date" icon={CalendarClock} />
        <SchoolMetric label="Active academic support plans" value={interventionOpen.length} detail="Within the latest 100 loaded plans" icon={TrendingUp} />
        <SchoolMetric label="Overdue academic plans" value={interventionOverdue.length} detail="Plans past target date" icon={AlertCircle} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SchoolPanel title="School improvement follow-ups" description="A school-wide view of existing follow-up, academic, and oversight tasks. Assignments and status changes remain in Staff & Student Support.">
          {actionTasks.length ? (
            <div className="divide-y divide-slate-100">
              {actionTasks.slice(0, 12).map((task) => (
                <div key={task.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-800">{task.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{memberName(task.assigned_to_membership_id)} · {task.task_type.replace(/_/g, " ")} · {task.priority} priority</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <SchoolStatus value={task.status} />
                    <span className={"text-xs " + (task.due_date && task.due_date < today && !["verified", "cancelled"].includes(task.status) ? "font-semibold text-rose-700" : "text-slate-500")}>{task.due_date ? "Due " + task.due_date : "No due date"}</span>
                  </div>
                </div>
              ))}
              {actionTasks.length > 12 && <p className="pt-3 text-xs text-slate-500">Showing 12 of {actionTasks.length} existing actions.</p>}
            </div>
          ) : <SchoolEmptyState title="No improvement follow-ups recorded" description="School follow-up actions will appear here when they are created through the existing staff task workflow." />}
          <div className="mt-3 flex flex-wrap gap-2">
            <SchoolSecondaryButton onClick={onOpenStaffSupport}>Open task register</SchoolSecondaryButton>
          </div>
        </SchoolPanel>

        <SchoolPanel title="Academic improvement plans" description="Latest 100 existing student support plans, shown as a school-level progress summary. Individual student concerns and plan text are not exposed in this overview.">
          <div className="mb-3 grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="text-xs text-slate-500">Open / in progress</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{interventionOpen.length}</p></div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="text-xs text-slate-500">Overdue</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{interventionOverdue.length}</p></div>
          </div>
          {interventions.length ? <div className="divide-y divide-slate-100">
            {interventions.slice(0, 8).map((item) => {
              const student = members.find((member) => member.id === item.student_membership_id);
              return <div key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-semibold text-slate-800">{item.subject_name} · {profiles[student?.user_id || ""]?.name || "Student"}</p><p className="mt-1 text-xs text-slate-500">{student?.grade_label || "Grade not recorded"} · {item.category.replace(/_/g, " ")}</p></div>
                <div className="flex items-center gap-2"><SchoolStatus value={item.status} /><span className="text-xs text-slate-500">{item.target_date ? "Target " + item.target_date : "No target date"}</span></div>
              </div>;
            })}
            {interventions.length > 8 && <p className="pt-3 text-xs text-slate-500">Showing 8 of {interventions.length} recent plans.</p>}
          </div> : <SchoolEmptyState title="No academic improvement plans" description="Academic intervention plans appear here when the school records them in Curriculum & Support." />}
          <div className="mt-3"><SchoolSecondaryButton onClick={onOpenCurriculum}>Open curriculum & support</SchoolSecondaryButton></div>
        </SchoolPanel>
      </div>

      <SchoolPanel title="School-wide audit trail" description="Read-only events from student records, leadership, finance, operations, curriculum delivery, and academic support. Latest 100 records per event stream are loaded.">
        {loadErrors.length > 0 && <div role="status" className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>Some audit sources could not be loaded: {loadErrors.join(", ")}. Available sources remain visible; this view is not a complete audit export.</span></div>}
        <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
          <input className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search event, actor, reason, or details…" aria-label="Search school accountability audit" />
          <select className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" value={sourceFilter} onChange={(event) => setSourceFilter(event.target.value)} aria-label="Filter audit source">
            <option value="all">All event sources</option>
            {sourceOptions.map((source) => <option key={source} value={source}>{source}</option>)}
          </select>
        </div>
        {loading && <p className="mb-2 text-xs text-slate-500">Refreshing school accountability records…</p>}
        {filteredEvents.length ? <div className="divide-y divide-slate-100">
          {filteredEvents.slice(0, 100).map((event) => <div key={event.source + "-" + event.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold capitalize text-slate-800">{event.eventType.replace(/_/g, " ")}</p><SchoolStatus value={event.source} /></div>
              <p className="mt-1 text-xs text-slate-500">{event.source} · By {actorName(event.actorId)}</p>
              {event.summary && <p className="mt-1 break-words text-xs text-slate-600">{event.summary}</p>}
            </div>
            <time className="shrink-0 text-xs tabular-nums text-slate-500">{new Date(event.createdAt).toLocaleString()}</time>
          </div>)}
          {filteredEvents.length > 100 && <p className="pt-3 text-xs text-slate-500">Showing the latest 100 matching events from {events.length} loaded records.</p>}
        </div> : <SchoolEmptyState title={search ? "No matching audit events" : "No audit events recorded"} description={search ? "Try another search term or event source." : "Auditable school operations will appear here as real records are created."} />}
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" />Audit sources are read-only. Existing database policies and guarded workflows remain authoritative.</div>
      </SchoolPanel>
    </div>
  );
}

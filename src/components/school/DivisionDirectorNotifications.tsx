import React, { useMemo, useState } from "react";
import { Check, Filter, Send, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SchoolPageHeading, SchoolPanel, SchoolEmptyState } from "@/components/school/SchoolPortalPrimitives";

type Props = {
  schoolId: string;
  divisionScope: string;
  members: any[];
  sections: any[];
  gradeMappings: any[];
  profiles: Record<string, any>;
  canViewStudents: boolean;
  canViewStaff: boolean;
};

type Audience = "students" | "parents" | "team_members" | "selected_students";

const audienceLabels: Record<Audience, string> = {
  students: "Students",
  parents: "Parents",
  team_members: "Team members",
  selected_students: "Selected students",
};

export default function DivisionDirectorNotifications({
  schoolId, divisionScope, members, sections, gradeMappings, profiles, canViewStudents, canViewStaff,
}: Props) {
  const [audience, setAudience] = useState<Audience>(canViewStudents ? "students" : "team_members");
  const [gradeLabel, setGradeLabel] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);

  const mappedGrades = useMemo(() => new Set(gradeMappings.map((item) => item.grade_label)), [gradeMappings]);
  const divisionStudents = useMemo(() => members.filter((member) =>
    member.school_role === "student"
    && member.status === "active"
    && mappedGrades.has(member.grade_label)
  ), [members, mappedGrades]);
  const visibleSections = useMemo(() => sections.filter((section) =>
    mappedGrades.has(section.grade_label)
    && (!gradeLabel || section.grade_label === gradeLabel)
  ), [sections, mappedGrades, gradeLabel]);
  const visibleStudents = useMemo(() => divisionStudents.filter((student) => {
    if (gradeLabel && student.grade_label !== gradeLabel) return false;
    if (sectionId && student.section_id !== sectionId) return false;
    const profile = profiles[student.user_id];
    const haystack = [profile?.name, profile?.username, student.school_username].filter(Boolean).join(" ").toLowerCase();
    return !search.trim() || haystack.includes(search.trim().toLowerCase());
  }), [divisionStudents, gradeLabel, sectionId, search, profiles]);

  const filters = {
    ...(gradeLabel ? { grade_label: gradeLabel } : {}),
    ...(sectionId ? { section_id: sectionId } : {}),
  };
  const selectedForRequest = audience === "selected_students" ? selectedIds : [];
  const availableAudiences = (Object.keys(audienceLabels) as Audience[]).filter((option) =>
    option === "team_members" ? canViewStaff : canViewStudents
  );

  const toggleStudent = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 500) {
        toast.error("Select no more than 500 students per announcement.");
        return current;
      }
      return [...current, id];
    });
    setPreviewCount(null);
  };

  const previewRecipients = async () => {
    if (audience === "selected_students" && selectedIds.length === 0) {
      toast.error("Select at least one student, or change the audience.");
      return;
    }
    setPreviewing(true);
    setPreviewCount(null);
    const { data, error } = await supabase.rpc("school_division_director_preview_notification" as any, {
      p_school_id: schoolId,
      p_audience: audience,
      p_filters: filters,
      p_selected_student_membership_ids: selectedForRequest,
    });
    setPreviewing(false);
    if (error) {
      toast.error(error.message || "Recipient preview could not be loaded.");
      return;
    }
    setPreviewCount(Number(data ?? 0));
  };

  const sendNotification = async () => {
    if (!title.trim() || title.trim().length > 160) return toast.error("Enter a title of 1–160 characters.");
    if (!body.trim() || body.trim().length > 1200) return toast.error("Enter a message of 1–1200 characters.");
    if (previewCount === null) return toast.error("Preview the recipients before sending.");
    if (previewCount < 1) return toast.error("There are no eligible recipients.");
    if (!window.confirm(`Send this notification to ${previewCount} ${previewCount === 1 ? "recipient" : "recipients"} in ${audienceLabels[audience]}?`)) return;

    setSending(true);
    try {
      const { data: sourceId, error: createError } = await supabase.rpc("school_division_director_create_notification" as any, {
        p_school_id: schoolId,
        p_audience: audience,
        p_title: title.trim(),
        p_body: body.trim(),
        p_filters: filters,
        p_selected_student_membership_ids: selectedForRequest,
      });
      if (createError || !sourceId) throw new Error(createError?.message || "The notification could not be prepared.");

      const { data, error } = await supabase.functions.invoke("send-push-notification", {
        body: { event_id: sourceId, kind: "division_director_announcement" },
      });
      let delivery = (data ?? {}) as Record<string, any>;
      if (error) {
        const response = (error as any).context;
        if (response?.clone) {
          try { delivery = { ...delivery, ...(await response.clone().json()) }; } catch { /* no structured error body */ }
        }
      }
      const inboxRecorded = delivery.inbox_recorded === true || delivery.event_recorded === true;
      if (error && !inboxRecorded) {
        throw new Error(delivery.error || error.message || "Notification delivery failed.");
      }

      const sent = Number(delivery.sent ?? 0);
      const attempted = Number(delivery.attempted ?? 0);
      if (inboxRecorded && delivery.error) {
        toast.success(`Saved to ${previewCount} recipients' inboxes. Push delivery is unavailable: ${delivery.error}`);
      } else if (inboxRecorded) {
        toast.success(`Notification recorded for ${previewCount} recipients. Push sent to ${sent} of ${attempted} devices.`);
      } else {
        toast.success(`Notification sent to ${previewCount} recipients.`);
      }
      setTitle("");
      setBody("");
      setSelectedIds([]);
      setPreviewCount(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Notification could not be sent.");
    } finally {
      setSending(false);
    }
  };

  const showStudentFilters = audience !== "team_members";
  return (
    <div className="space-y-5">
      <SchoolPageHeading
        title="Send division notification"
        description="Send an announcement to students, their linked parents, your division team, or individually selected students."
      />
      <SchoolPanel title="Compose notification" description="Notifications appear in recipients’ Master Minds inboxes. Push delivery depends on their enabled notification settings and registered devices.">
        <div className="grid gap-4">
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-600">Choose recipients</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {availableAudiences.map((option) => (
                <label key={option} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${audience === option ? "border-blue-600 bg-blue-50/60 text-blue-900" : "border-slate-200 text-slate-700"}`}>
                  <input type="radio" name="division-notification-audience" value={option} checked={audience === option} onChange={() => { setAudience(option); setPreviewCount(null); }} className="accent-blue-700" />
                  <span className="font-medium">{audienceLabels[option]}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {showStudentFilters && (
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-700"><Filter className="h-4 w-4" /> Filter by grade or class section</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">Grade
                  <select value={gradeLabel} onChange={(event) => { setGradeLabel(event.target.value); setSectionId(""); setPreviewCount(null); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm">
                    <option value="">All grades in my division</option>
                    {gradeMappings.map((mapping) => <option key={mapping.id} value={mapping.grade_label}>{mapping.grade_label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-600">Class section
                  <select value={sectionId} onChange={(event) => { setSectionId(event.target.value); setPreviewCount(null); }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm">
                    <option value="">All sections</option>
                    {visibleSections.map((section) => <option key={section.id} value={section.id}>{section.grade_label} · {section.section_name}</option>)}
                  </select>
                </label>
              </div>
            </div>
          )}

          {audience === "selected_students" && (
            <div className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-sm font-semibold text-slate-800">Select individual students</p><p className="text-xs text-slate-500">The grade and section filters above narrow this list.</p></div>
                <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800">{selectedIds.length} selected</span>
              </div>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student name or username" className="mb-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              {visibleStudents.length ? (
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {visibleStudents.map((student) => {
                    const name = profiles[student.user_id]?.name || student.school_username || "Student";
                    const checked = selectedIds.includes(student.id);
                    return <label key={student.id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-slate-50">
                      <input type="checkbox" checked={checked} onChange={() => toggleStudent(student.id)} className="h-4 w-4 accent-blue-700" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800">{name}</span><span className="text-xs text-slate-500">{student.grade_label} · {sections.find((section) => section.id === student.section_id)?.section_name || "No section"}</span></span>
                      {checked && <Check className="h-4 w-4 text-blue-700" />}
                    </label>;
                  })}
                </div>
              ) : <SchoolEmptyState title="No students match these filters" description="Change the grade, section or search text to find students." />}
            </div>
          )}

          <div className="grid gap-3">
            <label className="text-xs font-medium text-slate-600">Notification title
              <input value={title} maxLength={160} onChange={(event) => { setTitle(event.target.value); setPreviewCount(null); }} placeholder="e.g. Important division announcement" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
              <span className="mt-1 block text-right text-[11px] text-slate-400">{title.length}/160</span>
            </label>
            <label className="text-xs font-medium text-slate-600">Message
              <textarea value={body} maxLength={1200} rows={4} onChange={(event) => { setBody(event.target.value); setPreviewCount(null); }} placeholder="Write the announcement for your selected audience…" className="mt-1 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-800" />
              <span className="mt-1 block text-right text-[11px] text-slate-400">{body.length}/1200</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-2 text-xs text-slate-500"><Users className="h-4 w-4" />{previewCount === null ? "Preview the exact eligible recipient count before sending." : `${previewCount} eligible recipients`}</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={previewRecipients} disabled={previewing || sending || (audience === "selected_students" && selectedIds.length === 0)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">{previewing ? "Checking…" : "Preview recipients"}</button>
              <button type="button" onClick={sendNotification} disabled={sending || previewCount === null || previewCount < 1 || !title.trim() || !body.trim()} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"><Send className="h-4 w-4" />{sending ? "Sending…" : "Send notification"}</button>
            </div>
          </div>
        </div>
      </SchoolPanel>
      <SchoolPanel title="Audience and privacy">
        <p className="text-sm leading-6 text-slate-600">Recipients are resolved again by the server from your active division appointment, grade mappings, class sections, parent-child links and staff assignments. The client cannot send to accounts outside your division. The inbox record is saved even when a recipient has push notifications disabled or has no registered device.</p>
        <p className="mt-2 text-xs text-slate-500">Division: {divisionScope.replace(/_/g, " ")} · {divisionStudents.length} active students currently available in your scoped directory.</p>
      </SchoolPanel>
    </div>
  );
}

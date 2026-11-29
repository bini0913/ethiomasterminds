import React, { useMemo } from "react";
import {
  Award, CalendarCheck, ClipboardCheck, FileCheck2, FileClock, ShieldCheck, Users,
} from "lucide-react";
import {
  SchoolEmptyState, SchoolMetric, SchoolPanel, SchoolStatus,
} from "@/components/school/SchoolPortalPrimitives";

type HRMode = "insights" | "compliance";
type Props = {
  mode: HRMode;
  staff: any[];
  staffName: (membershipId: string) => string;
  attendance: any[];
  leaveRequests: any[];
  documents: any[];
  auditEvents: any[];
  evaluations: any[];
  canAttendance: boolean;
  canLeave: boolean;
  canDocuments: boolean;
  canEvaluations: boolean;
};

const localDate = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
const dateDaysAgo = (days: number) => {
  const date = new Date(`${localDate()}T00:00:00`);
  date.setDate(date.getDate() - days);
  return date.toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
};

export default function HRDirectorCompletionWorkspace(props: Props) {
  const {
    mode, staff, staffName, attendance, leaveRequests, documents, auditEvents,
    evaluations, canAttendance, canLeave, canDocuments, canEvaluations,
  } = props;
  const activeStaff = staff.filter((member) => member.status === "active");
  const today = localDate();
  const soonDate = useMemo(() => {
    const date = new Date(`${today}T00:00:00`);
    date.setDate(date.getDate() + 30);
    return date.toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
  }, [today]);
  const activeDocuments = documents.filter((item) => item.status === "active");
  const expiredDocuments = activeDocuments.filter((item) => item.expiry_date && item.expiry_date < today);
  const expiringDocuments = activeDocuments.filter((item) => item.expiry_date && item.expiry_date >= today && item.expiry_date <= soonDate);
  const pendingLeave = leaveRequests.filter((item) => item.status === "pending");
  const recentAttendance = attendance.filter((item) => item.attendance_date >= dateDaysAgo(30) && item.attendance_date <= today);
  const presentCount = recentAttendance.filter((item) => item.attendance_status === "present").length;
  const absentCount = recentAttendance.filter((item) => item.attendance_status === "absent").length;
  const lateCount = recentAttendance.filter((item) => item.attendance_status === "late").length;
  const excusedCount = recentAttendance.filter((item) => item.attendance_status === "excused").length;
  const averageRating = evaluations.length
    ? evaluations.reduce((sum, item) => sum + Number(item.rating || 0), 0) / evaluations.length
    : null;
  const followUpEvaluations = evaluations.filter((item) => Number(item.rating) <= 2);
  const missingContracts = activeStaff.filter((member) =>
    !activeDocuments.some((document) => document.staff_membership_id === member.id && document.document_type === "employment_contract"),
  );
  const missingAppointmentLetters = activeStaff.filter((member) =>
    !activeDocuments.some((document) => document.staff_membership_id === member.id && document.document_type === "appointment_letter"),
  );
  const recentAudit = auditEvents.slice(0, 100);

  if (mode === "insights") {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Workforce insights</h2>
          <p className="mt-1 text-sm text-slate-600">School-scoped trends calculated from recorded HR activity. Counts reflect available records, not assumed working days or targets.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Active staff" value={activeStaff.length} detail="Current active school memberships" icon={Users} />
          {canAttendance && <SchoolMetric label="Attendance records · 30 days" value={recentAttendance.length} detail={`${presentCount} present · ${absentCount} absent`} icon={CalendarCheck} />}
          {canLeave && <SchoolMetric label="Pending leave" value={pendingLeave.length} detail="Requests awaiting an authorized review" icon={ClipboardCheck} />}
          {canEvaluations && <SchoolMetric label="Average evaluation" value={averageRating === null ? "—" : `${averageRating.toFixed(1)} / 5`} detail={`${evaluations.length} recorded evaluations`} icon={Award} />}
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          {canAttendance && <SchoolPanel title="Staff attendance · last 30 days" description="Recorded staff attendance only; student attendance is not included.">
            {recentAttendance.length ? <div className="space-y-3">
              {[
                ["Present", presentCount, "bg-emerald-600"],
                ["Absent", absentCount, "bg-rose-600"],
                ["Late", lateCount, "bg-amber-500"],
                ["Excused", excusedCount, "bg-slate-500"],
              ].map(([label, count, color]) => {
                const total = recentAttendance.length;
                const amount = Number(count);
                return <div key={String(label)}>
                  <div className="mb-1 flex justify-between text-sm"><span className="text-slate-700">{label}</span><span className="font-semibold tabular-nums text-slate-900">{amount} · {Math.round(amount / total * 100)}%</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${amount / total * 100}%` }} /></div>
                </div>;
              })}
              <p className="text-xs text-slate-500">{recentAttendance.length} attendance entries across the most recent 30 calendar days.</p>
            </div> : <SchoolEmptyState title="No attendance records yet" description="Records will appear after authorized staff attendance is recorded." />}
          </SchoolPanel>}
          {canLeave && <SchoolPanel title="Leave request overview" description="Status counts from the school's current leave register.">
            <div className="grid grid-cols-2 gap-3">
              {["pending", "approved", "rejected"].map((status) => <div key={status} className="rounded-lg border border-slate-100 p-3"><p className="text-xs capitalize text-slate-500">{status}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{leaveRequests.filter((item) => item.status === status).length}</p></div>)}
            </div>
            {pendingLeave.length > 0 && <p className="mt-3 text-sm text-amber-700">{pendingLeave.length} request(s) need an authorized review.</p>}
          </SchoolPanel>}
          {canEvaluations && <SchoolPanel title="Performance review signals" description="A transparent summary of existing evaluations; ratings do not automatically change employment status.">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Average rating</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{averageRating === null ? "—" : averageRating.toFixed(1) + " / 5"}</p></div>
              <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Low-rating records</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{followUpEvaluations.length}</p></div>
            </div>
            {followUpEvaluations.length ? <div className="mt-3 divide-y divide-slate-100">{followUpEvaluations.slice(0, 8).map((item) => <div key={item.id} className="py-2 first:pt-0"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-800">{staffName(item.target_membership_id)}</p><SchoolStatus value={`rating ${item.rating}/5`} /></div><p className="mt-1 text-xs text-slate-500">{item.evaluation_type.replace(/_/g, " ")} · {item.period_start || "Period not specified"} to {item.period_end || "present"}</p></div>)}</div> : <p className="mt-3 text-sm text-slate-500">No evaluations rated 2/5 or below are currently recorded.</p>}
          </SchoolPanel>}
          {canDocuments && <SchoolPanel title="Employment document lifecycle" description="Expiry and renewal signals from registered private staff documents.">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Expiring in 30 days</p><p className="mt-1 text-2xl font-semibold text-slate-900">{expiringDocuments.length}</p></div>
              <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">Expired active docs</p><p className="mt-1 text-2xl font-semibold text-slate-900">{expiredDocuments.length}</p></div>
            </div>
          </SchoolPanel>}
        </div>
        {!canAttendance && !canLeave && !canEvaluations && !canDocuments && <SchoolEmptyState title="No workforce insight permissions" description="Ask the School Manager to grant the relevant HR oversight permissions to this appointment." />}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Employment records & HR compliance</h2>
        <p className="mt-1 text-sm text-slate-600">Review contract and appointment-document coverage, expiry follow-ups and the HR activity audit trail. This workspace reports record status; it does not hire, suspend, transfer or terminate staff.</p>
      </div>
      {canDocuments && <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Active employment documents" value={activeDocuments.length} detail="Private, registered school records" icon={FileCheck2} />
          <SchoolMetric label="Expired documents" value={expiredDocuments.length} detail="Renewal or verification follow-up" icon={FileClock} />
          <SchoolMetric label="Expiring in 30 days" value={expiringDocuments.length} detail="Upcoming expiry dates" icon={CalendarCheck} />
          <SchoolMetric label="Staff without contract file" value={missingContracts.length} detail="Based on active document records" icon={Users} />
        </div>
        <SchoolPanel title="Employment record coverage" description="Missing-file counts indicate that no active document of that type is registered. They are not a legal finding or an assumption that every role requires the same documents.">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">No active employment contract file</p><p className="mt-1 text-2xl font-semibold text-slate-900">{missingContracts.length}</p></div>
            <div className="rounded-lg border border-slate-100 p-3"><p className="text-xs text-slate-500">No active appointment letter file</p><p className="mt-1 text-2xl font-semibold text-slate-900">{missingAppointmentLetters.length}</p></div>
          </div>
          {(missingContracts.length || missingAppointmentLetters.length) ? <div className="mt-3 divide-y divide-slate-100">{activeStaff.filter((member) => missingContracts.includes(member) || missingAppointmentLetters.includes(member)).map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><div><p className="text-sm font-medium text-slate-800">{staffName(member.id)}</p><p className="text-xs text-slate-500">{member.school_role} · {member.school_username || "No username"}</p></div><div className="flex flex-wrap gap-2">{missingContracts.includes(member) && <SchoolStatus value="contract file missing" />}{missingAppointmentLetters.includes(member) && <SchoolStatus value="appointment file missing" />}</div></div>)}</div> : <p className="mt-3 text-sm text-emerald-700">All active staff have both document types registered.</p>}
        </SchoolPanel>
        <SchoolPanel title="Contract and document expiry register" description="Active documents with an expiry date, ordered by the nearest deadline.">
          {activeDocuments.filter((item) => item.expiry_date).sort((a, b) => String(a.expiry_date).localeCompare(String(b.expiry_date))).length ? <div className="divide-y divide-slate-100">{activeDocuments.filter((item) => item.expiry_date).sort((a, b) => String(a.expiry_date).localeCompare(String(b.expiry_date))).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{staffName(item.staff_membership_id)} · {item.document_type.replace(/_/g, " ")} · Effective {item.effective_date || "not specified"}</p></div><div className="text-right"><p className="text-sm font-semibold text-slate-800">{item.expiry_date}</p><SchoolStatus value={item.expiry_date < today ? "expired" : item.expiry_date <= soonDate ? "expiring soon" : "active"} /></div></div>)}</div> : <SchoolEmptyState title="No dated active documents" description="Add effective and expiry dates when registering employment contracts, appointment letters or qualifications." />}
        </SchoolPanel>
      </>}
      {!canDocuments && <SchoolEmptyState title="Employment document permission not granted" description="Ask the School Manager to grant manage staff documents to this HR Director appointment." />}
      {(canAttendance || canLeave || canDocuments) && <SchoolPanel title="HR audit history" description="Recent staff attendance, leave and document events recorded by the database. Sensitive notes and document contents are not displayed here.">
        {recentAudit.length ? <div className="divide-y divide-slate-100">{recentAudit.map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="text-sm font-medium text-slate-800">{event.event_type.replace(/_/g, " ")}</p><p className="mt-1 text-xs text-slate-500">{staffName(event.subject_membership_id)} · recorded by {staffName(event.actor_membership_id)}</p></div><p className="text-xs text-slate-400">{new Date(event.created_at).toLocaleString()}</p></div>)}</div> : <SchoolEmptyState title="No HR audit events yet" description="Attendance, leave and document actions will appear after they are recorded." />}
      </SchoolPanel>}
      {!canDocuments && !canAttendance && !canLeave && <SchoolEmptyState title="HR compliance permissions not granted" description="Ask the School Manager to grant staff-document, attendance or leave oversight." />}
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-600">
        <ShieldCheck className="mr-2 inline h-4 w-4" /> Account creation, staff transfers, role changes, appointment changes and employment-status decisions remain in the School Manager's authorized workflows. This report never treats a missing file or expired date as an automatic employment decision.
      </div>
    </div>
  );
}

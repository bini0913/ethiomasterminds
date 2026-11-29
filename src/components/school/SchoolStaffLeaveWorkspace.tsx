import React, { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clock3, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  SchoolEmptyState, SchoolField, SchoolPanel, SchoolPrimaryButton, SchoolSecondaryButton, SchoolStatus,
  schoolInputClass, schoolSelectClass, schoolTextareaClass,
} from "@/components/school/SchoolPortalPrimitives";

type LeaveRequest = {
  id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  submitted_at: string;
  reviewed_at: string | null;
  review_note: string | null;
};

type Props = { schoolId: string; membershipId: string };

const leaveTypes = [
  { value: "annual", label: "Annual leave" },
  { value: "sick", label: "Sick leave" },
  { value: "personal", label: "Personal leave" },
  { value: "maternity_paternity", label: "Maternity / paternity leave" },
  { value: "unpaid", label: "Unpaid leave" },
  { value: "other", label: "Other" },
];

const db = supabase as any;

export default function SchoolStaffLeaveWorkspace({ schoolId, membershipId }: Props) {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [leaveType, setLeaveType] = useState("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!schoolId || !membershipId) return;
    setLoading(true);
    setLoadError(null);
    const { data, error } = await db.from("school_staff_leave_requests")
      .select("id,leave_type,start_date,end_date,reason,status,submitted_at,reviewed_at,review_note")
      .eq("school_id", schoolId)
      .eq("staff_membership_id", membershipId)
      .order("submitted_at", { ascending: false })
      .limit(100);
    if (error) {
      setRequests([]);
      setLoadError(error.message || "Your leave history could not be loaded.");
    } else {
      setRequests((data ?? []) as LeaveRequest[]);
    }
    setLoading(false);
  }, [schoolId, membershipId]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!schoolId || !startDate || !endDate || endDate < startDate || reason.trim().length < 3 || reason.trim().length > 3000) {
      toast.error("Enter a valid leave type, date range and reason (3–3,000 characters).");
      return;
    }
    setSubmitting(true);
    const { error } = await db.rpc("school_staff_submit_leave_request", {
      p_school_id: schoolId,
      p_leave_type: leaveType,
      p_start_date: startDate,
      p_end_date: endDate,
      p_reason: reason.trim(),
    });
    if (error) {
      toast.error(error.message || "Your leave request could not be submitted.");
    } else {
      toast.success("Leave request submitted to the HR Director.");
      setLeaveType("annual");
      setStartDate("");
      setEndDate("");
      setReason("");
      await load();
    }
    setSubmitting(false);
  };

  const pendingCount = requests.filter((request) => request.status === "pending").length;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">My requests</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{requests.length}</p></div>
        <div className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Awaiting review</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{pendingCount}</p></div>
        <div className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Approved</p><p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{requests.filter((request) => request.status === "approved").length}</p></div>
      </div>

      <SchoolPanel title="Submit a leave request" description="Send a request to your school's HR Director. You can track the decision and any review note below.">
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          <div className="grid gap-3 sm:grid-cols-3">
            <SchoolField label="Leave type">
              <select className={schoolSelectClass} value={leaveType} onChange={(event) => setLeaveType(event.target.value)}>
                {leaveTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
            </SchoolField>
            <SchoolField label="Start date">
              <input required type="date" className={schoolInputClass} value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </SchoolField>
            <SchoolField label="End date">
              <input required type="date" min={startDate || undefined} className={schoolInputClass} value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </SchoolField>
          </div>
          <SchoolField label="Reason for request">
            <textarea required minLength={3} maxLength={3000} className={schoolTextareaClass} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explain the reason for your leave request." />
          </SchoolField>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">Your request is visible to you and authorized HR reviewers for this school.</p>
            <SchoolPrimaryButton type="submit" disabled={submitting || !startDate || !endDate || endDate < startDate || reason.trim().length < 3}>
              <Send className="mr-2 h-4 w-4" />{submitting ? "Submitting…" : "Submit request"}
            </SchoolPrimaryButton>
          </div>
        </form>
      </SchoolPanel>

      <SchoolPanel title="My leave history" description="Only requests linked to your active school staff account are shown." action={<SchoolSecondaryButton onClick={() => void load()} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</SchoolSecondaryButton>}>
        {loadError && <p role="alert" className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
        {loading ? <p className="py-5 text-center text-sm text-slate-500">Loading your leave history…</p>
          : requests.length ? <div className="divide-y divide-slate-100">{requests.map((request) => <article key={request.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="text-sm font-semibold capitalize text-slate-900">{request.leave_type.replace(/_/g, " ")}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{request.start_date} to {request.end_date}</p></div>
              <SchoolStatus value={request.status} />
            </div>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{request.reason}</p>
            <p className="text-xs text-slate-500">Submitted {new Date(request.submitted_at).toLocaleString()}</p>
            {request.reviewed_at && <p className="flex items-center gap-1 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />Reviewed {new Date(request.reviewed_at).toLocaleString()}</p>}
            {request.review_note && <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-600">HR review note: {request.review_note}</p>}
          </article>)}</div>
          : <SchoolEmptyState title="No leave requests yet" description="Your submitted leave requests and their decisions will appear here." />}
      </SchoolPanel>
    </div>
  );
}

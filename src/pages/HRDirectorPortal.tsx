import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, ClipboardList, Award, Wallet, RefreshCw, Search,
  TrendingUp, UserCheck, Clock3, FileText, Download, CalendarCheck, ClipboardCheck, Bell, CheckCheck, FileUp, Eye, Archive, BarChart3, ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import { useSchoolLeadership } from "@/components/school/SchoolLeadershipGate";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import SchoolStaffLeaveWorkspace from "@/components/school/SchoolStaffLeaveWorkspace";
import HRDirectorCompletionWorkspace from "@/components/school/HRDirectorCompletionWorkspace";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton, SchoolField, schoolInputClass,
} from "@/components/school/SchoolPortalPrimitives";

type Page = "overview" | "staff" | "performance" | "finance" | "invoices" | "attendance" | "leave" | "notifications" | "documents" | "insights" | "compliance";
const db = supabase as any;
const navItems: SchoolNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "insights", label: "Workforce Insights", icon: BarChart3 },
  { id: "compliance", label: "Employment & Compliance", icon: ShieldCheck },
  { id: "staff", label: "Staff Directory", icon: Users },
  { id: "attendance", label: "Staff Attendance", icon: CalendarCheck },
  { id: "leave", label: "Leave Requests", icon: ClipboardCheck },
  { id: "notifications", label: "HR Notifications", icon: Bell },
  { id: "documents", label: "Staff Documents", icon: FileText },
  { id: "performance", label: "Staff Performance", icon: Award },
  { id: "finance", label: "Finance Overview", icon: Wallet },
  { id: "invoices", label: "Invoice Publication", icon: FileText },
];

export default function HRDirectorPortal() {
  const { activeSchool } = useSchoolPortal();
  const { appointment } = useSchoolLeadership();
  const navigate = useNavigate();
  const schoolId = activeSchool?.id;
  const permissions = useMemo(() => new Set(appointment.permissions || []), [appointment.permissions]);
  const can = (permission: string) => permissions.has(permission);
  const [page, setPage] = useState<Page>("overview");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [tasks, setTasks] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [publishingInvoiceId, setPublishingInvoiceId] = useState<string | null>(null);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [reportStart, setReportStart] = useState("");
  const [reportEnd, setReportEnd] = useState("");
  const [reportGrade, setReportGrade] = useState("all");
  const [reportCurrency, setReportCurrency] = useState("all");
  const [reportStatus, setReportStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [staffRoleFilter, setStaffRoleFilter] = useState("all");
  const [staffStatusFilter, setStaffStatusFilter] = useState("all");
  const [evaluationSearch, setEvaluationSearch] = useState("");
  const [evaluationTypeFilter, setEvaluationTypeFilter] = useState("all");
  const [evaluationRatingFilter, setEvaluationRatingFilter] = useState("all");
  const [taskSearch, setTaskSearch] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("all");
  const [taskPriorityFilter, setTaskPriorityFilter] = useState("all");
  const [taskTypeFilter, setTaskTypeFilter] = useState("all");
  const [attendanceDate, setAttendanceDate] = useState(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" }));
  const [staffAttendance, setStaffAttendance] = useState<any[]>([]);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [hrAuditEvents, setHrAuditEvents] = useState<any[]>([]);
  const [attendanceDrafts, setAttendanceDrafts] = useState<Record<string, { status: string; note: string }>>({});
  const [savingAttendanceId, setSavingAttendanceId] = useState<string | null>(null);
  const [leaveRequests, setLeaveRequests] = useState<any[]>([]);
  const [leaveReviewNotes, setLeaveReviewNotes] = useState<Record<string, string>>({});
  const [reviewingLeaveId, setReviewingLeaveId] = useState<string | null>(null);
  const [notificationEvents, setNotificationEvents] = useState<any[]>([]);
  const [notificationUserId, setNotificationUserId] = useState<string | null>(null);
  const [markingNotificationId, setMarkingNotificationId] = useState<string | null>(null);
  const [staffDocuments, setStaffDocuments] = useState<any[]>([]);
  const [documentStaffId, setDocumentStaffId] = useState("");
  const [documentType, setDocumentType] = useState("employment_contract");
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentEffectiveDate, setDocumentEffectiveDate] = useState("");
  const [documentExpiryDate, setDocumentExpiryDate] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentSearch, setDocumentSearch] = useState("");
  const [documentStatusFilter, setDocumentStatusFilter] = useState("active");
  const [uploadingDocument, setUploadingDocument] = useState(false);
  const [openingDocumentId, setOpeningDocumentId] = useState<string | null>(null);
  const [archivingDocumentId, setArchivingDocumentId] = useState<string | null>(null);
  const [documentArchiveReasons, setDocumentArchiveReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setLoadError(null);
    try {
    const { data: authResult, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    const currentUserId = authResult.user?.id ?? null;
    setNotificationUserId(currentUserId);
    const attendanceHistoryDate = new Date();
    attendanceHistoryDate.setDate(attendanceHistoryDate.getDate() - 90);
    const attendanceHistoryFrom = attendanceHistoryDate.toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
    const requests: Record<string, Promise<any>> = {
      staff: db.from("school_memberships")
        .select("id,user_id,school_role,status,school_username,grade_label,section_id,created_at")
        .eq("school_id", schoolId)
        .in("school_role", ["admin", "teacher", "finance"])
        .in("status", ["active", "suspended"])
        .order("created_at", { ascending: false }),
    };
    if (can("manage_team_tasks")) {
      requests.tasks = db.from("school_staff_tasks")
        .select("id,title,task_type,priority,status,due_date,assigned_to_membership_id,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(200);
    }
    if (can("manage_staff_attendance")) {
      requests.attendanceHistory = (async () => {
        const pageSize = 1000;
        const allRows: any[] = [];
        for (let from = 0; ; from += pageSize) {
          const { data, error } = await db.from("school_staff_attendance")
            .select("id,staff_membership_id,attendance_date,attendance_status")
            .eq("school_id", schoolId)
            .gte("attendance_date", attendanceHistoryFrom)
            .order("attendance_date", { ascending: false })
            .order("id", { ascending: false })
            .range(from, from + pageSize - 1);
          if (error) return { data: null, error };
          const page = data ?? [];
          allRows.push(...page);
          if (page.length < pageSize) break;
        }
        return { data: allRows, error: null };
      })();
      requests.staffAttendance = db.from("school_staff_attendance")
        .select("id,staff_membership_id,attendance_date,attendance_status,note,recorded_by_membership_id,updated_at")
        .eq("school_id", schoolId)
        .eq("attendance_date", attendanceDate)
        .order("staff_membership_id");
    }
    if (can("review_staff_leave")) {
      requests.leaveRequests = db.from("school_staff_leave_requests")
        .select("id,staff_membership_id,leave_type,start_date,end_date,reason,status,submitted_at,reviewed_at,review_note")
        .eq("school_id", schoolId)
        .order("submitted_at", { ascending: false })
        .limit(300);
    }
    if (can("manage_staff_attendance") || can("review_staff_leave") || can("manage_staff_documents")) {
      requests.hrAuditEvents = db.from("school_staff_hr_audit_events")
        .select("id,actor_membership_id,subject_membership_id,event_type,record_id,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(500);
    }
    if (can("manage_staff_documents")) {
      requests.staffDocuments = db.from("school_hr_staff_documents")
        .select("id,staff_membership_id,uploaded_by_membership_id,document_type,title,original_filename,storage_path,mime_type,file_size_bytes,effective_date,expiry_date,status,created_at,archived_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(500);
    }
    if (can("view_staff_evaluations")) {
      requests.evaluations = db.from("school_staff_evaluations")
        .select("id,target_membership_id,evaluation_type,rating,period_start,period_end,notes,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .limit(200);
    }
    if (currentUserId && (can("review_staff_leave") || can("view_staff_evaluations"))) {
      requests.notifications = db.from("notification_events")
        .select("id,kind,title,body,data,created_at,read_at")
        .eq("user_id", currentUserId)
        .contains("data", { school_id: schoolId })
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(100);
    }
    if (can("view_finance_summary")) {
      requests.invoices = db.rpc("school_hr_get_invoice_publication_queue", { p_school_id: schoolId });
      requests.payments = (async () => {
        const pageSize = 1000;
        const allPayments: any[] = [];
        for (let from = 0; ; from += pageSize) {
          const { data, error } = await db.from("school_fee_payments")
            .select("id,invoice_id,amount,status,received_at,receipt_number,payment_method")
            .eq("school_id", schoolId)
            .eq("status", "confirmed")
            .order("received_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, from + pageSize - 1);
          if (error) return { data: null, error };
          const page = data ?? [];
          allPayments.push(...page);
          if (page.length < pageSize) break;
        }
        return { data: allPayments, error: null };
      })();
    }
    const entries = await Promise.all(Object.entries(requests).map(async ([key, request]) => [key, await request] as const));
    const results = Object.fromEntries(entries) as Record<string, any>;
    const failed = Object.entries(results).find(([, result]) => result.error);
    if (failed) {
      setLoadError(failed[1].error.message || "School records could not be loaded.");
      setLoading(false);
      return;
    }
    const staffRows = results.staff.data ?? [];
    setStaff(staffRows);
    setTasks(results.tasks?.data ?? []);
    setEvaluations(results.evaluations?.data ?? []);
    const attendanceRows = results.staffAttendance?.data ?? [];
    setStaffAttendance(attendanceRows);
    setAttendanceHistory(results.attendanceHistory?.data ?? []);
    setHrAuditEvents(results.hrAuditEvents?.data ?? []);
    setAttendanceDrafts(Object.fromEntries(attendanceRows.map((row: any) => [row.staff_membership_id, { status: row.attendance_status, note: row.note || "" }])));
    setLeaveRequests(results.leaveRequests?.data ?? []);
    setNotificationEvents(results.notifications?.data ?? []);
    setStaffDocuments(results.staffDocuments?.data ?? []);
    const invoiceRows = results.invoices?.data ?? [];
    setInvoices(invoiceRows);
    setPayments(results.payments?.data ?? []);
    const userIds = [...new Set(staffRows.map((member: any) => member.user_id).filter(Boolean))];
    if (userIds.length) {
      const { data, error } = await db.from("profiles").select("id,name,username").in("id", userIds);
      if (error) {
        setLoadError(error.message || "Staff names could not be loaded.");
      } else {
        setProfiles(Object.fromEntries((data ?? []).map((profile: any) => [profile.id, profile])));
      }
    } else {
      setProfiles({});
    }
    } catch (error: unknown) {
      console.error("[Master Minds] HRDirectorPortal.tsx data load failed", error);
      setLoadError(error instanceof Error ? error.message : "School records could not be loaded. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, appointment.permissions, attendanceDate]);

  useEffect(() => { void load(); }, [load]);

  const staffName = (membershipId: string) => {
    const member = staff.find((item) => item.id === membershipId);
    return member ? profiles[member.user_id]?.name || member.school_username || "School staff member" : "School staff member";
  };
  const activeStaff = staff.filter((member) => member.status === "active");
  const suspendedStaff = staff.filter((member) => member.status === "suspended");
  const overdueInvoices = invoices.filter((invoice) => Number(invoice.balance) > 0 && invoice.due_date && new Date(invoice.due_date) < new Date());
  const byCurrency = (rows: any[], field: string) => rows.reduce((totals: Record<string, number>, row) => {
    const currency = row.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(row[field] || 0);
    return totals;
  }, {});
  const outstanding = byCurrency(invoices.filter((invoice) => Number(invoice.balance) > 0), "balance");
  const invoiceCurrency = new Map(invoices.map((invoice) => [invoice.id, invoice.currency || "ETB"]));
  const received = payments.reduce((totals: Record<string, number>, payment) => {
    const currency = invoiceCurrency.get(payment.invoice_id) || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(payment.amount || 0);
    return totals;
  }, {});
  const moneySummary = (values: Record<string, number>) => Object.entries(values).map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";
  const filteredStaff = staff.filter((member) => {
    const name = staffName(member.id).toLowerCase();
    const q = search.trim().toLowerCase();
    return (!q || [name, member.school_username, member.school_role, member.grade_label].some((value) => String(value || "").toLowerCase().includes(q)))
      && (staffRoleFilter === "all" || member.school_role === staffRoleFilter)
      && (staffStatusFilter === "all" || member.status === staffStatusFilter);
  });
  const filteredEvaluations = evaluations.filter((item) => {
    const q = evaluationSearch.trim().toLowerCase();
    return (!q || [staffName(item.target_membership_id), item.evaluation_type, item.notes, item.period_start, item.period_end].some((value) => String(value || "").toLowerCase().includes(q)))
      && (evaluationTypeFilter === "all" || item.evaluation_type === evaluationTypeFilter)
      && (evaluationRatingFilter === "all" || String(item.rating) === evaluationRatingFilter);
  });
  const filteredTasks = tasks.filter((task) => {
    const q = taskSearch.trim().toLowerCase();
    return (!q || [task.title, task.description, task.task_type, staffName(task.assigned_to_membership_id)].some((value) => String(value || "").toLowerCase().includes(q)))
      && (taskStatusFilter === "all" || task.status === taskStatusFilter)
      && (taskPriorityFilter === "all" || task.priority === taskPriorityFilter)
      && (taskTypeFilter === "all" || task.task_type === taskTypeFilter);
  });
  const pendingTasks = tasks.filter((task) => ["open", "in_progress", "submitted", "returned"].includes(task.status));
  const pendingInvoices = invoices.filter((invoice) => !invoice.published_at);
  const publishedInvoices = invoices.filter((invoice) => Boolean(invoice.published_at));
  const filteredInvoices = invoices.filter((invoice) => {
    const query = invoiceSearch.trim().toLowerCase();
    return !query || [invoice.invoice_number, invoice.description, invoice.student_display_name, invoice.grade_label].some((value) => String(value || "").toLowerCase().includes(query));
  });

  const exportStaffDirectory = () => {
    const header = ["Name", "School Username", "Role", "Status", "Grade", "Membership Created"];
    const rows = filteredStaff.map((member) => [staffName(member.id), member.school_username || "", member.school_role, member.status, member.grade_label || "", member.created_at || ""]);
    const cell = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "school-staff-directory.csv"; link.click(); URL.revokeObjectURL(url);
  };
  const exportStaffTasks = () => {
    const header = ["Task", "Assigned Staff", "Type", "Priority", "Status", "Due Date", "Created At"];
    const rows = filteredTasks.map((task) => [task.title, staffName(task.assigned_to_membership_id), task.task_type, task.priority, task.status, task.due_date || "", task.created_at || ""]);
    const quote = String.fromCharCode(34);
    const cell = (value: string) => quote + value.replace(/"/g, quote + quote) + quote;
    const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const link = document.createElement("a");
    link.href = url; link.download = "school-staff-task-register.csv"; link.click(); URL.revokeObjectURL(url);
  };
  const exportEvaluations = () => {
    const header = ["Staff Name", "Evaluation Type", "Rating", "Period Start", "Period End", "Notes", "Recorded At"];
    const rows = filteredEvaluations.map((item) => [staffName(item.target_membership_id), item.evaluation_type, String(item.rating), item.period_start || "", item.period_end || "", item.notes || "", item.created_at || ""]);
    const cell = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "staff-evaluations.csv"; link.click(); URL.revokeObjectURL(url);
  };
  const saveStaffAttendance = async (membershipId: string) => {
    const draft = attendanceDrafts[membershipId];
    if (!draft) return;
    setSavingAttendanceId(membershipId);
    try {
      const { error } = await db.rpc("school_hr_record_staff_attendance", {
        p_staff_membership_id: membershipId,
        p_attendance_date: attendanceDate,
        p_status: draft.status,
        p_note: draft.note || null,
      });
      if (error) throw error;
      toast.success("Staff attendance saved.");
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Staff attendance could not be saved.");
    } finally {
      setSavingAttendanceId(null);
    }
  };
  const reviewStaffLeave = async (requestId: string, approve: boolean) => {
    setReviewingLeaveId(requestId);
    try {
      const { error } = await db.rpc("school_hr_review_staff_leave", {
        p_request_id: requestId,
        p_approve: approve,
        p_note: leaveReviewNotes[requestId] || null,
      });
      if (error) throw error;
      toast.success(approve ? "Leave request approved." : "Leave request rejected.");
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Leave request could not be reviewed.");
    } finally {
      setReviewingLeaveId(null);
    }
  };
  const renderAttendance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Staff attendance" description="Record daily attendance for active school staff. These records are separate from student classroom attendance." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {can("manage_staff_attendance") ? <>
        <SchoolField label="Attendance date"><input type="date" className={schoolInputClass} max={new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" })} value={attendanceDate} onChange={(event) => setAttendanceDate(event.target.value)} /></SchoolField>
        <SchoolPanel title={`Daily staff register · ${activeStaff.length}`} description="Choose a status for each active staff member and save it. Existing records for the selected date are loaded automatically.">
          {activeStaff.length ? <div className="divide-y divide-slate-100">{activeStaff.map((member) => {
            const draft = attendanceDrafts[member.id] || { status: staffAttendance.find((row) => row.staff_membership_id === member.id)?.attendance_status || "present", note: staffAttendance.find((row) => row.staff_membership_id === member.id)?.note || "" };
            return <div key={member.id} className="grid gap-3 py-3 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_160px_minmax(0,1fr)_auto] md:items-end">
              <div><p className="text-sm font-semibold text-slate-900">{staffName(member.id)}</p><p className="mt-1 text-xs capitalize text-slate-500">{member.school_role} · {member.school_username || "No username"}</p></div>
              <SchoolField label="Status"><select className={schoolInputClass} value={draft.status} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [member.id]: { ...draft, status: event.target.value } }))}>{["present","absent","late","excused"].map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase()+status.slice(1)}</option>)}</select></SchoolField>
              <SchoolField label="Note (optional)"><input className={schoolInputClass} maxLength={1000} value={draft.note} onChange={(event) => setAttendanceDrafts((current) => ({ ...current, [member.id]: { ...draft, note: event.target.value } }))} placeholder="Brief attendance note" /></SchoolField>
              <SchoolPrimaryButton disabled={savingAttendanceId !== null} onClick={() => void saveStaffAttendance(member.id)}>{savingAttendanceId === member.id ? "Saving…" : "Save"}</SchoolPrimaryButton>
            </div>;
          })}</div> : <SchoolEmptyState title="No active staff" description="Active staff memberships will appear here." />}
        </SchoolPanel>
      </> : <SchoolEmptyState title="Attendance permission not granted" description="Ask the School Manager to grant staff-attendance permission to this appointment." />}
      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
    </div>
  );
  const renderLeave = () => {
    const pending = leaveRequests.filter((request) => request.status === "pending");
    return <div className="space-y-5">
      <SchoolPageHeading title="Staff leave requests" description="Review leave requests submitted by active staff members. Decisions are recorded with the reviewing HR Director and timestamp." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {can("review_staff_leave") ? <>
        <div className="grid gap-3 sm:grid-cols-3"><SchoolMetric label="Pending requests" value={pending.length} detail="Awaiting HR review" icon={Clock3} /><SchoolMetric label="Approved" value={leaveRequests.filter((request) => request.status === "approved").length} detail="Recorded decisions" icon={UserCheck} /><SchoolMetric label="Rejected" value={leaveRequests.filter((request) => request.status === "rejected").length} detail="Recorded decisions" icon={ClipboardCheck} /></div>
        <SchoolPanel title={`Leave register · ${leaveRequests.length}`} description="Review the requested leave type, date range and staff explanation. Approval does not modify staff accounts or payroll.">
          {leaveRequests.length ? <div className="divide-y divide-slate-100">{leaveRequests.map((request) => <div key={request.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold text-slate-900">{staffName(request.staff_membership_id)}</p><p className="mt-1 text-xs capitalize text-slate-500">{request.leave_type.replace(/_/g," ")} · {request.start_date} to {request.end_date}</p></div><SchoolStatus value={request.status} /></div>
            <p className="whitespace-pre-wrap text-sm text-slate-700">{request.reason}</p>
            {request.status === "pending" && request.staff_membership_id === appointment.membership_id ? <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">This is your own request. It must be reviewed by another authorized school leader.</p> : request.status === "pending" ? <div className="flex flex-col gap-2 sm:flex-row sm:items-end"><div className="min-w-0 flex-1"><SchoolField label="Review note (optional)"><input className={schoolInputClass} maxLength={1000} value={leaveReviewNotes[request.id] || ""} onChange={(event) => setLeaveReviewNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Decision note" /></SchoolField></div><SchoolSecondaryButton disabled={reviewingLeaveId !== null} onClick={() => void reviewStaffLeave(request.id, false)}>Reject</SchoolSecondaryButton><SchoolPrimaryButton disabled={reviewingLeaveId !== null} onClick={() => void reviewStaffLeave(request.id, true)}>{reviewingLeaveId === request.id ? "Saving…" : "Approve"}</SchoolPrimaryButton></div> : request.review_note ? <p className="text-xs text-slate-500">Review note: {request.review_note}</p> : null}
          </div>)}</div> : <SchoolEmptyState title="No leave requests" description="Staff leave requests will appear here when submitted through the staff leave workflow." />}
        </SchoolPanel>
      </> : <SchoolEmptyState title="Leave-review permission not granted" description="Ask the School Manager to grant staff-leave review permission to this appointment." />}
      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
      <SchoolPageHeading title="My leave requests" description="Submit and track your own leave separately from the staff requests you review." />
      {schoolId ? <SchoolStaffLeaveWorkspace schoolId={schoolId} membershipId={appointment.membership_id} /> : <SchoolEmptyState title="School unavailable" description="Select your active school to manage your own leave requests." />}
    </div>;
  };


  const uploadStaffDocument = async () => {
    if (!schoolId || !documentStaffId || !documentFile || !documentTitle.trim()) {
      toast.error("Choose a staff member, enter a title and select a document.");
      return;
    }
    if (!["application/pdf", "image/jpeg", "image/png"].includes(documentFile.type) || documentFile.size < 1 || documentFile.size > 20 * 1024 * 1024) {
      toast.error("Choose a PDF, JPEG or PNG file up to 20 MB.");
      return;
    }
    if (documentEffectiveDate && documentExpiryDate && documentExpiryDate < documentEffectiveDate) {
      toast.error("Expiry date cannot be earlier than the effective date.");
      return;
    }
    setUploadingDocument(true);
    const documentId = crypto.randomUUID();
    const safeFilename = documentFile.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-150) || "staff-document";
    const storagePath = `${schoolId}/${documentStaffId}/${documentId}/${safeFilename}`;
    try {
      const { error: uploadError } = await supabase.storage.from("school-hr-documents").upload(storagePath, documentFile, {
        contentType: documentFile.type, cacheControl: "3600", upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: registerError } = await db.rpc("school_hr_register_staff_document", {
        p_document_id: documentId, p_staff_membership_id: documentStaffId,
        p_document_type: documentType, p_title: documentTitle.trim(),
        p_original_filename: documentFile.name.slice(0, 180), p_storage_path: storagePath,
        p_mime_type: documentFile.type, p_file_size_bytes: documentFile.size,
        p_effective_date: documentEffectiveDate || null, p_expiry_date: documentExpiryDate || null,
      });
      if (registerError) {
        await supabase.storage.from("school-hr-documents").remove([storagePath]);
        throw registerError;
      }
      toast.success("Staff document uploaded and registered securely.");
      setDocumentTitle(""); setDocumentFile(null); setDocumentEffectiveDate(""); setDocumentExpiryDate("");
      const fileInput = document.getElementById("hr-staff-document-file") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Staff document could not be uploaded.");
    } finally { setUploadingDocument(false); }
  };

  const openStaffDocument = async (document: any) => {
    setOpeningDocumentId(document.id);
    try {
      const { data, error } = await supabase.storage.from("school-hr-documents").createSignedUrl(document.storage_path, 60);
      if (error) throw error;
      if (!data?.signedUrl) throw new Error("A secure document link could not be created.");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (error: any) {
      toast.error(error?.message || "Document could not be opened. Check your HR document permission.");
    } finally { setOpeningDocumentId(null); }
  };

  const archiveStaffDocument = async (documentId: string) => {
    const reason = (documentArchiveReasons[documentId] || "").trim();
    if (!reason) { toast.error("Enter a reason before archiving this document."); return; }
    setArchivingDocumentId(documentId);
    try {
      const { error } = await db.rpc("school_hr_archive_staff_document", { p_document_id: documentId, p_reason: reason });
      if (error) throw error;
      toast.success("Document archived. The private file remains retained.");
      setDocumentArchiveReasons((current) => ({ ...current, [documentId]: "" }));
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Document could not be archived.");
    } finally { setArchivingDocumentId(null); }
  };

  const renderDocuments = () => {
    const query = documentSearch.trim().toLowerCase();
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Addis_Ababa" });
    const expiryWindowEndDate = new Date(`${today}T00:00:00Z`);
    expiryWindowEndDate.setUTCDate(expiryWindowEndDate.getUTCDate() + 30);
    const expiryWindowEnd = expiryWindowEndDate.toISOString().slice(0, 10);
    const isExpired = (document: any) => document.status === "active" && Boolean(document.expiry_date) && document.expiry_date < today;
    const isExpiringSoon = (document: any) => document.status === "active" && Boolean(document.expiry_date) && document.expiry_date >= today && document.expiry_date <= expiryWindowEnd;
    const filtered = staffDocuments.filter((document) => {
      const member = staff.find((item) => item.id === document.staff_membership_id);
      const matchesStatus = documentStatusFilter === "all"
        || documentStatusFilter === "active" && document.status === "active"
        || documentStatusFilter === "archived" && document.status === "archived"
        || documentStatusFilter === "expiring" && isExpiringSoon(document)
        || documentStatusFilter === "expired" && isExpired(document);
      return matchesStatus
        && (!query || [document.title, document.original_filename, document.document_type, member ? staffName(member.id) : "", member?.school_username].some((value) => String(value || "").toLowerCase().includes(query)));
    });
    const activeCount = staffDocuments.filter((document) => document.status === "active").length;
    const archivedCount = staffDocuments.filter((document) => document.status === "archived").length;
    const expiredCount = staffDocuments.filter(isExpired).length;
    const expiringSoonCount = staffDocuments.filter(isExpiringSoon).length;
    return <div className="space-y-5">
      <SchoolPageHeading title="Staff documents" description="Manage private staff records and monitor expiry dates for contracts, appointments and qualifications." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {can("manage_staff_documents") ? <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Active documents" value={activeCount} detail="Available to authorized HR users" icon={FileText} />
          <SchoolMetric label="Expiring in 30 days" value={expiringSoonCount} detail="Active records needing renewal review" icon={Clock3} />
          <SchoolMetric label="Expired documents" value={expiredCount} detail="Active records past expiry date" icon={CalendarCheck} />
          <SchoolMetric label="Archived documents" value={archivedCount} detail="Retained in private storage" icon={Archive} />
        </div>
        <p className="text-xs text-slate-500">Expiry indicators use the school's local calendar date. They are review prompts only and do not automatically suspend staff or change employment status.</p>
        <SchoolPanel title="Upload a staff document" description="PDF, JPEG or PNG only · maximum 20 MB. Files are uploaded to private storage and registered against one staff member.">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <SchoolField label="Staff member"><select className={schoolInputClass} value={documentStaffId} onChange={(event) => setDocumentStaffId(event.target.value)}>
              <option value="">Select staff member</option>
              {staff.filter((member) => ["active", "suspended"].includes(member.status)).map((member) => <option key={member.id} value={member.id}>{staffName(member.id)} · {member.school_role} · {member.school_username || "No username"}</option>)}
            </select></SchoolField>
            <SchoolField label="Document type"><select className={schoolInputClass} value={documentType} onChange={(event) => setDocumentType(event.target.value)}>
              <option value="employment_contract">Employment contract</option><option value="appointment_letter">Appointment letter</option><option value="qualification">Qualification</option><option value="other">Other</option>
            </select></SchoolField>
            <SchoolField label="Document title"><input className={schoolInputClass} maxLength={120} value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} placeholder="e.g. Employment contract 2026/27" /></SchoolField>
            <SchoolField label="Effective date"><input type="date" className={schoolInputClass} value={documentEffectiveDate} onChange={(event) => setDocumentEffectiveDate(event.target.value)} /></SchoolField>
            <SchoolField label="Expiry date (optional)"><input type="date" className={schoolInputClass} min={documentEffectiveDate || undefined} value={documentExpiryDate} onChange={(event) => setDocumentExpiryDate(event.target.value)} /></SchoolField>
            <SchoolField label="File"><input id="hr-staff-document-file" type="file" accept="application/pdf,image/jpeg,image/png" className={schoolInputClass} onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} /></SchoolField>
          </div>
          {documentFile && <p className="mt-2 text-xs text-slate-500">Selected: {documentFile.name} · {(documentFile.size / 1024 / 1024).toFixed(2)} MB</p>}
          <div className="mt-4"><SchoolPrimaryButton disabled={uploadingDocument || !documentStaffId || !documentTitle.trim() || !documentFile} onClick={() => void uploadStaffDocument()}><FileUp className="mr-2 h-4 w-4" />{uploadingDocument ? "Uploading…" : "Upload document"}</SchoolPrimaryButton></div>
        </SchoolPanel>
        <SchoolPanel title={`Document register · ${filtered.length}`} description="Only registered documents in this school are listed. Opening a file requests a short-lived signed URL; archiving retains the file and audit history.">
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <SchoolField label="Search documents"><input className={schoolInputClass} value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Title, file name or staff member" /></SchoolField>
            <SchoolField label="Status"><select className={schoolInputClass} value={documentStatusFilter} onChange={(event) => setDocumentStatusFilter(event.target.value)}><option value="active">Active documents</option><option value="expiring">Expiring within 30 days</option><option value="expired">Expired documents</option><option value="archived">Archived documents</option><option value="all">All documents</option></select></SchoolField>
          </div>
          {filtered.length ? <div className="divide-y divide-slate-100">{filtered.map((document) => <div key={document.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-slate-900">{document.title}</p><SchoolStatus value={document.status} /></div>
                <p className="mt-1 text-sm text-slate-600">{staffName(document.staff_membership_id)} · {document.document_type.replace(/_/g, " ")}</p>
                <p className="mt-1 break-all text-xs text-slate-500">{document.original_filename} · {(Number(document.file_size_bytes) / 1024 / 1024).toFixed(2)} MB · {document.mime_type}</p>
                <p className="mt-1 text-xs text-slate-400">Effective {document.effective_date || "not specified"} · Expires {document.expiry_date || "not specified"} · Uploaded {new Date(document.created_at).toLocaleDateString()}</p>
                {document.status === "active" && document.expiry_date && (isExpired(document) || isExpiringSoon(document)) && <p className={`mt-1 text-xs font-semibold ${isExpired(document) ? "text-red-700" : "text-amber-700"}`}>{isExpired(document) ? "Expired — renewal review needed" : "Expires within 30 days — review renewal"}</p>}
              </div>
              <SchoolSecondaryButton disabled={openingDocumentId !== null} onClick={() => void openStaffDocument(document)}><Eye className="mr-2 h-4 w-4" />{openingDocumentId === document.id ? "Opening…" : "Preview / download"}</SchoolSecondaryButton>
            </div>
            {document.status === "active" && <div className="flex flex-col gap-2 sm:flex-row sm:items-end"><div className="min-w-0 flex-1"><SchoolField label="Archive reason"><input className={schoolInputClass} maxLength={500} value={documentArchiveReasons[document.id] || ""} onChange={(event) => setDocumentArchiveReasons((current) => ({ ...current, [document.id]: event.target.value }))} placeholder="Required audit reason" /></SchoolField></div><SchoolSecondaryButton disabled={archivingDocumentId !== null} onClick={() => void archiveStaffDocument(document.id)}><Archive className="mr-2 h-4 w-4" />{archivingDocumentId === document.id ? "Archiving…" : "Archive"}</SchoolSecondaryButton></div>}
          </div>)}</div> : <SchoolEmptyState title="No matching staff documents" description="Upload a document or adjust the search and status filters." />}
        </SchoolPanel>
        <p className="text-xs leading-5 text-slate-500">Document contents are not stored in public URLs. Signed links expire after 60 seconds. Archived files are retained and are not permanently deleted by this workspace.</p>
      </> : <SchoolEmptyState title="Staff-document permission not granted" description="Ask the School Manager to grant manage staff documents to this HR Director appointment." />}
      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
    </div>;
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!notificationUserId) return;
    setMarkingNotificationId(notificationId);
    try {
      const { error } = await db.from("notification_events")
        .update({ read_at: new Date().toISOString() })
        .eq("id", notificationId)
        .eq("user_id", notificationUserId);
      if (error) throw error;
      setNotificationEvents((current) => current.map((event) => event.id === notificationId
        ? { ...event, read_at: event.read_at || new Date().toISOString() } : event));
    } catch (error: any) {
      toast.error(error?.message || "Notification could not be marked as read.");
    } finally {
      setMarkingNotificationId(null);
    }
  };

  const renderNotifications = () => {
    const unread = notificationEvents.filter((event) => !event.read_at);
    return <div className="space-y-5">
      <SchoolPageHeading title="HR notifications" description="School-scoped updates for staff leave requests and performance records. Notifications use the existing Master Minds inbox." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2"><SchoolMetric label="Unread notifications" value={unread.length} detail="Awaiting review" icon={Bell} /><SchoolMetric label="Recent notifications" value={notificationEvents.length} detail="Latest 100 school-scoped events" icon={ClipboardList} /></div>
      <SchoolPanel title="Recent HR activity" description="Leave submissions, leave decisions and staff evaluation updates. Sensitive review notes are not copied into notification messages.">
        {notificationEvents.length ? <div className="divide-y divide-slate-100">{notificationEvents.map((event) => <div key={event.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-slate-900">{event.title}</p>{!event.read_at && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">New</span>}</div><p className="mt-1 text-sm text-slate-600">{event.body}</p><p className="mt-1 text-xs text-slate-400">{new Date(event.created_at).toLocaleString()}</p></div>
          {!event.read_at && <SchoolSecondaryButton disabled={markingNotificationId !== null} onClick={() => void markNotificationRead(event.id)}>{markingNotificationId === event.id ? "Saving…" : <><CheckCheck className="mr-2 h-4 w-4" />Mark read</>}</SchoolSecondaryButton>}
        </div>)}</div> : <SchoolEmptyState title="No HR notifications yet" description="New staff leave requests and performance updates will appear here when they occur." />}
      </SchoolPanel>
    </div>;
  };

  const publishInvoice = async (invoiceId: string) => {
    setPublishingInvoiceId(invoiceId);
    try {
      const { data, error } = await db.rpc("school_hr_publish_student_invoice", { p_invoice_id: invoiceId });
      if (error) throw error;
      toast.success(data?.already_published ? "Invoice was already published." : "Invoice published and parent notifications sent.");
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Invoice could not be published.");
    } finally {
      setPublishingInvoiceId(null);
    }
  };
  const renderOverview = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="HR & business operations" description="School-wide staff oversight and finance visibility. Staff appointments and account changes remain under the School Manager." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Active staff" value={activeStaff.length} detail="Admin, teacher and finance memberships" icon={Users} />
        <SchoolMetric label="Suspended staff" value={suspendedStaff.length} detail="Existing school memberships" icon={UserCheck} />
        <SchoolMetric label="Open staff tasks" value={pendingTasks.length} detail="Assigned and tracked through existing workflows" icon={ClipboardList} />
        <SchoolMetric label="Staff evaluations" value={evaluations.length} detail="Recorded evaluation entries" icon={Award} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SchoolPanel title="Staff snapshot" description="Current school membership records">
          <div className="space-y-3">
            {["admin", "teacher", "finance"].map((role) => {
              const count = activeStaff.filter((member) => member.school_role === role).length;
              return <div key={role} className="flex items-center justify-between rounded-md border border-slate-100 px-3 py-2"><span className="text-sm capitalize text-slate-700">{role === "admin" ? "Main Director account" : role === "finance" ? "Finance staff" : "Teachers"}</span><span className="text-sm font-semibold tabular-nums text-slate-900">{count}</span></div>;
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <SchoolPrimaryButton onClick={() => setPage("staff")}>Open staff directory</SchoolPrimaryButton>
            <SchoolSecondaryButton onClick={() => setPage("performance")}>Review performance</SchoolSecondaryButton>
          </div>
        </SchoolPanel>
        <SchoolPanel title="Finance snapshot" description="Read-only totals from this school's actual invoices and confirmed payments">
          {can("view_finance_summary") ? (
            <div className="space-y-3">
              <div><p className="text-xs text-slate-500">Outstanding invoices</p><p className="mt-1 text-lg font-semibold text-slate-900">{moneySummary(outstanding)}</p></div>
              <div><p className="text-xs text-slate-500">Confirmed payments received</p><p className="mt-1 text-lg font-semibold text-slate-900">{moneySummary(received)}</p></div>
              <div><p className="text-xs text-slate-500">Overdue invoices</p><p className="mt-1 text-lg font-semibold text-slate-900">{overdueInvoices.length}</p></div>
              <div className="flex flex-wrap gap-2"><SchoolSecondaryButton onClick={() => setPage("finance")}>View finance overview</SchoolSecondaryButton><SchoolPrimaryButton onClick={() => setPage("invoices")}>Review invoices</SchoolPrimaryButton></div>
            </div>
          ) : <SchoolEmptyState title="Finance summary not granted" description="Ask the School Manager to update this appointment's permissions." />}
        </SchoolPanel>
      </div>
      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
    </div>
  );

  const renderStaff = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Staff directory" description="School staff memberships, account status and profile details." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><SchoolField label="Search staff"><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className={`${schoolInputClass} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, username, role or grade" /></div></SchoolField><SchoolField label="Role"><select className={schoolInputClass} value={staffRoleFilter} onChange={(event) => setStaffRoleFilter(event.target.value)}><option value="all">All roles</option><option value="admin">Director account</option><option value="teacher">Teacher</option><option value="finance">Finance</option></select></SchoolField><SchoolField label="Membership status"><select className={schoolInputClass} value={staffStatusFilter} onChange={(event) => setStaffStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></SchoolField><div className="flex items-end"><SchoolSecondaryButton onClick={exportStaffDirectory}><Download className="mr-2 h-4 w-4" />Export filtered CSV</SchoolSecondaryButton></div></div>
      <SchoolPanel title={`Staff members · ${filteredStaff.length}`} description="Only staff memberships in the active school are shown">
        {filteredStaff.length ? <div className="divide-y divide-slate-100">
          {filteredStaff.map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div><p className="text-sm font-semibold text-slate-900">{staffName(member.id)}</p><p className="mt-1 text-xs text-slate-500">{member.school_username ? `@${member.school_username}` : "No school username"} · {member.school_role}{member.grade_label ? ` · ${member.grade_label}` : ""}</p></div>
            <div className="flex items-center gap-2"><SchoolStatus value={member.status} /><span className="text-xs text-slate-400">Membership added {new Date(member.created_at).toLocaleDateString()}</span></div>
          </div>)}
        </div> : <SchoolEmptyState title="No matching staff" description="Try another search or check that staff memberships have been created for this school." />}
      </SchoolPanel>
    </div>
  );

  const renderPerformance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Staff performance & tasks" description="Filter and export recorded evaluations, and monitor staff task status. This workspace does not change staff roles or appointments." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <SchoolPanel title="Staff evaluations" description="Recorded ratings and reviewer notes. Evaluation records are read-only in this portal; entry remains in the authorized School Manager workflow.">
        {can("view_staff_evaluations") && <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><SchoolField label="Search evaluations"><input className={schoolInputClass} value={evaluationSearch} onChange={(event) => setEvaluationSearch(event.target.value)} placeholder="Staff name or notes" /></SchoolField><SchoolField label="Evaluation type"><select className={schoolInputClass} value={evaluationTypeFilter} onChange={(event) => setEvaluationTypeFilter(event.target.value)}><option value="all">All types</option><option value="staff_performance">Staff performance</option><option value="academic_work">Academic work</option></select></SchoolField><SchoolField label="Rating"><select className={schoolInputClass} value={evaluationRatingFilter} onChange={(event) => setEvaluationRatingFilter(event.target.value)}><option value="all">All ratings</option>{[1,2,3,4,5].map((rating) => <option key={rating} value={String(rating)}>{rating}/5</option>)}</select></SchoolField><div className="flex items-end"><SchoolSecondaryButton onClick={exportEvaluations}><Download className="mr-2 h-4 w-4" />Export filtered CSV</SchoolSecondaryButton></div></div>}
        {can("view_staff_evaluations") && filteredEvaluations.length ? <div className="divide-y divide-slate-100">{filteredEvaluations.map((item) => <div key={item.id} className="py-3 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-slate-900">{staffName(item.target_membership_id)}</p><p className="mt-1 text-xs capitalize text-slate-500">{item.evaluation_type.replace(/_/g, " ")} · {item.period_start || "Period not specified"} to {item.period_end || "present"}</p></div><span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-800">{item.rating}/5</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{item.notes}</p></div>)}</div> : <SchoolEmptyState title="No staff evaluations" description="Evaluation records will appear here when they exist in the school's staff evaluation workflow." />}
      </SchoolPanel>
      <SchoolPanel title="Staff task register" description="School-scoped task follow-through. HR Director can monitor tasks and export the filtered register; task creation and verification remain with the existing authorized assigner workflow.">
        {can("manage_team_tasks") ? <><div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><SchoolField label="Search tasks"><input className={schoolInputClass} value={taskSearch} onChange={(event) => setTaskSearch(event.target.value)} placeholder="Title or staff member" /></SchoolField><SchoolField label="Task status"><select className={schoolInputClass} value={taskStatusFilter} onChange={(event) => setTaskStatusFilter(event.target.value)}><option value="all">All statuses</option>{["open","in_progress","submitted","verified","returned","cancelled"].map((value) => <option key={value} value={value}>{value.replace(/_/g," ")}</option>)}</select></SchoolField><SchoolField label="Priority"><select className={schoolInputClass} value={taskPriorityFilter} onChange={(event) => setTaskPriorityFilter(event.target.value)}><option value="all">All priorities</option>{["low","normal","high"].map((value) => <option key={value} value={value}>{value}</option>)}</select></SchoolField><SchoolField label="Task type"><select className={schoolInputClass} value={taskTypeFilter} onChange={(event) => setTaskTypeFilter(event.target.value)}><option value="all">All types</option>{["oversight","academic","finance","follow_up"].map((value) => <option key={value} value={value}>{value.replace(/_/g," ")}</option>)}</select></SchoolField><div className="flex items-end"><SchoolSecondaryButton onClick={exportStaffTasks}><Download className="mr-2 h-4 w-4" />Export CSV</SchoolSecondaryButton></div></div><p className="mb-3 text-xs text-slate-500">{filteredTasks.length} of {tasks.length} task records</p>{filteredTasks.length ? <div className="divide-y divide-slate-100">{filteredTasks.map((task) => <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-semibold text-slate-900">{task.title}</p><p className="mt-1 text-xs text-slate-500">{staffName(task.assigned_to_membership_id)} · {task.task_type.replace(/_/g," ")} · Due {task.due_date || "No due date"}</p></div><div className="flex items-center gap-2"><SchoolStatus value={task.priority} /><SchoolStatus value={task.status} /></div></div>)}</div> : <SchoolEmptyState title="No matching staff tasks" description="Adjust the filters or refresh to load the latest school task records." />}</> : <SchoolEmptyState title="Task oversight not granted" description="Ask the School Manager to grant team-task oversight to this HR Director appointment." />}
      </SchoolPanel>
    </div>
  );

  const renderInvoices = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Review and publish parent invoices" description="Finance prepares invoices. Review the invoice details here and publish them to make them visible to linked parents and send their notifications." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      {loadError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        <SchoolMetric label="Awaiting publication" value={pendingInvoices.length} detail="Prepared by Finance; not yet visible to parents" icon={FileText} />
        <SchoolMetric label="Published invoices" value={publishedInvoices.length} detail="Available to active linked parent accounts" icon={UserCheck} />
        <SchoolMetric label="Total invoices" value={invoices.length} detail="School-scoped invoice records" icon={Wallet} />
      </div>
      <SchoolField label="Search invoices">
        <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className={`${schoolInputClass} pl-9`} value={invoiceSearch} onChange={(event) => setInvoiceSearch(event.target.value)} placeholder="Search invoice number, student or grade" /></div>
      </SchoolField>
      <SchoolPanel title={`Invoice review queue · ${filteredInvoices.length}`} description="Publishing is audited. It does not change invoice amounts, payment balances or receipt records.">
        {filteredInvoices.length ? <div className="divide-y divide-slate-100">
          {filteredInvoices.map((invoice) => {
            const studentName = invoice.student_display_name || "Student record unavailable";
            return <div key={invoice.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold text-slate-900">{invoice.invoice_number}</p><SchoolStatus value={invoice.published_at ? "published" : "awaiting publication"} /><SchoolStatus value={invoice.status} /></div>
                <p className="mt-1 text-sm text-slate-700">{studentName} · {invoice.grade_label || "Grade not set"} · {invoice.description}</p>
                <p className="mt-1 text-xs text-slate-500">Issued {new Date(invoice.created_at).toLocaleDateString()} · Due {invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : "No due date"} · Paid {invoice.currency} {Number(invoice.paid_amount || 0).toLocaleString()} · Balance {invoice.currency} {Number(invoice.balance || 0).toLocaleString()}</p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">Invoice total: {invoice.currency} {Number(invoice.amount || 0).toLocaleString()}</p>
              </div>
              {!invoice.published_at && <SchoolPrimaryButton onClick={() => void publishInvoice(invoice.id)} disabled={publishingInvoiceId !== null}>
                {publishingInvoiceId === invoice.id ? "Publishing…" : "Publish to parents"}
              </SchoolPrimaryButton>}
            </div>;
          })}
        </div> : <SchoolEmptyState title="No invoices found" description="Finance-prepared invoices will appear here when they are generated for this school." />}
      </SchoolPanel>
      <p className="text-xs leading-5 text-slate-500">Parents receive an in-app notification only after publication. Existing historical invoices remain available. Payment recording, reversals and receipt generation remain with Finance.</p>
    </div>
  );

  const reportGrades = [...new Set(invoices.map((invoice) => invoice.grade_label).filter(Boolean))].sort();
  const reportCurrencies = [...new Set(invoices.map((invoice) => invoice.currency || "ETB"))].sort();
  const reportInvoices = invoices.filter((invoice) => {
    const issued = invoice.created_at ? new Date(invoice.created_at).toISOString().slice(0, 10) : "";
    return (!reportStart || issued >= reportStart)
      && (!reportEnd || issued <= reportEnd)
      && (reportGrade === "all" || invoice.grade_label === reportGrade)
      && (reportCurrency === "all" || (invoice.currency || "ETB") === reportCurrency)
      && (reportStatus === "all" || invoice.status === reportStatus);
  });
  const reportInvoiceIds = new Set(reportInvoices.map((invoice) => invoice.id));
  const reportPayments = payments.filter((payment) => {
    const receivedDate = payment.received_at ? new Date(payment.received_at).toISOString().slice(0, 10) : "";
    return reportInvoiceIds.has(payment.invoice_id)
      && (!reportStart || receivedDate >= reportStart)
      && (!reportEnd || receivedDate <= reportEnd);
  });
  const reportPaid = byCurrency(reportPayments.map((payment) => ({
    ...payment, currency: invoiceCurrency.get(payment.invoice_id) || "ETB",
  })), "amount");
  const reportDue = byCurrency(reportInvoices.filter((invoice) => Number(invoice.balance) > 0), "balance");
  const exportFinanceReport = () => {
    const header = ["Record Type", "Invoice", "Student", "Grade", "Currency", "Invoice Amount", "Paid", "Balance", "Status", "Due Date", "Published", "Payment Date", "Receipt", "Payment Method", "Payment Amount"];
    const rows: string[][] = [];
    reportInvoices.forEach((invoice) => rows.push([
      "Invoice", invoice.invoice_number, invoice.student_display_name || "", invoice.grade_label || "",
      invoice.currency || "ETB", String(invoice.amount ?? ""), String(invoice.paid_amount ?? ""),
      String(invoice.balance ?? ""), invoice.status, invoice.due_date || "", invoice.published_at ? "Yes" : "No", "", "", "", "",
    ]));
    reportPayments.forEach((payment) => {
      const invoice = invoices.find((item) => item.id === payment.invoice_id);
      rows.push(["Payment", invoice?.invoice_number || "", invoice?.student_display_name || "",
        invoice?.grade_label || "", invoice?.currency || "ETB", "", "", "", payment.status,
        "", invoice?.published_at ? "Yes" : "No", payment.received_at || "", payment.receipt_number || "",
        payment.payment_method || "", String(payment.amount ?? "")]);
    });
    const csvCell = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "school-finance-report.csv"; link.click();
    URL.revokeObjectURL(url);
  };
  const renderFinance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Finance overview" description="Read-only school finance summary and filtered reports. Transaction entry, fee setup, receipts and reversals stay in the existing School Finance workspace." action={<SchoolSecondaryButton onClick={() => navigate("/school/finance")}>Open Finance Operations <TrendingUp className="ml-2 h-4 w-4" /></SchoolSecondaryButton>} />
      {can("view_finance_summary") ? <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <SchoolMetric label="Outstanding balance" value={moneySummary(outstanding)} detail="Across unpaid school invoices" icon={Wallet} />
          <SchoolMetric label="Confirmed payments" value={moneySummary(received)} detail="Recorded school fee payments" icon={TrendingUp} />
          <SchoolMetric label="Overdue invoices" value={overdueInvoices.length} detail="Invoices past their due date" icon={Clock3} />
        </div>
        <SchoolPanel title="Financial reports" description="Filter school invoice and confirmed payment records. Amounts are grouped by currency and payment totals follow payment date.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <SchoolField label="Invoice period from"><input type="date" className={schoolInputClass} value={reportStart} onChange={(e) => setReportStart(e.target.value)} /></SchoolField>
            <SchoolField label="Invoice period to"><input type="date" className={schoolInputClass} value={reportEnd} onChange={(e) => setReportEnd(e.target.value)} /></SchoolField>
            <SchoolField label="Grade"><select className={schoolInputClass} value={reportGrade} onChange={(e) => setReportGrade(e.target.value)}><option value="all">All grades</option>{reportGrades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></SchoolField>
            <SchoolField label="Currency"><select className={schoolInputClass} value={reportCurrency} onChange={(e) => setReportCurrency(e.target.value)}><option value="all">All currencies</option>{reportCurrencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}</select></SchoolField>
            <SchoolField label="Invoice status"><select className={schoolInputClass} value={reportStatus} onChange={(e) => setReportStatus(e.target.value)}><option value="all">All statuses</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option></select></SchoolField>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SchoolMetric label="Invoices in report" value={reportInvoices.length} detail="Matching invoice issue date and filters" icon={FileText} />
            <SchoolMetric label="Invoice value" value={moneySummary(byCurrency(reportInvoices, "amount"))} detail="Total value of filtered invoices" icon={Wallet} />
            <SchoolMetric label="Payments in period" value={moneySummary(reportPaid)} detail="Confirmed payments by received date" icon={TrendingUp} />
            <SchoolMetric label="Remaining balance" value={moneySummary(reportDue)} detail="Outstanding on matching invoices" icon={Clock3} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <SchoolPrimaryButton onClick={exportFinanceReport}><Download className="mr-2 h-4 w-4" />Export CSV</SchoolPrimaryButton>
            <SchoolSecondaryButton onClick={() => { setReportStart(""); setReportEnd(""); setReportGrade("all"); setReportCurrency("all"); setReportStatus("all"); }}>Clear filters</SchoolSecondaryButton>
          </div>
        </SchoolPanel>
        <SchoolPanel title={`Filtered invoice register · ${reportInvoices.length}`} description="Invoice-level detail based on selected filters">
          {reportInvoices.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="px-2 py-2">Invoice / Student</th><th className="px-2 py-2">Grade</th><th className="px-2 py-2">Amount</th><th className="px-2 py-2">Paid</th><th className="px-2 py-2">Balance</th><th className="px-2 py-2">Status</th><th className="px-2 py-2">Due</th></tr></thead><tbody>{reportInvoices.map((invoice) => <tr key={invoice.id} className="border-b last:border-0"><td className="px-2 py-3"><div className="font-medium text-slate-900">{invoice.invoice_number}</div><div className="text-xs text-slate-500">{invoice.student_display_name || "Student"} · {invoice.description}</div></td><td className="px-2 py-3">{invoice.grade_label || "—"}</td><td className="px-2 py-3 tabular-nums">{invoice.currency} {Number(invoice.amount).toLocaleString()}</td><td className="px-2 py-3 tabular-nums">{invoice.currency} {Number(invoice.paid_amount).toLocaleString()}</td><td className="px-2 py-3 tabular-nums">{invoice.currency} {Number(invoice.balance).toLocaleString()}</td><td className="px-2 py-3"><SchoolStatus value={invoice.status} /></td><td className="px-2 py-3">{invoice.due_date || "—"}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No invoices match these filters" description="Adjust the date, grade, currency or status filters." />}
        </SchoolPanel>
      </> : <SchoolEmptyState title="Finance summary not granted" description="Ask the School Manager to grant finance-summary access." />}
      <SchoolPanel title="Finance operations" description="Use the existing school-scoped ledger for fee structures, invoices, payments, receipts, reversals and reports">
        <SchoolPrimaryButton onClick={() => navigate("/school/finance")}>Open School Finance</SchoolPrimaryButton>
      </SchoolPanel>
    </div>
  );

  let content: React.ReactNode;
  if (page === "attendance") content = renderAttendance();
  else if (page === "leave") content = renderLeave();
  else if (page === "notifications") content = renderNotifications();
  else if (page === "documents") content = renderDocuments();
  else if (page === "insights") content = <HRDirectorCompletionWorkspace mode="insights" staff={staff} staffName={staffName} attendance={attendanceHistory} leaveRequests={leaveRequests} documents={staffDocuments} auditEvents={hrAuditEvents} evaluations={evaluations} canAttendance={can("manage_staff_attendance")} canLeave={can("review_staff_leave")} canDocuments={can("manage_staff_documents")} canEvaluations={can("view_staff_evaluations")} />;
  else if (page === "compliance") content = <HRDirectorCompletionWorkspace mode="compliance" staff={staff} staffName={staffName} attendance={attendanceHistory} leaveRequests={leaveRequests} documents={staffDocuments} auditEvents={hrAuditEvents} evaluations={evaluations} canAttendance={can("manage_staff_attendance")} canLeave={can("review_staff_leave")} canDocuments={can("manage_staff_documents")} canEvaluations={can("view_staff_evaluations")} />;
  else if (page === "staff") content = renderStaff();
  else if (page === "performance") content = renderPerformance();
  else if (page === "finance") content = renderFinance();
  else if (page === "invoices") content = can("view_finance_summary") ? renderInvoices() : <SchoolEmptyState title="Invoice publication not granted" description="Ask the School Manager to grant finance oversight permission for this HR Director appointment." />;
  else content = renderOverview();

  return (
    <SchoolPortalShell
      role="finance"
      title="HR Director / Business Manager"
      navItems={navItems.filter((item) => item.id !== "performance" || can("view_staff_evaluations") || can("manage_team_tasks")).filter((item) => item.id !== "attendance" || can("manage_staff_attendance")).filter((item) => item.id !== "leave" || can("review_staff_leave")).filter((item) => item.id !== "notifications" || can("review_staff_leave") || can("view_staff_evaluations")).filter((item) => item.id !== "documents" || can("manage_staff_documents")).filter((item) => !["finance", "invoices"].includes(item.id) || can("view_finance_summary"))}
      activeItem={page}
      onNavigate={(next) => setPage(next as Page)}
      headerActions={<SchoolSecondaryButton onClick={() => navigate("/school/finance")}>Finance operations</SchoolSecondaryButton>}
    >
      {loading && <div className="mb-3 text-xs text-slate-500">Refreshing school records…</div>}
      {content}
    </SchoolPortalShell>
  );
}

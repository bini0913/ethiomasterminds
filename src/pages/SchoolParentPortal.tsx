import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard, Users, GraduationCap, CalendarCheck, ShieldCheck,
  ClipboardList, Wallet, MessageSquare, Bell, RefreshCw, Send, Check, Printer,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton, SchoolField,
  schoolInputClass, schoolSelectClass,
} from "@/components/school/SchoolPortalPrimitives";

const PARENT_DATA_PAGE_SIZE = 500;

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => Promise<{ data: T[] | null; error: { message?: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PARENT_DATA_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PARENT_DATA_PAGE_SIZE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PARENT_DATA_PAGE_SIZE) return rows;
  }
}

async function fetchOptionalRows<T>(
  label: string,
  fetchPage: (from: number, to: number) => Promise<{ data: T[] | null; error: { message?: string } | null }>,
): Promise<T[]> {
  try {
    return await fetchAllRows(fetchPage);
  } catch (error) {
    console.warn(`[Master Minds] School Parent Portal could not load ${label}; keeping the linked-child workspace available.`, error);
    return [];
  }
}

const navItems: SchoolNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "children", label: "My Children", icon: Users },
  { id: "results", label: "Academic Results", icon: GraduationCap },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "behavior", label: "Behavior Reports", icon: ShieldCheck },
  { id: "homework", label: "Homework", icon: ClipboardList },
  { id: "fees", label: "School Fees", icon: Wallet },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "notifications", label: "Notifications", icon: Bell },
];

export default function SchoolParentPortal() {
  const { activeSchool, activeMembership } = useSchoolPortal();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [children, setChildren] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [selectedChildId, setSelectedChildId] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [behaviorReports, setBehaviorReports] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [homeworkSubmissions, setHomeworkSubmissions] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [contacts, setContacts] = useState<any[]>([]);
  const [newTeacherId, setNewTeacherId] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const loadRequestRef = useRef(0);
  const loadedScopeRef = useRef<string | null>(null);
  const contactsRequestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadRequestRef.current;
    const isCurrentRequest = () => loadRequestRef.current === requestId;
    const scopeKey = `${schoolId ?? ""}:${activeMembership?.id ?? ""}`;

    if (loadedScopeRef.current !== scopeKey) {
      loadedScopeRef.current = scopeKey;
      setChildren([]); setProfiles({}); setSelectedChildId("");
      setResults([]); setTerms([]); setAttendanceRecords([]); setAttendanceSessions([]);
      setBehaviorReports([]); setHomework([]); setHomeworkSubmissions([]);
      setInvoices([]); setPayments([]); setNotifications([]); setAnnouncements([]);
      setConversations([]); setMessages([]); setContacts([]); setSelectedConversationId("");
    }

    if (!schoolId || !activeMembership?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const links = await fetchAllRows<any>(async (from, to) => await db
        .from("school_parent_student_links")
        .select("student_membership_id,status")
        .eq("school_id", schoolId)
        .eq("parent_membership_id", activeMembership.id)
        .eq("status", "active")
        .order("student_membership_id", { ascending: true })
        .range(from, to));
      if (!isCurrentRequest()) return;

      const studentIds: string[] = [...new Set(links.map((link: any) => String(link.student_membership_id)))];
      if (!studentIds.length) {
        setChildren([]); setProfiles({}); setSelectedChildId("");
        setResults([]); setTerms([]); setAttendanceRecords([]); setAttendanceSessions([]);
        setBehaviorReports([]); setHomework([]); setHomeworkSubmissions([]);
        setInvoices([]); setPayments([]); setNotifications([]); setAnnouncements([]);
        setConversations([]); setMessages([]); setContacts([]); setSelectedConversationId("");
        return;
      }

      const childrenRows = await fetchAllRows<any>(async (from, to) => await db.from("school_memberships")
        .select("id,user_id,school_role,status,grade_label,section_id,student_number,school_username")
        .eq("school_id", schoolId).in("id", studentIds)
        .order("id", { ascending: true }).range(from, to));
      if (!isCurrentRequest()) return;

      // Publish the authorized linked-child memberships immediately. Profile enrichment
      // must never gate whether the parent can see that a child is linked.
      setChildren(childrenRows);
      if (!selectedChildId || !studentIds.includes(selectedChildId)) setSelectedChildId(studentIds[0]);

      const userIds = childrenRows.map((child: any) => child.user_id).filter(Boolean);
      if (userIds.length) {
        try {
          const profileRows = await fetchAllRows<any>(async (from, to) => await db.from("profiles")
            .select("id,name,username,grade").in("id", userIds)
            .order("id", { ascending: true }).range(from, to));
          if (!isCurrentRequest()) return;
          setProfiles(Object.fromEntries(profileRows.map((profile: any) => [profile.id, profile])));
        } catch (profileError) {
          console.error("[Master Minds] SchoolParentPortal.tsx linked-child profile enrichment failed", profileError);
          // Keep the already-authorized child memberships visible with their school usernames.
        }
      }
      if (!isCurrentRequest()) return;

      const [
        resultRows, attendanceRows, behaviorRows, homeworkRows,
        submissionRows, invoiceRows, notificationRows, announcementRows, conversationRows,
      ] = await Promise.all([fetchAllRows<any>(async (from, to) => await db.from("school_term_results")
          .select("id,term_id,student_membership_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,published_at")
          .eq("school_id", schoolId).in("student_membership_id", studentIds).eq("status", "published")
          .order("published_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("attendance records", async (from, to) => await db.from("school_attendance_records")
          .select("id,session_id,student_membership_id,attendance_status,note,created_at")
          .eq("school_id", schoolId).in("student_membership_id", studentIds)
          .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("behavior reports", async (from, to) => await db.from("school_behavior_reports")
          .select("id,student_membership_id,report_type,severity,description,review_note,reviewed_at,created_at,status")
          .eq("school_id", schoolId).in("student_membership_id", studentIds).eq("status", "approved")
          .order("reviewed_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("homework assignments", async (from, to) => await db.from("school_homework_assignments")
          .select("id,title,section_id,subject_name,instructions,due_at,status,created_at")
          .eq("school_id", schoolId).eq("status", "approved")
          .order("due_at", { ascending: true }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("homework submissions", async (from, to) => await db.from("school_homework_submissions")
          .select("id,homework_id,student_membership_id,status,grade,feedback,submitted_at")
          .eq("school_id", schoolId).in("student_membership_id", studentIds)
          .order("submitted_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("student invoices", async (from, to) => await db.from("school_student_invoices")
          .select("id,invoice_number,student_membership_id,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at")
          .eq("school_id", schoolId).in("student_membership_id", studentIds)
          .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("parent notifications", async (from, to) => await db.from("school_parent_notifications")
          .select("id,student_membership_id,notification_type,title,message,read_at,created_at")
          .eq("school_id", schoolId).eq("parent_membership_id", activeMembership.id)
          .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("school announcements", async (from, to) => await db.from("school_announcements")
          .select("id,title,body,audience_type,grade_label,section_id,created_at,status")
          .eq("school_id", schoolId).eq("status", "published")
          .order("created_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("conversations", async (from, to) => await db.from("school_conversations")
          .select("id,conversation_type,section_id,student_membership_id,subject_name,last_message_at")
          .eq("school_id", schoolId)
          .order("last_message_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("school terms", async (from, to) => await db.from("school_terms")
          .select("id,name,term_number").eq("school_id", schoolId)
          .order("term_number", { ascending: true }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("attendance sessions", async (from, to) => await db.from("school_attendance_sessions")
          .select("id,attendance_date,section_id,status").eq("school_id", schoolId)
          .order("attendance_date", { ascending: false }).order("id", { ascending: true }).range(from, to)),
        fetchOptionalRows<any>("fee payments", async (from, to) => await db.from("school_fee_payments")
          .select("id,invoice_id,amount,payment_method,reference,receipt_number,status,reversal_reason,received_at")
          .eq("school_id", schoolId)
          .order("received_at", { ascending: false }).order("id", { ascending: true }).range(from, to)),
      ]);
      if (!isCurrentRequest()) return;

      const termRows = await fetchAllRows<any>(async (from, to) => await db.from("school_terms")
        .select("id,name,term_number").eq("school_id", schoolId)
        .order("term_number", { ascending: true }).order("id", { ascending: true }).range(from, to));
      if (!isCurrentRequest()) return;

      const sessionRows = await fetchAllRows<any>(async (from, to) => await db.from("school_attendance_sessions")
        .select("id,attendance_date,section_id,status").eq("school_id", schoolId)
        .order("attendance_date", { ascending: false }).order("id", { ascending: true }).range(from, to));
      if (!isCurrentRequest()) return;

      const paymentRows = await fetchAllRows<any>(async (from, to) => await db.from("school_fee_payments")
        .select("id,invoice_id,amount,payment_method,reference,receipt_number,status,reversal_reason,received_at")
        .eq("school_id", schoolId)
        .order("received_at", { ascending: false }).order("id", { ascending: true }).range(from, to));
      if (!isCurrentRequest()) return;

      setResults(resultRows);
      setAttendanceRecords(attendanceRows);
      setBehaviorReports(behaviorRows);
      setHomework(homeworkRows);
      setHomeworkSubmissions(submissionRows);
      setInvoices(invoiceRows);
      setNotifications(notificationRows);
      setAnnouncements(announcementRows);
      setConversations(conversationRows);
      setTerms(termRows);
      setAttendanceSessions(sessionRows);
      setPayments(paymentRows);
    } catch (error: unknown) {
      if (!isCurrentRequest()) return;
      console.error("[Master Minds] SchoolParentPortal.tsx data load failed", error);
      toast.error(error instanceof Error ? error.message : "This workspace could not load its records. Please retry.");
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [schoolId, activeMembership?.id, db]);

  useEffect(() => { void load(); }, [load]);

  const selectedChild = children.find((child) => child.id === selectedChildId);
  const childName = (child: any) => profiles[child.user_id]?.name || child.school_username || "Student";
  const selectedResults = results.filter((result) => result.student_membership_id === selectedChildId);
  const selectedAttendance = attendanceRecords.filter((record) => record.student_membership_id === selectedChildId);
  const selectedBehavior = behaviorReports.filter((report) => report.student_membership_id === selectedChildId);
  const selectedHomework = homework.filter((item) => item.section_id === selectedChild?.section_id);
  const selectedSubmissions = homeworkSubmissions.filter((submission) => submission.student_membership_id === selectedChildId);
  const selectedInvoices = invoices.filter((invoice) => invoice.student_membership_id === selectedChildId);
  const selectedConversations = conversations.filter((conversation) => conversation.conversation_type === "direct"
    ? conversation.student_membership_id === selectedChildId
    : Boolean(selectedChild?.section_id && conversation.section_id === selectedChild.section_id));
  const unreadCount = notifications.filter((notification) => !notification.read_at).length;
  const outstandingByCurrency = selectedInvoices.reduce((totals: Record<string, number>, invoice) => {
    const currency = invoice.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(invoice.balance || 0);
    return totals;
  }, {});
  const outstandingSummary = Object.entries(outstandingByCurrency).map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";

  const memberName = (membershipId: string) => {
    const child = children.find((item) => item.id === membershipId);
    if (child) return childName(child);
    const contact = contacts.find((item) => item.contact_membership_id === membershipId);
    if (contact) return contact.contact_name;
    return "School member";
  };
  const sectionLabel = (sectionId: string | null) => {
    const child = children.find((item) => item.section_id === sectionId);
    return child?.grade_label || "School section";
  };

  const selectedChildMembershipId = selectedChild?.id;

  useEffect(() => {
    const requestId = ++contactsRequestRef.current;
    if (!selectedChildMembershipId) { setContacts([]); return; }
    void (async () => {
      const { data, error } = await db.rpc("school_parent_school_contacts", { p_student_membership_id: selectedChildMembershipId });
      if (requestId !== contactsRequestRef.current) return;
      if (error) {
        setContacts([]);
        toast.error(error.message);
        return;
      }
      setContacts(data ?? []);
    })();
    return () => { contactsRequestRef.current += 1; };
  }, [selectedChildMembershipId, db]);

  const markNotificationRead = async (notification: any) => {
    const { data, error } = await db.from("school_parent_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notification.id)
      .select("id")
      .maybeSingle();
    if (error || !data) return toast.error(error?.message || "This notification is no longer available for an active linked child.");
    await load();
  };

  const createConversation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedChildId || !newTeacherId) return toast.error("Choose a teacher or School Admin for this conversation.");
    const { data, error } = await db.rpc("school_create_conversation", {
      p_school_id: schoolId,
      p_conversation_type: "direct",
      p_student_membership_id: selectedChildId,
      p_participant_membership_ids: [activeMembership?.id, newTeacherId].filter(Boolean),
      p_subject_name: null,
    });
    if (error) return toast.error(error.message);
    const { data: conversation, error: conversationError } = await db
      .from("school_conversations")
      .select("id,conversation_type,section_id,student_membership_id,subject_name,last_message_at")
      .eq("id", data)
      .maybeSingle();
    if (conversationError || !conversation) return toast.error(conversationError?.message || "The conversation was created but could not be opened.");
    setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)]);
    setNewTeacherId("");
    setSelectedConversationId(data);
    toast.success("Conversation created.");
  };

  useEffect(() => {
    if (!selectedConversationId) { setMessages([]); return; }
    const conversation = conversations.find((item) => item.id === selectedConversationId);
    if (!conversation) { setSelectedConversationId(""); setMessages([]); return; }
    const belongsToSelectedChild = conversation.conversation_type === "direct"
      ? conversation.student_membership_id === selectedChildId
      : conversation.section_id === selectedChild?.section_id;
    if (!belongsToSelectedChild) {
      setSelectedConversationId("");
      setMessages([]);
    }
  }, [selectedChildId, selectedChild?.section_id, selectedConversationId, conversations]);

  useEffect(() => {
    if (!selectedConversationId || !schoolId) { setMessages([]); return; }
    let cancelled = false;
    const fetchMessages = async () => {
      try {
        const rows = await fetchAllRows<any>(async (from, to) => await db
          .from("school_messages")
          .select("id,body,sender_membership_id,created_at")
          .eq("school_id", schoolId)
          .eq("conversation_id", selectedConversationId)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to));
        if (!cancelled) setMessages(rows);
      } catch (error) {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "Messages could not be loaded.");
      }
    };
    void fetchMessages();
    return () => { cancelled = true; };
  }, [selectedConversationId, schoolId, db]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedConversationId || !newMessage.trim()) return;
    const { error } = await db.from("school_messages").insert({
      school_id: schoolId, conversation_id: selectedConversationId,
      sender_membership_id: activeMembership?.id, body: newMessage.trim(),
    });
    if (error) return toast.error(error.message);
    setNewMessage("");
    try {
      const rows = await fetchAllRows<any>(async (from, to) => await db
        .from("school_messages")
        .select("id,body,sender_membership_id,created_at")
        .eq("school_id", schoolId)
        .eq("conversation_id", selectedConversationId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to));
      setMessages(rows);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The message was sent, but the conversation could not refresh.");
    }
  };

  const printParentReceipt = (payment: any) => {
    const invoice = invoices.find((item) => item.id === payment.invoice_id);
    if (!invoice || !invoice.published_at) return toast.error("The published invoice for this receipt is not available.");
    const popup = window.open("", "_blank", "width=800,height=900");
    if (!popup) return toast.error("Allow pop-ups to print this receipt.");
    const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[character] || character));
    const isReversed = payment.status === "reversed";
    const receiptDate = payment.received_at ? new Date(payment.received_at).toLocaleString() : "—";
    const method = String(payment.payment_method || "other").replace(/_/g, " ");
    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>School receipt ${escapeHtml(payment.receipt_number)}</title>
<style>
*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172033;margin:0;padding:36px;background:#fff}
main{max-width:720px;margin:0 auto;border:1px solid #dbe2ea;padding:36px}
h1{font-size:25px;margin:0 0 6px}p{color:#526174;line-height:1.5}.meta{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #e2e8f0;padding:16px 0}
dl{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:24px 0}dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b}dd{margin:6px 0 0;font-size:15px;font-weight:600}
.amount{margin:28px 0;padding:22px;background:#f1f5f9;border-radius:8px}.amount strong{font-size:30px}
.notice{border:2px solid #b91c1c;color:#991b1b;padding:12px;font-weight:700;margin:18px 0}
footer{border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;color:#64748b}
@media print{body{padding:0}main{border:0;max-width:none;padding:18px}.no-print{display:none}}
</style></head><body><main>
<div class="meta"><div><h1>School payment receipt</h1><p>Official payment ledger record</p></div><div><strong>${escapeHtml(payment.receipt_number)}</strong><p>${escapeHtml(receiptDate)}</p></div></div>
${isReversed ? '<div class="notice">REVERSED — THIS RECEIPT IS NOT VALID AS PROOF OF A COMPLETED PAYMENT</div>' : ""}
<div class="amount"><p>Amount received</p><strong>${escapeHtml(invoice.currency)} ${escapeHtml(Number(payment.amount).toLocaleString())}</strong><p>${isReversed ? "Reversed" : "Confirmed"}</p></div>
<dl>
<div><dt>Student</dt><dd>${escapeHtml(memberName(invoice.student_membership_id))}</dd></div>
<div><dt>Invoice number</dt><dd>${escapeHtml(invoice.invoice_number)}</dd></div>
<div><dt>Fee description</dt><dd>${escapeHtml(invoice.description || "School fees")}</dd></div>
<div><dt>Payment method</dt><dd>${escapeHtml(method)}</dd></div>
<div><dt>Reference</dt><dd>${escapeHtml(payment.reference || "—")}</dd></div>
<div><dt>Payment date</dt><dd>${escapeHtml(receiptDate)}</dd></div>
<div><dt>Invoice amount</dt><dd>${escapeHtml(invoice.currency)} ${escapeHtml(Number(invoice.amount).toLocaleString())}</dd></div>
<div><dt>Current invoice balance</dt><dd>${escapeHtml(invoice.currency)} ${escapeHtml(Number(invoice.balance).toLocaleString())}</dd></div>
</dl>
${isReversed && payment.reversal_reason ? '<p><strong>Reversal reason:</strong> ' + escapeHtml(payment.reversal_reason) + '</p>' : ""}
<footer>This receipt reflects the payment ledger status at the time it was printed.</footer>
<p class="no-print"><button onclick="window.print()">Print / Save as PDF</button></p>
</main></body></html>`;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const renderChildSelector = () => (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="w-full max-w-sm"><SchoolField label="Viewing child"><select className={schoolSelectClass} value={selectedChildId} onChange={(event) => setSelectedChildId(event.target.value)}><option value="">Choose child</option>{children.map((child) => <option key={child.id} value={child.id}>{childName(child)} · {child.grade_label || "Student"}</option>)}</select></SchoolField></div>
      <SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>
    </div>
  );

  const renderOverview = () => (
    <div className="space-y-6">
      <SchoolPageHeading title="Parent overview" description="Follow your children's school progress, attendance, behavior, homework, and fees." />
      {renderChildSelector()}
      {selectedChild && <p className="text-sm font-medium text-slate-700">{childName(selectedChild)}</p>}
      {!selectedChild ? <SchoolEmptyState title="No linked children" description="Contact your child's Division Director or School Manager to link your parent account to your children." /> : <>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Published subject results" value={selectedResults.length} detail="Official results only" icon={GraduationCap} />
          <SchoolMetric label="Attendance records" value={selectedAttendance.length} detail="Daily homeroom attendance" icon={CalendarCheck} />
          <SchoolMetric label="Behavior reports" value={selectedBehavior.length} detail="Approved reports" icon={ShieldCheck} />
          <SchoolMetric label="Outstanding fees" value={outstandingSummary} detail="Current school invoices" icon={Wallet} />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <SchoolPanel title="Latest announcements">
            {announcements.length ? <div className="divide-y divide-slate-100">{announcements.slice(0, 5).map((item) => <div key={item.id} className="py-3 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.body}</p><p className="mt-1 text-[11px] capitalize text-slate-500">{item.audience_type} · {new Date(item.created_at).toLocaleDateString()}</p></div>)}</div> : <SchoolEmptyState title="No announcements" description="School announcements will appear here." />}
          </SchoolPanel>
          <SchoolPanel title="Recent notifications" description={`${unreadCount} unread notifications`}>
            {notifications.length ? <div className="divide-y divide-slate-100">{notifications.slice(0, 5).map((item) => <div key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-medium text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-600">{item.message}</p></div>{!item.read_at && <button onClick={() => void markNotificationRead(item)} className="shrink-0 text-xs font-semibold text-blue-700 hover:underline">Mark read</button>}</div>)}</div> : <SchoolEmptyState title="No notifications" description="Attendance, behavior, and school updates will appear here." />}
          </SchoolPanel>
        </div>
        <SchoolPanel title="Individual Master Minds learning">
          <div className="rounded-md border border-slate-100 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-800">School records are connected.</p>
            <p className="mt-1 text-xs text-slate-600">Individual subscription activity is separate from school records. It will only appear here when the child's individual learning account is explicitly linked and authorized.</p>
          </div>
        </SchoolPanel>
      </>}
    </div>
  );

  const renderChildren = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="My children" description="One parent account can be linked to multiple students in this school." />
      {children.length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{children.map((child) => <button key={child.id} onClick={() => { setSelectedChildId(child.id); setPage("overview"); }} className={["rounded-lg border p-4 text-left transition", selectedChildId === child.id ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"].join(" ")}><p className="text-sm font-semibold text-slate-900">{childName(child)}</p><p className="mt-1 text-xs text-slate-500">{child.grade_label || "Grade not assigned"} · {child.school_username}</p><div className="mt-3"><SchoolStatus value={child.status} /></div></button>)}</div> : <SchoolEmptyState title="No linked children" description="Ask your child's Division Director or School Manager to link your parent account to your children." />}
    </div>
  );

  const renderResults = () => {
    const summaries = [...new Map(selectedResults.map((result) => [
      `${result.term_id}:${result.section_id}`,
      {
        term_id: result.term_id,
        section_id: result.section_id,
        grade_label: result.grade_label,
        overall_average_score: result.overall_average_score,
        overall_rank_position: result.overall_rank_position,
      },
    ])).values()];
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Academic results" description="Only official results published by the child's Division Director are shown here." />
        {renderChildSelector()}
        {selectedResults.length ? <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summaries.map((summary) => <SchoolPanel key={`${summary.term_id}:${summary.section_id}`} title={`${terms.find((term) => term.id === summary.term_id)?.name || "Term"} · ${summary.grade_label}`}>
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-slate-500">Overall average</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{summary.overall_average_score === null ? "Incomplete" : `${Number(summary.overall_average_score).toFixed(2)}%`}</p></div>
                <div><p className="text-xs text-slate-500">Overall rank</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{summary.overall_rank_position ? `#${summary.overall_rank_position}` : "—"}</p></div>
              </div>
            </SchoolPanel>)}
          </div>
          <SchoolPanel title="Published subject report card">
            <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Term</th><th className="pb-2">Subject</th><th className="pb-2">Subject average</th><th className="pb-2">Grade</th><th className="pb-2">Subject rank</th></tr></thead><tbody className="divide-y divide-slate-100">{selectedResults.map((result) => <tr key={result.id}><td className="py-3 text-slate-600">{terms.find((term) => term.id === result.term_id)?.name || "Term"}</td><td className="py-3 font-medium text-slate-800">{result.subject_name}</td><td className="py-3 tabular-nums text-slate-700">{result.average_score === null ? "—" : Number(result.average_score).toFixed(2) + "%"}</td><td className="py-3 text-slate-600">{result.letter_grade || "—"}</td><td className="py-3 tabular-nums text-slate-600">{result.rank_position ? `#${result.rank_position}` : "—"}</td></tr>)}</tbody></table></div>
          </SchoolPanel>
        </> : <SchoolEmptyState title="No published results yet" description="Official averages and ranks will appear after the Division Director publishes the term results." />}
      </div>
    );
  };

  const renderAttendance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Attendance history" description="Daily attendance updates recorded by the child's homeroom teacher." />
      {renderChildSelector()}
      {selectedAttendance.length ? <SchoolPanel title="Daily attendance">
        <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Date</th><th className="pb-2">Class</th><th className="pb-2">Attendance</th><th className="pb-2">Note</th></tr></thead><tbody className="divide-y divide-slate-100">{selectedAttendance.map((record) => { const session = attendanceSessions.find((item) => item.id === record.session_id); return <tr key={record.id}><td className="py-3 text-slate-600">{session?.attendance_date || new Date(record.created_at).toLocaleDateString()}</td><td className="py-3 text-slate-600">{sectionLabel(session?.section_id || selectedChild?.section_id)}</td><td className="py-3"><SchoolStatus value={record.attendance_status} /></td><td className="py-3 text-slate-600">{record.note || "—"}</td></tr>; })}</tbody></table></div>
      </SchoolPanel> : <SchoolEmptyState title="No attendance records" description="Attendance records will appear after the homeroom teacher submits daily attendance." />}
    </div>
  );

  const renderBehavior = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Behavior reports" description="Approved behavior reports from teachers and the homeroom teacher." />
      {renderChildSelector()}
      {selectedBehavior.length ? <SchoolPanel title="Approved behavior history">
        <div className="space-y-3">{selectedBehavior.map((report) => <div key={report.id} className="rounded-lg border border-slate-200 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold capitalize text-slate-800">{report.report_type.replace("_", " ")}</p><SchoolStatus value={report.severity} /></div><p className="mt-2 text-sm text-slate-700">{report.description}</p>{report.review_note && <p className="mt-2 text-xs text-slate-600">School note: {report.review_note}</p>}<p className="mt-2 text-[11px] text-slate-500">Reviewed {report.reviewed_at ? new Date(report.reviewed_at).toLocaleDateString() : "by school"}</p></div>)}</div>
      </SchoolPanel> : <SchoolEmptyState title="No approved behavior reports" description="Reports will appear here after homeroom review." />}
    </div>
  );

  const renderHomework = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Homework" description="See approved homework assigned to your children's classes and check submission status." />
      {renderChildSelector()}
      {selectedHomework.length ? <SchoolPanel title="Class homework">
        <div className="space-y-3">{selectedHomework.map((item) => { const submission = selectedSubmissions.find((row) => row.homework_id === item.id); return <div key={item.id} className="rounded-lg border border-slate-200 p-3"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.subject_name} · Due {item.due_at ? new Date(item.due_at).toLocaleString() : "No due date"}</p></div><SchoolStatus value={submission?.status || "not_submitted"} /></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.instructions}</p>{submission?.feedback && <p className="mt-2 rounded-md bg-slate-50 p-2 text-xs text-slate-600">Teacher feedback: {submission.feedback}</p>}{submission?.grade !== null && submission?.grade !== undefined && <p className="mt-1 text-xs font-semibold text-slate-700">Grade: {submission.grade}</p>}</div>; })}</div>
      </SchoolPanel> : <SchoolEmptyState title="No approved homework" description="Teacher homework will appear after School Admin approval." />}
    </div>
  );

  const renderFees = () => {
    const selectedPayments = payments.filter((payment) => selectedInvoices.some((invoice) => invoice.id === payment.invoice_id));
    const confirmedPayments = selectedPayments.filter((payment) => payment.status === "confirmed");
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="School fees & payments" description="Review published invoices, balances, payment history, and printable receipts for the selected child." />
        {renderChildSelector()}
        <div className="grid gap-3 sm:grid-cols-3">
          <SchoolMetric label="Invoices" value={selectedInvoices.length} detail="Published school invoices" icon={Wallet} />
          <SchoolMetric label="Outstanding" value={outstandingSummary} detail="Unpaid balances" icon={Wallet} />
          <SchoolMetric label="Confirmed payments" value={confirmedPayments.length} detail="Reversed payments are excluded" icon={Check} />
        </div>
        <SchoolPanel title="Invoices">
          {selectedInvoices.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Invoice</th><th className="pb-2">Description</th><th className="pb-2">Amount</th><th className="pb-2">Balance</th><th className="pb-2">Due date</th><th className="pb-2">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{selectedInvoices.map((invoice) => <tr key={invoice.id}>
                <td className="py-3 font-medium text-slate-800">{invoice.invoice_number}</td>
                <td className="py-3 text-slate-600">{invoice.description}</td>
                <td className="py-3 text-slate-600">{invoice.currency} {Number(invoice.amount).toLocaleString()}</td>
                <td className="py-3 font-medium text-slate-800">{invoice.currency} {Number(invoice.balance).toLocaleString()}</td>
                <td className="py-3 text-slate-600">{invoice.due_date || "—"}</td>
                <td className="py-3"><SchoolStatus value={invoice.status} /></td>
              </tr>)}</tbody>
            </table>
          </div> : <SchoolEmptyState title="No published invoices" description="Invoices will appear here after School Finance prepares them and HR publishes them." />}
        </SchoolPanel>
        <SchoolPanel title="Payment history" description="Print or save a receipt for any visible payment. Reversed receipts are clearly marked as invalid.">
          {selectedPayments.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Receipt</th><th className="pb-2">Invoice</th><th className="pb-2">Amount</th><th className="pb-2">Method</th><th className="pb-2">Date</th><th className="pb-2">Status / action</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{selectedPayments.map((payment) => <tr key={payment.id}>
                <td className="py-3 font-medium text-slate-800">{payment.receipt_number}</td>
                <td className="py-3 text-slate-600">{selectedInvoices.find((invoice) => invoice.id === payment.invoice_id)?.invoice_number || "—"}</td>
                <td className="py-3 text-slate-600">{Number(payment.amount).toLocaleString()}</td>
                <td className="py-3 capitalize text-slate-600">{String(payment.payment_method || "other").replace(/_/g, " ")}</td>
                <td className="py-3 text-slate-600">{payment.received_at ? new Date(payment.received_at).toLocaleDateString() : "—"}</td>
                <td className="py-3">
                  <div className="flex flex-col items-start gap-2">
                    <SchoolStatus value={payment.status} />
                    {payment.status === "reversed" && payment.reversal_reason && <p className="max-w-xs text-xs text-rose-700">Reversal: {payment.reversal_reason}</p>}
                    <SchoolSecondaryButton onClick={() => printParentReceipt(payment)}><Printer className="mr-2 h-4 w-4" />Print receipt</SchoolSecondaryButton>
                  </div>
                </td>
              </tr>)}</tbody>
            </table>
          </div> : <SchoolEmptyState title="No payments recorded" description="Confirmed payments and receipts will appear here after School Finance records a payment." />}
        </SchoolPanel>
      </div>
    );
  };

  const renderMessages = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Messages with school staff" description="Message teachers assigned to your selected child's class." />
      {renderChildSelector()}
      <SchoolPanel title="Start a teacher conversation">
        <form onSubmit={createConversation} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full max-w-sm"><SchoolField label="Teacher or School Admin"><select className={schoolSelectClass} value={newTeacherId} onChange={(event) => setNewTeacherId(event.target.value)}><option value="">Choose school contact</option>{contacts.map((contact) => <option key={contact.contact_membership_id} value={contact.contact_membership_id}>{contact.contact_name} · {contact.contact_role}{contact.subject_name ? ` · ${contact.subject_name}` : ""}</option>)}</select></SchoolField></div>
          <SchoolPrimaryButton type="submit"><Send className="mr-2 h-4 w-4" />Start conversation</SchoolPrimaryButton>
        </form>
      </SchoolPanel>
      <div className="grid gap-4 xl:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.3fr)]">
        <SchoolPanel title="Conversations">{selectedConversations.length ? <div className="space-y-1">{selectedConversations.map((conversation) => <button key={conversation.id} onClick={() => setSelectedConversationId(conversation.id)} className={["w-full rounded-md border px-3 py-2.5 text-left", selectedConversationId === conversation.id ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-slate-50"].join(" ")}><p className="text-sm font-medium text-slate-800">{conversation.conversation_type === "class" ? "Class conversation" : childName(children.find((child) => child.id === conversation.student_membership_id) || {})}</p><p className="mt-1 text-xs text-slate-500">{conversation.subject_name || "School conversation"}</p></button>)}</div> : <SchoolEmptyState title="No conversations" description="Start a conversation with an assigned teacher." />}</SchoolPanel>
        <SchoolPanel title="Messages">{selectedConversationId ? <><div className="max-h-[420px] space-y-3 overflow-y-auto">{messages.map((message) => <div key={message.id} className={["max-w-[85%] rounded-lg px-3 py-2 text-sm", message.sender_membership_id === activeMembership?.id ? "ml-auto bg-blue-600 text-white" : "bg-slate-100 text-slate-800"].join(" ")}><p>{message.body}</p><p className="mt-1 text-[10px] opacity-70">{new Date(message.created_at).toLocaleString()}</p></div>)}</div><form onSubmit={sendMessage} className="mt-4 flex gap-2"><input className={schoolInputClass} value={newMessage} onChange={(event) => setNewMessage(event.target.value)} placeholder="Write a message…" /><SchoolPrimaryButton type="submit"><Send className="h-4 w-4" /></SchoolPrimaryButton></form></> : <SchoolEmptyState title="Select a conversation" description="Choose a conversation to read and reply." />}</SchoolPanel>
      </div>
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="School notifications" description="Attendance updates, approved behavior reports, fee reminders, and school communications." />
      <SchoolPanel title="Notifications" description={`${unreadCount} unread`}>
        {notifications.length ? <div className="divide-y divide-slate-100">{notifications.map((item) => <div key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-sm text-slate-600">{item.message}</p><p className="mt-1 text-[11px] capitalize text-slate-500">{item.notification_type} · {new Date(item.created_at).toLocaleString()}</p></div>{!item.read_at && <button onClick={() => void markNotificationRead(item)} className="shrink-0 text-xs font-semibold text-blue-700 hover:underline">Mark read</button>}</div>)}</div> : <SchoolEmptyState title="No notifications" description="School notifications will appear here." />}
      </SchoolPanel>
    </div>
  );

  let content: React.ReactNode;
  switch (page) {
    case "children": content = renderChildren(); break;
    case "results": content = renderResults(); break;
    case "attendance": content = renderAttendance(); break;
    case "behavior": content = renderBehavior(); break;
    case "homework": content = renderHomework(); break;
    case "fees": content = renderFees(); break;
    case "messages": content = renderMessages(); break;
    case "notifications": content = renderNotifications(); break;
    default: content = renderOverview();
  }

  return (
    <SchoolPortalShell role="parent" title="Parent Portal" navItems={navItems} activeItem={page} onNavigate={setPage}>
      {loading && <div className="mb-4 text-xs text-slate-500">Refreshing your children's school records…</div>}
      {content}
    </SchoolPortalShell>
  );
}

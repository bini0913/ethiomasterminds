import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LayoutDashboard, Wallet, Receipt, CreditCard, Bell, FileBarChart,
  RefreshCw, Plus, Send, RotateCcw, ClipboardList, CalendarDays, Download, Printer,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import SchoolLeadershipShortcut from "@/components/school/SchoolLeadershipShortcut";
import SchoolStaffLeaveWorkspace from "@/components/school/SchoolStaffLeaveWorkspace";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton, SchoolField,
  schoolInputClass, schoolSelectClass,
} from "@/components/school/SchoolPortalPrimitives";

const FINANCE_LEDGER_PAGE_SIZE = 100;
const FINANCE_REPORT_PAGE_SIZE = 500;

async function fetchAllFinancePages(queryFactory: () => any) {
  const rows: any[] = [];
  for (let offset = 0; ; offset += FINANCE_REPORT_PAGE_SIZE) {
    const { data, error } = await queryFactory().range(offset, offset + FINANCE_REPORT_PAGE_SIZE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < FINANCE_REPORT_PAGE_SIZE) break;
  }
  return rows;
}

const navItems: SchoolNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "fees", label: "Fee Structures", icon: Wallet },
  { id: "invoices", label: "Invoices", icon: Receipt },
  { id: "payments", label: "Payments & Receipts", icon: CreditCard },
  { id: "followups", label: "Unpaid Follow-ups", icon: ClipboardList },
  { id: "reports", label: "Finance Reports", icon: FileBarChart },
  { id: "my_leave", label: "My Leave", icon: CalendarDays },
];

export default function SchoolFinancePortal() {
  const { activeSchool, activeMembership } = useSchoolPortal();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [fees, setFees] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [invoiceLookup, setInvoiceLookup] = useState<Record<string, any>>({});
  const [payments, setPayments] = useState<any[]>([]);
  const [invoiceOffset, setInvoiceOffset] = useState(0);
  const [paymentOffset, setPaymentOffset] = useState(0);
  const [hasMoreInvoices, setHasMoreInvoices] = useState(false);
  const [hasMorePayments, setHasMorePayments] = useState(false);
  const [loadingMoreInvoices, setLoadingMoreInvoices] = useState(false);
  const [loadingMorePayments, setLoadingMorePayments] = useState(false);
  const [followups, setFollowups] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [sections, setSections] = useState<any[]>([]);
  const [years, setYears] = useState<any[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);

  const [generateFeeId, setGenerateFeeId] = useState("");
  const [generateSectionId, setGenerateSectionId] = useState("");
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [reminderInvoiceId, setReminderInvoiceId] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [followupInvoiceId, setFollowupInvoiceId] = useState("");
  const [followupNote, setFollowupNote] = useState("");
  const [reverseReason, setReverseReason] = useState<Record<string, string>>({});
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState("all");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");
  const [reportGradeFilter, setReportGradeFilter] = useState("all");
  const [reportSectionFilter, setReportSectionFilter] = useState("all");
  const [reportInvoiceRows, setReportInvoiceRows] = useState<any[]>([]);
  const [reportPaymentRows, setReportPaymentRows] = useState<any[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportLoaded, setReportLoaded] = useState(false);
  const reportRequestIdRef = useRef(0);

  const load = useCallback(async () => {
    if (!schoolId) return;
    reportRequestIdRef.current += 1;
    setReportLoading(false);
    setReportLoaded(false);
    setReportInvoiceRows([]);
    setReportPaymentRows([]);
    setLoading(true);
    try {
    const [
      feesRes, invoicesRes, paymentsRes, followupsRes, membersRes,
      sectionsRes, yearsRes, auditRes,
    ] = await Promise.all([
      db.from("school_fee_structures").select("id,academic_year_id,grade_label,fee_name,description,amount,currency,due_date,is_mandatory,active,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }),
      db.from("school_student_invoices").select("id,fee_structure_id,student_membership_id,invoice_number,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).order("id", { ascending: true }).range(0, FINANCE_LEDGER_PAGE_SIZE - 1),
      db.from("school_fee_payments").select("id,invoice_id,amount,payment_method,reference,receipt_number,status,reversal_reason,received_at").eq("school_id", schoolId).order("received_at", { ascending: false }).order("id", { ascending: true }).range(0, FINANCE_LEDGER_PAGE_SIZE - 1),
      db.from("school_finance_followups").select("id,invoice_id,student_membership_id,submitted_by_membership_id,note,status,reviewed_at,resolution_note,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(200),
      db.from("school_memberships").select("id,user_id,school_role,status,grade_label,section_id,school_username").eq("school_id", schoolId).in("school_role", ["student", "parent", "admin", "teacher", "finance"]),
      db.from("school_sections").select("id,academic_year_id,grade_label,section_name").eq("school_id", schoolId),
      db.from("school_academic_years").select("id,name,is_current").eq("school_id", schoolId).order("starts_on", { ascending: false }),
      db.from("school_finance_audit_events").select("id,entity_type,entity_id,event_type,details,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
    ]);
    const error = [feesRes, invoicesRes, paymentsRes, followupsRes, membersRes, sectionsRes, yearsRes, auditRes].find((result) => result.error)?.error;
    if (error) {
      toast.error(error.message || "Finance records could not be loaded.");
      setLoading(false);
      return;
    }
    setFees(feesRes.data ?? []);
    const invoiceRows = invoicesRes.data ?? [];
    const paymentRows = paymentsRes.data ?? [];
    setInvoices(invoiceRows);
    const invoiceDetailsById = Object.fromEntries(invoiceRows.map((invoice: any) => [invoice.id, invoice]));
    const knownInvoiceIds = new Set(invoiceRows.map((invoice: any) => invoice.id));
    const paymentInvoiceIds = [...new Set(paymentRows.map((payment: any) => payment.invoice_id).filter((id: string) => !knownInvoiceIds.has(id)))];
    if (paymentInvoiceIds.length) {
      const { data: relatedInvoices, error: relatedInvoiceError } = await db.from("school_student_invoices")
        .select("id,fee_structure_id,student_membership_id,invoice_number,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at")
        .eq("school_id", schoolId).in("id", paymentInvoiceIds);
      if (relatedInvoiceError) throw relatedInvoiceError;
      for (const invoice of relatedInvoices ?? []) invoiceDetailsById[invoice.id] = invoice;
    }
    setInvoiceLookup(invoiceDetailsById);
    setPayments(paymentRows);
    setInvoiceOffset(invoiceRows.length);
    setPaymentOffset(paymentRows.length);
    setHasMoreInvoices(invoiceRows.length === FINANCE_LEDGER_PAGE_SIZE);
    setHasMorePayments(paymentRows.length === FINANCE_LEDGER_PAGE_SIZE);
    setFollowups(followupsRes.data ?? []);
    setMembers(membersRes.data ?? []);
    setSections(sectionsRes.data ?? []);
    setYears(yearsRes.data ?? []);
    setAuditEvents(auditRes.data ?? []);
    const userIds = [...new Set((membersRes.data ?? []).map((member: any) => member.user_id))];
    if (userIds.length) {
      const { data: profileRows, error: profileError } = await db.from("profiles").select("id,name,username").in("id", userIds);
      if (profileError) toast.error(profileError.message);
      setProfiles(Object.fromEntries((profileRows ?? []).map((profile: any) => [profile.id, profile])));
    }
    } catch (error: unknown) {
      console.error("[Master Minds] SchoolFinancePortal.tsx data load failed", error);
      toast.error(error instanceof Error ? error.message : "This workspace could not load its records. Please retry.");
    } finally {
      setLoading(false);
    }
    setLoading(false);
  }, [schoolId, db]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    reportRequestIdRef.current += 1;
    setReportLoading(false);
    setReportLoaded(false);
    setReportInvoiceRows([]);
    setReportPaymentRows([]);
  }, [schoolId]);

  const loadMoreInvoices = async () => {
    if (!schoolId || loadingMoreInvoices || !hasMoreInvoices) return;
    setLoadingMoreInvoices(true);
    try {
      const { data, error } = await db.from("school_student_invoices")
        .select("id,fee_structure_id,student_membership_id,invoice_number,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at")
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false }).order("id", { ascending: true })
        .range(invoiceOffset, invoiceOffset + FINANCE_LEDGER_PAGE_SIZE - 1);
      if (error) throw error;
      const rows = data ?? [];
      setInvoices((current) => [...current, ...rows.filter((row: any) => !current.some((item) => item.id === row.id))]);
      setInvoiceLookup((current) => ({ ...current, ...Object.fromEntries(rows.map((row: any) => [row.id, row])) }));
      setInvoiceOffset((current) => current + rows.length);
      setHasMoreInvoices(rows.length === FINANCE_LEDGER_PAGE_SIZE);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "More invoices could not be loaded.");
    } finally {
      setLoadingMoreInvoices(false);
    }
  };

  const loadMorePayments = async () => {
    if (!schoolId || loadingMorePayments || !hasMorePayments) return;
    setLoadingMorePayments(true);
    try {
      const { data, error } = await db.from("school_fee_payments")
        .select("id,invoice_id,amount,payment_method,reference,receipt_number,status,reversal_reason,received_at")
        .eq("school_id", schoolId)
        .order("received_at", { ascending: false }).order("id", { ascending: true })
        .range(paymentOffset, paymentOffset + FINANCE_LEDGER_PAGE_SIZE - 1);
      if (error) throw error;
      const rows = data ?? [];
      const knownInvoiceIds = new Set(Object.keys(invoiceLookup));
      const missingInvoiceIds = [...new Set(rows.map((row: any) => row.invoice_id).filter((id: string) => !knownInvoiceIds.has(id)))];
      if (missingInvoiceIds.length) {
        const { data: relatedInvoices, error: relatedError } = await db.from("school_student_invoices")
          .select("id,fee_structure_id,student_membership_id,invoice_number,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at")
          .eq("school_id", schoolId).in("id", missingInvoiceIds);
        if (relatedError) throw relatedError;
        setInvoiceLookup((current) => ({ ...current, ...Object.fromEntries((relatedInvoices ?? []).map((row: any) => [row.id, row])) }));
      }
      setPayments((current) => [...current, ...rows.filter((row: any) => !current.some((item) => item.id === row.id))]);
      setPaymentOffset((current) => current + rows.length);
      setHasMorePayments(rows.length === FINANCE_LEDGER_PAGE_SIZE);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "More payments could not be loaded.");
    } finally {
      setLoadingMorePayments(false);
    }
  };

  const loadFullReport = async () => {
    if (!schoolId || reportLoading) return;
    const requestId = ++reportRequestIdRef.current;
    const requestedSchoolId = schoolId;
    setReportLoading(true);
    setReportLoaded(false);
    try {
      const [allInvoices, allPayments, allMembers, allSections, allYears, allFollowups, allAuditEvents] = await Promise.all([
        fetchAllFinancePages(() => db.from("school_student_invoices")
          .select("id,fee_structure_id,student_membership_id,invoice_number,description,amount,paid_amount,balance,currency,due_date,status,published_at,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false }).order("id", { ascending: true })),
        fetchAllFinancePages(() => db.from("school_fee_payments")
          .select("id,invoice_id,amount,payment_method,reference,receipt_number,status,reversal_reason,received_at")
          .eq("school_id", schoolId).order("received_at", { ascending: false }).order("id", { ascending: true })),
        fetchAllFinancePages(() => db.from("school_memberships")
          .select("id,user_id,school_role,status,grade_label,section_id,school_username")
          .eq("school_id", schoolId).in("school_role", ["student", "parent", "admin", "teacher", "finance"])),
        fetchAllFinancePages(() => db.from("school_sections")
          .select("id,academic_year_id,grade_label,section_name").eq("school_id", schoolId)),
        fetchAllFinancePages(() => db.from("school_academic_years")
          .select("id,name,is_current").eq("school_id", schoolId).order("starts_on", { ascending: false })),
        fetchAllFinancePages(() => db.from("school_finance_followups")
          .select("id,invoice_id,student_membership_id,submitted_by_membership_id,note,status,reviewed_at,resolution_note,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false })),
        fetchAllFinancePages(() => db.from("school_finance_audit_events")
          .select("id,entity_type,entity_id,event_type,details,created_at")
          .eq("school_id", schoolId).order("created_at", { ascending: false })),
      ]);

      if (requestId !== reportRequestIdRef.current || requestedSchoolId !== schoolId) return;

      const userIds = [...new Set(allMembers.map((member: any) => member.user_id).filter(Boolean))] as string[];
      const profileBatches = await Promise.all(
        Array.from({ length: Math.ceil(userIds.length / 200) }, (_, index) =>
          db.from("profiles").select("id,name,username").in("id", userIds.slice(index * 200, (index + 1) * 200))
        )
      );
      const profileRows: any[] = [];
      for (const batch of profileBatches) {
        if (batch.error) {
          console.warn("[Master Minds] Some school finance report profile names could not be loaded", batch.error);
          continue;
        }
        profileRows.push(...(batch.data ?? []));
      }

      if (requestId !== reportRequestIdRef.current || requestedSchoolId !== schoolId) return;

      setReportInvoiceRows(allInvoices);
      setReportPaymentRows(allPayments);
      setInvoiceLookup(Object.fromEntries(allInvoices.map((invoice: any) => [invoice.id, invoice])));
      setMembers(allMembers);
      setProfiles(Object.fromEntries(profileRows.map((profile: any) => [profile.id, profile])));
      setSections(allSections);
      setYears(allYears);
      setFollowups(allFollowups);
      setAuditEvents(allAuditEvents);
      setReportLoaded(true);
      toast.success(`Full report loaded across ${allInvoices.length.toLocaleString()} invoices and ${allPayments.length.toLocaleString()} payments and ${allAuditEvents.length.toLocaleString()} audit events.`);
    } catch (error: unknown) {
      if (requestId === reportRequestIdRef.current) {
        toast.error(error instanceof Error ? error.message : "The full school finance report could not be loaded.");
      }
    } finally {
      if (requestId === reportRequestIdRef.current) setReportLoading(false);
    }
  };

  const membersById = new Map(members.map((member) => [member.id, member]));
  const sectionsById = new Map(sections.map((section) => [section.id, section]));
  const reportPaymentsById = new Map(reportPaymentRows.map((payment) => [payment.id, payment]));
  const memberName = (membershipId: string) => {
    const member = membersById.get(membershipId);
    return member ? profiles[member.user_id]?.name || member.school_username || "School member" : "School member";
  };
  const invoiceFor = (invoiceId: string) => invoiceLookup[invoiceId] || invoices.find((invoice) => invoice.id === invoiceId);
  const outstandingInvoices = invoices.filter((invoice) => Number(invoice.balance) > 0);
  const remindableInvoices = outstandingInvoices.filter((invoice) => Boolean(invoice.published_at));
  const outstandingByCurrency = outstandingInvoices.reduce((totals: Record<string, number>, invoice) => {
    const currency = invoice.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(invoice.balance || 0);
    return totals;
  }, {});
  const outstandingSummary = Object.entries(outstandingByCurrency).map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";
  const filteredInvoices = invoices.filter((invoice) => {
    const query = invoiceSearch.trim().toLowerCase();
    const matchesSearch = !query || [
      invoice.invoice_number, invoice.description, memberName(invoice.student_membership_id),
      invoice.currency, invoice.status,
    ].some((value) => String(value ?? "").toLowerCase().includes(query));
    return matchesSearch && (invoiceStatusFilter === "all" || invoice.status === invoiceStatusFilter);
  });
  const filteredPayments = payments.filter((payment) => {
    const query = paymentSearch.trim().toLowerCase();
    const invoice = invoiceFor(payment.invoice_id);
    const matchesSearch = !query || [
      payment.receipt_number, payment.reference, payment.payment_method,
      invoice?.invoice_number, invoice?.description,
      memberName(invoice?.student_membership_id || ""),
    ].some((value) => String(value ?? "").toLowerCase().includes(query));
    return matchesSearch && (paymentStatusFilter === "all" || payment.status === paymentStatusFilter);
  });
  const matchesReportScope = (dateValue: string, membershipId?: string | null) => {
    const date = String(dateValue || "").slice(0, 10);
    if (reportStartDate && date < reportStartDate) return false;
    if (reportEndDate && date > reportEndDate) return false;
    const membership = membershipId ? membersById.get(membershipId) : undefined;
    if (reportGradeFilter !== "all" && membership?.grade_label !== reportGradeFilter) return false;
    if (reportSectionFilter !== "all" && membership?.section_id !== reportSectionFilter) return false;
    return true;
  };
  const reportInvoices = reportInvoiceRows.filter((invoice) => matchesReportScope(invoice.created_at, invoice.student_membership_id));
  const reportPayments = reportPaymentRows.filter((payment) => {
    const invoice = invoiceFor(payment.invoice_id);
    return invoice && matchesReportScope(payment.received_at, invoice.student_membership_id);
  });
  const reportAuditEvents = auditEvents.filter((event) => {
    const date = String(event.created_at || "").slice(0, 10);
    return (!reportStartDate || date >= reportStartDate) && (!reportEndDate || date <= reportEndDate);
  });
  const reportOutstanding = reportInvoices.filter((invoice) => Number(invoice.balance) > 0);
  const reportConfirmedPayments = reportPayments.filter((payment) => payment.status === "confirmed");
  const reportConfirmedByCurrency = reportConfirmedPayments.reduce((totals: Record<string, number>, payment) => {
    const currency = invoiceFor(payment.invoice_id)?.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(payment.amount || 0);
    return totals;
  }, {});
  const reportOutstandingByCurrency = reportOutstanding.reduce((totals: Record<string, number>, invoice) => {
    const currency = invoice.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(invoice.balance || 0);
    return totals;
  }, {});
  const reportConfirmedSummary = Object.entries(reportConfirmedByCurrency)
    .map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";
  const reportOutstandingSummary = Object.entries(reportOutstandingByCurrency)
    .map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";
  const exportFinanceReport = () => {
    if (!reportLoaded) return toast.error("Generate the full report before exporting.");
    const rows = [
      ["Record type", "Date", "Invoice", "Receipt", "Student", "Grade", "Section", "Currency", "Amount", "Paid", "Balance", "Status", "Payment method", "Reference"],
      ...reportInvoices.map((invoice) => {
        const member = membersById.get(invoice.student_membership_id);
        const section = member?.section_id ? sectionsById.get(member.section_id) : undefined;
        return ["Invoice", invoice.created_at, invoice.invoice_number, "", memberName(invoice.student_membership_id), member?.grade_label || "", section?.section_name || "", invoice.currency, invoice.amount, invoice.paid_amount, invoice.balance, invoice.status, "", ""];
      }),
      ...reportPayments.map((payment) => {
        const invoice = invoiceFor(payment.invoice_id);
        const member = invoice?.student_membership_id ? membersById.get(invoice.student_membership_id) : undefined;
        const section = member?.section_id ? sectionsById.get(member.section_id) : undefined;
        return ["Payment", payment.received_at, invoice?.invoice_number || "", payment.receipt_number, memberName(invoice?.student_membership_id || ""), member?.grade_label || "", section?.section_name || "", invoice?.currency || "", payment.amount, "", "", payment.status, payment.payment_method, payment.reference || ""];
      }),
      ...reportAuditEvents.map((event) => {
        const relatedPayment = event.entity_type === "payment" ? reportPaymentsById.get(event.entity_id) : undefined;
        const relatedInvoice = event.entity_type === "invoice"
          ? invoiceLookup[event.entity_id]
          : relatedPayment ? invoiceFor(relatedPayment.invoice_id) : undefined;
        const member = relatedInvoice?.student_membership_id ? membersById.get(relatedInvoice.student_membership_id) : undefined;
        const section = member?.section_id ? sectionsById.get(member.section_id) : undefined;
        return ["Audit event", event.created_at, relatedInvoice?.invoice_number || "", relatedPayment?.receipt_number || "", memberName(relatedInvoice?.student_membership_id || ""), member?.grade_label || "", section?.section_name || "", relatedInvoice?.currency || "", relatedPayment?.amount ?? "", relatedInvoice?.paid_amount ?? "", relatedInvoice?.balance ?? "", event.event_type, relatedPayment?.payment_method || "", JSON.stringify(event.details || {})];
      }),
    ];
    const csv = rows.map((row) => row.map((value) => {
      const text = String(value ?? "");
      const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    }).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `school-finance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const confirmedPayments = payments.filter((payment) => payment.status === "confirmed");
  const confirmedTotal = confirmedPayments.reduce((totals: Record<string, number>, payment) => {
    const currency = invoiceFor(payment.invoice_id)?.currency || "ETB";
    totals[currency] = (totals[currency] || 0) + Number(payment.amount || 0);
    return totals;
  }, {});
  const confirmedSummary = Object.entries(confirmedTotal).map(([currency, amount]) => `${currency} ${amount.toLocaleString()}`).join(" · ") || "0";

  const generateInvoices = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!generateFeeId) return toast.error("Choose a fee structure.");
    const { data, error } = await db.rpc("school_generate_student_invoices", {
      p_fee_structure_id: generateFeeId,
      p_section_id: generateSectionId || null,
    });
    if (error) return toast.error(error.message);
    toast.success(`${data ?? 0} invoice(s) generated. Existing invoices were not duplicated.`);
    await load();
  };

  const recordPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!paymentInvoiceId || Number(paymentAmount) <= 0) return toast.error("Choose an invoice and enter a valid payment amount.");
    const invoice = invoiceFor(paymentInvoiceId);
    if (!invoice || Number(paymentAmount) > Number(invoice.balance)) return toast.error("Payment cannot exceed the outstanding invoice balance.");
    const { error } = await db.rpc("school_record_fee_payment", {
      p_invoice_id: paymentInvoiceId,
      p_amount: Number(paymentAmount),
      p_payment_method: paymentMethod,
      p_reference: paymentReference || null,
    });
    if (error) return toast.error(error.message);
    setPaymentAmount(""); setPaymentReference("");
    toast.success("Payment recorded. A receipt number was generated and the parent was notified.");
    await load();
  };

  const sendReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reminderInvoiceId) return toast.error("Choose a published outstanding invoice.");
    const selectedInvoice = invoices.find((invoice) => invoice.id === reminderInvoiceId);
    if (!selectedInvoice?.published_at) return toast.error("The HR Director must publish this invoice before a parent reminder can be sent.");
    const { data, error } = await db.rpc("school_send_fee_reminder", {
      p_invoice_id: reminderInvoiceId,
      p_message: reminderMessage || null,
    });
    if (error) return toast.error(error.message);
    setReminderMessage("");
    toast.success(`Payment reminder sent to ${data ?? 0} linked parent account(s).`);
    await load();
  };

  const reportUnpaid = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!followupInvoiceId || !followupNote.trim()) return toast.error("Choose an invoice and explain why Manager follow-up is needed.");
    const { error } = await db.rpc("school_report_unpaid_invoice_to_admin", {
      p_invoice_id: followupInvoiceId, p_note: followupNote.trim(),
    });
    if (error) return toast.error(error.message);
    setFollowupNote("");
    toast.success("Unpaid invoice reported to the School Manager.");
    await load();
  };

  const printReceipt = (payment: any) => {
    const invoice = invoiceFor(payment.invoice_id);
    if (!invoice) return toast.error("The invoice linked to this receipt is not loaded.");
    const popup = window.open("", "_blank", "width=800,height=900");
    if (!popup) return toast.error("Allow pop-ups to print this receipt.");
    const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[character] || character));
    const isReversed = payment.status === "reversed";
    const receiptDate = payment.received_at ? new Date(payment.received_at).toLocaleString() : "—";
    const paymentMethodLabel = String(payment.payment_method || "other").replace(/_/g, " ");
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Receipt ${escapeHtml(payment.receipt_number)}</title>
<style>
  *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172033;margin:0;padding:36px;background:#fff}
  main{max-width:720px;margin:0 auto;border:1px solid #dbe2ea;padding:36px}
  h1{font-size:25px;margin:0 0 6px}p{color:#526174;line-height:1.5}.meta{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #e2e8f0;padding:16px 0}
  dl{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:24px 0}dt{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#64748b}dd{margin:6px 0 0;font-size:15px;font-weight:600}
  .amount{margin:28px 0;padding:22px;background:#f1f5f9;border-radius:8px}.amount strong{font-size:30px}
  .status{font-weight:700;color:${isReversed ? "#b91c1c" : "#166534"}}.notice{border:2px solid #b91c1c;color:#991b1b;padding:12px;font-weight:700;margin:18px 0}
  footer{border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;color:#64748b}
  @media print{body{padding:0}main{border:0;max-width:none;padding:18px}.no-print{display:none}}
</style>
</head>
<body><main>
  <div class="meta"><div><h1>School payment receipt</h1><p>Official payment ledger record</p></div><div><strong>${escapeHtml(payment.receipt_number)}</strong><p>${escapeHtml(receiptDate)}</p></div></div>
  ${isReversed ? '<div class="notice">REVERSED — THIS RECEIPT IS NOT VALID AS PROOF OF A COMPLETED PAYMENT</div>' : ""}
  <div class="amount"><p>Amount received</p><strong>${escapeHtml(invoice.currency)} ${escapeHtml(Number(payment.amount).toLocaleString())}</strong><p class="status">${isReversed ? "Reversed" : "Confirmed"}</p></div>
  <dl>
    <div><dt>Student</dt><dd>${escapeHtml(memberName(invoice.student_membership_id))}</dd></div>
    <div><dt>Invoice number</dt><dd>${escapeHtml(invoice.invoice_number)}</dd></div>
    <div><dt>Fee description</dt><dd>${escapeHtml(invoice.description || "School fees")}</dd></div>
    <div><dt>Payment method</dt><dd>${escapeHtml(paymentMethodLabel)}</dd></div>
    <div><dt>Reference</dt><dd>${escapeHtml(payment.reference || "—")}</dd></div>
    <div><dt>Payment date</dt><dd>${escapeHtml(receiptDate)}</dd></div>
    <div><dt>Invoice amount</dt><dd>${escapeHtml(invoice.currency)} ${escapeHtml(Number(invoice.amount).toLocaleString())}</dd></div>
    <div><dt>Invoice balance (current)</dt><dd>${escapeHtml(invoice.currency)} ${escapeHtml(Number(invoice.balance).toLocaleString())}</dd></div>
  </dl>
  ${isReversed && payment.reversal_reason ? '<p><strong>Reversal reason:</strong> ' + escapeHtml(payment.reversal_reason) + '</p>' : ""}
  <footer>This receipt reflects the payment ledger status at the time it was printed. Keep it for your records.</footer>
  <p class="no-print"><button onclick="window.print()">Print / Save as PDF</button></p>
</main></body></html>`;
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const reversePayment = async (payment: any) => {
    const reason = reverseReason[payment.id]?.trim();
    if (!reason) return toast.error("Enter a reason before reversing a payment.");
    if (!window.confirm(`Reverse receipt ${payment.receipt_number}? This will update the invoice ledger and preserve an audit record.`)) return;
    const { error } = await db.rpc("school_reverse_fee_payment", { p_payment_id: payment.id, p_reason: reason });
    if (error) return toast.error(error.message);
    toast.success("Payment reversed and invoice balance recalculated.");
    await load();
  };

  const renderOverview = () => (
    <div className="space-y-6">
      <SchoolPageHeading title="School finance overview" description="Daily payment processing, invoice tracking, receipts, and unpaid follow-ups." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Outstanding balance" value={outstandingSummary} detail={`${outstandingInvoices.length} unpaid or partial in loaded pages${hasMoreInvoices ? " · more pages available" : ""}`} icon={Wallet} />
        <SchoolMetric label="Confirmed payments" value={confirmedSummary} detail={`${confirmedPayments.length} confirmed in loaded pages${hasMorePayments ? " · more pages available" : ""}`} icon={CreditCard} />
        <SchoolMetric label="Invoices loaded" value={invoices.length} detail={`${hasMoreInvoices ? "Recent records · more pages available" : "All invoice records loaded"}`} icon={Receipt} />
        <SchoolMetric label="Unpaid follow-ups" value={followups.filter((item) => item.status !== "resolved").length} detail="Reported to School Manager" icon={ClipboardList} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SchoolPanel title="Recent payments">
          {payments.length ? <div className="divide-y divide-slate-100">{payments.slice(0, 6).map((payment) => <div key={payment.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-semibold text-slate-800">{payment.receipt_number}</p><p className="mt-1 text-xs text-slate-500">{invoiceFor(payment.invoice_id)?.invoice_number || "Invoice"} · {new Date(payment.received_at).toLocaleDateString()}</p></div><div className="text-right"><p className="text-sm font-semibold text-slate-800">{invoiceFor(payment.invoice_id)?.currency || ""} {Number(payment.amount).toLocaleString()}</p><SchoolStatus value={payment.status} /></div></div>)}</div> : <SchoolEmptyState title="No payments recorded" description="Confirmed school payments will appear here." />}
        </SchoolPanel>
        <SchoolPanel title="Outstanding invoices">
          {outstandingInvoices.length ? <div className="divide-y divide-slate-100">{outstandingInvoices.slice(0, 6).map((invoice) => <div key={invoice.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-semibold text-slate-800">{invoice.invoice_number}</p><p className="mt-1 text-xs text-slate-500">{memberName(invoice.student_membership_id)} · {invoice.description}</p></div><div className="text-right"><p className="text-sm font-semibold text-slate-800">{invoice.currency} {Number(invoice.balance).toLocaleString()}</p><SchoolStatus value={invoice.status} /></div></div>)}</div> : <SchoolEmptyState title="No outstanding balances" description="All generated invoices are paid." />}
        </SchoolPanel>
      </div>
    </div>
  );

  const renderFees = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Fee structures" description="School Managers configure fee rules. Finance generates invoices from active fee structures." />
      <SchoolPanel title="Generate student invoices">
        <form onSubmit={generateInvoices} className="grid gap-3 md:grid-cols-3">
          <SchoolField label="Fee structure"><select className={schoolSelectClass} value={generateFeeId} onChange={(event) => setGenerateFeeId(event.target.value)}><option value="">Choose fee structure</option>{fees.filter((fee) => fee.active).map((fee) => <option key={fee.id} value={fee.id}>{fee.fee_name} · {fee.grade_label} · {fee.currency} {Number(fee.amount).toLocaleString()}</option>)}</select></SchoolField>
          <SchoolField label="Optional section"><select className={schoolSelectClass} value={generateSectionId} onChange={(event) => setGenerateSectionId(event.target.value)}><option value="">All sections in grade</option>{sections.filter((section) => { const fee = fees.find((item) => item.id === generateFeeId); return !fee || (section.grade_label === fee.grade_label && section.academic_year_id === fee.academic_year_id); }).map((section) => <option key={section.id} value={section.id}>{section.grade_label} {section.section_name}</option>)}</select></SchoolField>
          <div className="flex items-end"><SchoolPrimaryButton type="submit"><Plus className="mr-2 h-4 w-4" />Generate invoices</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Configured fee structures">
        {fees.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Fee</th><th className="pb-2">Grade</th><th className="pb-2">Academic year</th><th className="pb-2">Amount</th><th className="pb-2">Due</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{fees.map((fee) => <tr key={fee.id}><td className="py-3 font-medium text-slate-800">{fee.fee_name}</td><td className="py-3 text-slate-600">{fee.grade_label}</td><td className="py-3 text-slate-600">{years.find((year) => year.id === fee.academic_year_id)?.name || "—"}</td><td className="py-3 text-slate-600">{fee.currency} {Number(fee.amount).toLocaleString()}</td><td className="py-3 text-slate-600">{fee.due_date || "—"}</td><td className="py-3"><SchoolStatus value={fee.active ? "active" : "inactive"} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No fee structures configured" description="Ask the School Manager to configure fee structures." />}
      </SchoolPanel>
    </div>
  );

  const renderInvoices = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Invoices & parent reminders" description="Track every invoice; reminders are available only after HR publication." />
      <SchoolPanel title="Send payment reminder">
        <form onSubmit={sendReminder} className="grid gap-3 md:grid-cols-3">
          <SchoolField label="Published outstanding invoice"><select className={schoolSelectClass} value={reminderInvoiceId} onChange={(event) => setReminderInvoiceId(event.target.value)}><option value="">Choose published invoice</option>{remindableInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoice_number} · {memberName(invoice.student_membership_id)} · {invoice.currency} {Number(invoice.balance).toLocaleString()}</option>)}</select></SchoolField>
          <SchoolField label="Optional message"><input className={schoolInputClass} value={reminderMessage} onChange={(event) => setReminderMessage(event.target.value)} placeholder="Payment reminder…" /></SchoolField>
          <p className="text-xs text-slate-500 md:col-span-3">Only published invoices with an active linked parent account can receive reminders.</p>
          <div className="flex items-end"><SchoolPrimaryButton type="submit"><Send className="mr-2 h-4 w-4" />Send reminder</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Invoice register">
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <SchoolField label="Search invoices"><input className={schoolInputClass} value={invoiceSearch} onChange={(event) => setInvoiceSearch(event.target.value)} placeholder="Invoice number, student, or description" /></SchoolField>
          <SchoolField label="Payment status"><select className={schoolSelectClass} value={invoiceStatusFilter} onChange={(event) => setInvoiceStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="unpaid">Unpaid</option><option value="partial">Partially paid</option><option value="paid">Paid</option></select></SchoolField>
        </div>
        <p className="mb-3 text-xs text-slate-500">Showing {filteredInvoices.length} matching invoices across {invoices.length} loaded records{hasMoreInvoices ? " · more records available" : " · all records loaded"}.</p>
        {filteredInvoices.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Invoice</th><th className="pb-2">Student</th><th className="pb-2">Description</th><th className="pb-2">Amount</th><th className="pb-2">Paid</th><th className="pb-2">Balance</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredInvoices.map((invoice) => <tr key={invoice.id}><td className="py-3 font-medium text-slate-800"><span className="block">{invoice.invoice_number}</span><span className="mt-1 block text-xs font-normal text-slate-500">{invoice.published_at ? "Published to parents" : "Awaiting HR publication"}</span></td><td className="py-3 text-slate-600">{memberName(invoice.student_membership_id)}</td><td className="py-3 text-slate-600">{invoice.description}</td><td className="py-3 text-slate-600">{invoice.currency} {Number(invoice.amount).toLocaleString()}</td><td className="py-3 text-slate-600">{invoice.currency} {Number(invoice.paid_amount).toLocaleString()}</td><td className="py-3 font-medium text-slate-800">{invoice.currency} {Number(invoice.balance).toLocaleString()}</td><td className="py-3"><SchoolStatus value={invoice.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title={invoices.length ? "No matching invoices" : "No invoices generated"} description={invoices.length ? "Try a different search term or payment status." : "Generate invoices from active fee structures."} />}
        {hasMoreInvoices && <div className="mt-4 flex justify-center"><button type="button" onClick={() => void loadMoreInvoices()} disabled={loadingMoreInvoices} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">{loadingMoreInvoices ? "Loading invoices…" : "Load more invoices"}</button></div>}
      </SchoolPanel>
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Payments & receipts" description="Record verified payments, issue receipts, and preserve the payment audit trail." />
      <SchoolPanel title="Record payment">
        <form onSubmit={recordPayment} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SchoolField label="Invoice"><select className={schoolSelectClass} value={paymentInvoiceId} onChange={(event) => setPaymentInvoiceId(event.target.value)}><option value="">Choose invoice</option>{outstandingInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoice_number} · {invoice.currency} {Number(invoice.balance).toLocaleString()}</option>)}</select></SchoolField>
          <SchoolField label="Payment amount"><input type="number" min="0.01" step="0.01" className={schoolInputClass} value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></SchoolField>
          <SchoolField label="Payment method"><select className={schoolSelectClass} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="mobile_money">Mobile money</option><option value="other">Other</option></select></SchoolField>
          <SchoolField label="Reference (optional)"><input className={schoolInputClass} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} /></SchoolField>
          <div className="md:col-span-2 xl:col-span-4"><SchoolPrimaryButton type="submit">Record payment & issue receipt</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Payment ledger">
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
          <SchoolField label="Search payments"><input className={schoolInputClass} value={paymentSearch} onChange={(event) => setPaymentSearch(event.target.value)} placeholder="Receipt, invoice, student, or reference" /></SchoolField>
          <SchoolField label="Receipt status"><select className={schoolSelectClass} value={paymentStatusFilter} onChange={(event) => setPaymentStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="confirmed">Confirmed</option><option value="reversed">Reversed</option></select></SchoolField>
        </div>
        <p className="mb-3 text-xs text-slate-500">Showing {filteredPayments.length} matching receipts across {payments.length} loaded records{hasMorePayments ? " · more records available" : " · all records loaded"}.</p>
        {filteredPayments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Receipt</th><th className="pb-2">Invoice</th><th className="pb-2">Student</th><th className="pb-2">Amount</th><th className="pb-2">Method</th><th className="pb-2">Date</th><th className="pb-2">Status / reversal</th></tr></thead><tbody className="divide-y divide-slate-100">{filteredPayments.map((payment) => <tr key={payment.id}><td className="py-3 font-medium text-slate-800">{payment.receipt_number}</td><td className="py-3 text-slate-600">{invoiceFor(payment.invoice_id)?.invoice_number}</td><td className="py-3 text-slate-600">{memberName(invoiceFor(payment.invoice_id)?.student_membership_id)}</td><td className="py-3 text-slate-600">{invoiceFor(payment.invoice_id)?.currency} {Number(payment.amount).toLocaleString()}</td><td className="py-3 capitalize text-slate-600">{payment.payment_method.replace("_", " ")}</td><td className="py-3 text-slate-600">{new Date(payment.received_at).toLocaleDateString()}</td><td className="py-3"><SchoolStatus value={payment.status} /><button type="button" onClick={() => printReceipt(payment)} className="mt-2 inline-flex items-center text-xs font-semibold text-blue-700 hover:underline"><Printer className="mr-1 h-3 w-3" />Print receipt</button>{payment.status === "confirmed" && <div className="mt-2 min-w-[180px] space-y-1"><input className={schoolInputClass} placeholder="Reversal reason" value={reverseReason[payment.id] || ""} onChange={(event) => setReverseReason((current) => ({ ...current, [payment.id]: event.target.value }))} /><button type="button" onClick={() => void reversePayment(payment)} className="inline-flex items-center text-xs font-semibold text-red-700 hover:underline"><RotateCcw className="mr-1 h-3 w-3" />Reverse payment</button></div>}{payment.reversal_reason && <p className="mt-1 text-xs text-slate-500">{payment.reversal_reason}</p>}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title={payments.length ? "No matching receipts" : "No payment records"} description={payments.length ? "Try a different search term or receipt status." : "Payments recorded by Finance will appear here."} />}
        {hasMorePayments && <div className="mt-4 flex justify-center"><button type="button" onClick={() => void loadMorePayments()} disabled={loadingMorePayments} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">{loadingMorePayments ? "Loading receipts…" : "Load more receipts"}</button></div>}
      </SchoolPanel>
    </div>
  );

  const renderFollowups = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Unpaid invoice follow-ups" description="Report unpaid invoices to School Manager so they can address student or family follow-up." />
      <SchoolPanel title="Report an unpaid invoice">
        <form onSubmit={reportUnpaid} className="grid gap-3 md:grid-cols-2">
          <SchoolField label="Invoice"><select className={schoolSelectClass} value={followupInvoiceId} onChange={(event) => setFollowupInvoiceId(event.target.value)}><option value="">Choose invoice</option>{outstandingInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>{invoice.invoice_number} · {memberName(invoice.student_membership_id)}</option>)}</select></SchoolField>
          <SchoolField label="Reason for Manager follow-up"><input className={schoolInputClass} value={followupNote} onChange={(event) => setFollowupNote(event.target.value)} placeholder="Explain the follow-up needed" /></SchoolField>
          <div className="md:col-span-2"><SchoolPrimaryButton type="submit">Report to School Manager</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Follow-up history">
        {followups.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Invoice</th><th className="pb-2">Student</th><th className="pb-2">Reported by</th><th className="pb-2">Note</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{followups.map((item) => <tr key={item.id}><td className="py-3 font-medium text-slate-800">{invoiceFor(item.invoice_id)?.invoice_number}</td><td className="py-3 text-slate-600">{memberName(item.student_membership_id)}</td><td className="py-3 text-slate-600">{memberName(item.submitted_by_membership_id)}</td><td className="py-3 text-slate-600">{item.note}</td><td className="py-3"><SchoolStatus value={item.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No follow-ups reported" description="Reports sent to the School Manager will appear here." />}
      </SchoolPanel>
    </div>
  );

  const renderReports = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Finance reports" description="Generate a complete school-wide report across every invoice and payment page, then filter and export the full result." action={<div className="flex flex-wrap gap-2"><button type="button" onClick={() => void loadFullReport()} disabled={reportLoading} className="inline-flex items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw className="mr-2 h-4 w-4" />{reportLoading ? "Generating report…" : reportLoaded ? "Refresh full report" : "Generate full report"}</button><button type="button" onClick={exportFinanceReport} disabled={!reportLoaded || reportLoading} className="inline-flex items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"><Download className="mr-2 h-4 w-4" />Export CSV</button></div>} />
      <SchoolPanel title="Report filters">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolField label="From date"><input aria-label="Report from date" type="date" className={schoolInputClass} value={reportStartDate} max={reportEndDate || undefined} onChange={(event) => setReportStartDate(event.target.value)} /></SchoolField>
          <SchoolField label="To date"><input aria-label="Report to date" type="date" className={schoolInputClass} value={reportEndDate} min={reportStartDate || undefined} onChange={(event) => setReportEndDate(event.target.value)} /></SchoolField>
          <SchoolField label="Grade"><select aria-label="Report grade" className={schoolSelectClass} value={reportGradeFilter} onChange={(event) => setReportGradeFilter(event.target.value)}><option value="all">All grades</option>{[...new Set(members.filter((member) => member.school_role === "student").map((member) => member.grade_label).filter(Boolean))].sort().map((grade) => <option key={grade} value={grade}>{grade}</option>)}</select></SchoolField>
          <SchoolField label="Section"><select aria-label="Report section" className={schoolSelectClass} value={reportSectionFilter} onChange={(event) => setReportSectionFilter(event.target.value)}><option value="all">All sections</option>{sections.filter((section) => reportGradeFilter === "all" || section.grade_label === reportGradeFilter).map((section) => <option key={section.id} value={section.id}>{section.grade_label} {section.section_name}</option>)}</select></SchoolField>
        </div>
        <p className="mt-3 text-xs text-slate-500">{reportLoaded ? `Full report loaded across ${reportInvoiceRows.length.toLocaleString()} invoices and ${reportPaymentRows.length.toLocaleString()} payments and ${auditEvents.length.toLocaleString()} audit events. Filters apply to the complete school data set, not just the visible ledger pages.` : "Generate the full report to load every school invoice, payment, follow-up and audit event. The report is separate from the recent-page ledger view."}</p>
      </SchoolPanel>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Invoices in report" value={reportLoaded ? reportInvoices.length : "—"} detail={reportLoaded ? "All matching invoices" : "Generate report first"} icon={Receipt} />
        <SchoolMetric label="Outstanding invoices" value={reportLoaded ? reportOutstanding.length : "—"} detail={reportLoaded ? reportOutstandingSummary : "Full report not loaded"} icon={Wallet} />
        <SchoolMetric label="Confirmed receipts" value={reportLoaded ? reportConfirmedPayments.length : "—"} detail={reportLoaded ? reportConfirmedSummary : "Full report not loaded"} icon={CreditCard} />
        <SchoolMetric label="Reversed payments" value={reportLoaded ? reportPayments.filter((payment) => payment.status === "reversed").length : "—"} detail={reportLoaded ? "Preserved with reasons" : "Full report not loaded"} icon={RotateCcw} />
      </div>
      <SchoolPanel title="Recent finance audit events">
        {!reportLoaded ? <SchoolEmptyState title="Generate the full report" description="Load every school finance audit event to review the complete filtered history." /> : auditEvents.length ? <div className="divide-y divide-slate-100">{auditEvents.filter((event) => {
          const date = String(event.created_at || "").slice(0, 10);
          return (!reportStartDate || date >= reportStartDate) && (!reportEndDate || date <= reportEndDate);
        }).slice(0, 30).map((event) => <div key={event.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-sm font-medium text-slate-800">{event.event_type.replace(/_/g, " ")}</p><p className="mt-1 text-xs text-slate-500">{event.entity_type} · {new Date(event.created_at).toLocaleString()}</p><p className="mt-1 text-xs text-slate-500">{typeof event.details === "string" ? event.details : JSON.stringify(event.details || {})}</p></div><SchoolStatus value={event.entity_type} /></div>)}</div> : <SchoolEmptyState title="No audit events" description="Invoice and payment activity will be recorded here." />}
      </SchoolPanel>
    </div>
  );

  let content: React.ReactNode;
  switch (page) {
    case "fees": content = renderFees(); break;
    case "invoices": content = renderInvoices(); break;
    case "payments": content = renderPayments(); break;
    case "followups": content = renderFollowups(); break;
    case "reports": content = renderReports(); break;
    case "my_leave": content = activeMembership?.id && schoolId ? <><SchoolPageHeading title="My Leave" description="Submit leave requests and follow their review status." /><SchoolStaffLeaveWorkspace schoolId={schoolId} membershipId={activeMembership.id} /></> : renderOverview(); break;
    default: content = renderOverview();
  }

  return (
    <SchoolPortalShell role="finance" title="School Finance" navItems={navItems} activeItem={page} onNavigate={setPage} headerActions={<SchoolLeadershipShortcut />}>
      {loading && <div className="mb-4 text-xs text-slate-500">Refreshing school finance records…</div>}
      {content}
    </SchoolPortalShell>
  );
}

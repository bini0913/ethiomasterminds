import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LayoutDashboard, GraduationCap, ClipboardList, CalendarCheck, ShieldCheck,
  Library, BookOpen, Megaphone, MessageSquare, Send, RefreshCw, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { supabase, SUPABASE_URL } from "@/integrations/supabase/client";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton, SchoolField,
  schoolInputClass, schoolTextareaClass, schoolSelectClass,
} from "@/components/school/SchoolPortalPrimitives";
import { getPdfPublicUrl } from "@/lib/libraryApi";

type SchoolNavItem = { id: string; label: string; icon: React.ComponentType<{ className?: string }> };

const navItems: SchoolNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "results", label: "My Results", icon: GraduationCap },
  { id: "homework", label: "Homework", icon: ClipboardList },
  { id: "attendance", label: "Attendance", icon: CalendarCheck },
  { id: "behavior", label: "Behavior", icon: ShieldCheck },
  { id: "library", label: "Textbooks & Library", icon: Library },
  { id: "quizzes", label: "School Quizzes", icon: BookOpen },
  { id: "announcements", label: "Announcements", icon: Megaphone },
  { id: "messages", label: "Messages", icon: MessageSquare },
 ];

const allowedSchoolStudentPages = ["overview", "results", "homework", "attendance", "behavior", "library", "quizzes", "announcements", "messages"];

export default function SchoolStudentPortal() {
  const { activeSchool, activeMembership } = useSchoolPortal();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  const studentId = activeMembership?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPage = searchParams.get("section");
  const [page, setPage] = useState(allowedSchoolStudentPages.includes(requestedPage || "") ? requestedPage! : "overview");

  useEffect(() => {
    const nextPage = searchParams.get("section");
    setPage(allowedSchoolStudentPages.includes(nextPage || "") ? nextPage! : "overview");
  }, [searchParams]);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [results, setResults] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [hasMoreAttendance, setHasMoreAttendance] = useState(false);
  const [hasMoreCollections, setHasMoreCollections] = useState<Record<string, boolean>>({});
  const [loadingCollections, setLoadingCollections] = useState<Record<string, boolean>>({});
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingMoreMessages, setLoadingMoreMessages] = useState(false);
  const [messageHistoryCount, setMessageHistoryCount] = useState(0);
  const [loadingMoreAttendance, setLoadingMoreAttendance] = useState(false);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [behaviorReports, setBehaviorReports] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [bookUrls, setBookUrls] = useState<Record<string, string>>({});
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<any[]>([]);
  const [activeQuizAttempt, setActiveQuizAttempt] = useState<any>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [quizStartingId, setQuizStartingId] = useState<string | null>(null);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [lastQuizResult, setLastQuizResult] = useState<any>(null);
  const [quizRemainingSeconds, setQuizRemainingSeconds] = useState(0);
  const quizAutoSubmitAttempt = useRef<string | null>(null);
  const submitSchoolQuizRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries = await Promise.all((books || []).map(async (book) => {
        try {
          return [String(book.id), await getPdfPublicUrl(String(book.pdf_path || ""))] as const;
        } catch {
          return [String(book.id), ""] as const;
        }
      }));
      if (!cancelled) setBookUrls(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
  }, [books]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [hasMoreAnnouncements, setHasMoreAnnouncements] = useState(false);
  const [loadingMoreAnnouncements, setLoadingMoreAnnouncements] = useState(false);
  const [contacts, setContacts] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [hasMoreConversations, setHasMoreConversations] = useState(false);
  const [loadingMoreConversations, setLoadingMoreConversations] = useState(false);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [newContactId, setNewContactId] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [homeworkDrafts, setHomeworkDrafts] = useState<Record<string, string>>({});
  const [homeworkFiles, setHomeworkFiles] = useState<Record<string, File | null>>({});
  const [homeworkUploading, setHomeworkUploading] = useState<Record<string, boolean>>({});

  const loadRequestId = useRef(0);
  const conversationRequestId = useRef(0);
  const loadedIdentity = useRef(`${schoolId ?? ""}:${studentId ?? ""}:${activeMembership?.section_id ?? ""}`);

  const load = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    const identity = `${schoolId ?? ""}:${studentId ?? ""}:${activeMembership?.section_id ?? ""}`;
    if (loadedIdentity.current !== identity) {
      loadedIdentity.current = identity;
      setPage("overview");
      setSelectedConversationId("");
      setMessages([]);
      setProfile(null);
      setResults([]);
      setTerms([]);
      setAttendanceRecords([]);
      setHasMoreAttendance(false);
      setHasMoreCollections({});
      setLoadingCollections({});
      setHasMoreMessages(false);
      setAttendanceSessions([]);
      setBehaviorReports([]);
      setHomework([]);
      setSubmissions([]);
      setBooks([]);
      setBookUrls({});
      setQuizzes([]);
      setQuizAttempts([]);
      setActiveQuizAttempt(null);
      setQuizAnswers({});
      setLastQuizResult(null);
      setAnnouncements([]);
      setHasMoreAnnouncements(false);
      setContacts([]);
      setConversations([]);
      setHasMoreConversations(false);
    }

    if (!schoolId || !studentId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [
        profileRes, resultsRes, termsRes, attendanceRes, behaviorRes,
        homeworkRes, booksRes, quizzesRes, quizAttemptsRes, announcementsRes, conversationsRes,
      ] = await Promise.all([
        db.from("profiles").select("id,name,username,grade,age").eq("id", activeMembership?.user_id).maybeSingle(),
        db.from("school_term_results").select("id,term_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,published_at").eq("school_id", schoolId).eq("student_membership_id", studentId).eq("status", "published").order("published_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.from("school_terms").select("id,name,term_number").eq("school_id", schoolId).order("term_number"),
        db.from("school_attendance_records").select("id,session_id,attendance_status,note,created_at").eq("school_id", schoolId).eq("student_membership_id", studentId).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.from("school_behavior_reports").select("id,report_type,severity,description,review_note,reviewed_at,created_at,status").eq("school_id", schoolId).eq("student_membership_id", studentId).eq("status", "approved").order("reviewed_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.from("school_homework_assignments").select("id,title,subject_name,instructions,due_at,status,created_at").eq("school_id", schoolId).eq("section_id", activeMembership?.section_id).eq("status", "approved").order("due_at", { ascending: true }).order("id", { ascending: true }).range(0, 99),
        db.from("library_books").select("id,title,author,subject,description,pdf_path,school_review_status,status").eq("school_id", schoolId).eq("school_section_id", activeMembership?.section_id).eq("school_review_status", "approved").eq("status", "approved").order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.from("quizzes").select("id,title,description,subject,difficulty,time_limit,school_review_status,is_approved").eq("school_id", schoolId).eq("school_section_id", activeMembership?.section_id).eq("school_review_status", "approved").eq("is_approved", true).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.rpc("school_student_list_quiz_attempts_page", { p_student_membership_id: studentId, p_limit: 100, p_offset: 0 }),
        db.from("school_announcements").select("id,title,body,audience_type,created_at,status").eq("school_id", schoolId).eq("status", "published").order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
        db.from("school_conversations").select("id,conversation_type,section_id,student_membership_id,subject_name,last_message_at").eq("school_id", schoolId).order("last_message_at", { ascending: false }).order("id", { ascending: false }).range(0, 99),
      ]);
      if (requestId !== loadRequestId.current) return;

      const error = [profileRes, resultsRes, termsRes, attendanceRes, behaviorRes, homeworkRes, booksRes, quizzesRes, quizAttemptsRes, announcementsRes, conversationsRes].find((result) => result.error)?.error;
      if (error) throw error;
      const homeworkIds = (homeworkRes.data ?? []).map((item: any) => item.id);
      const submissionsRes = homeworkIds.length
        ? await db.from("school_homework_submissions").select("id,homework_id,response_text,attachment_path,status,grade,feedback,submitted_at").eq("school_id", schoolId).eq("student_membership_id", studentId).in("homework_id", homeworkIds)
        : { data: [], error: null };
      if (requestId !== loadRequestId.current) return;
      if (submissionsRes.error) throw submissionsRes.error;

      setProfile(profileRes.data);
      setResults(resultsRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, results: (resultsRes.data ?? []).length === 100 }));
      setTerms(termsRes.data ?? []);
      setAttendanceRecords(attendanceRes.data ?? []);
      setHasMoreAttendance((attendanceRes.data ?? []).length === 100);
      setBehaviorReports(behaviorRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, behavior: (behaviorRes.data ?? []).length === 100 }));
      setHomework(homeworkRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, homework: (homeworkRes.data ?? []).length === 100 }));
      setSubmissions(submissionsRes.data ?? []);
      setBooks(booksRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, books: (booksRes.data ?? []).length === 100 }));
      setQuizzes(quizzesRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, quizzes: (quizzesRes.data ?? []).length === 100 }));
      setQuizAttempts(quizAttemptsRes.data ?? []);
      setHasMoreCollections((current) => ({ ...current, quizAttempts: (quizAttemptsRes.data ?? []).length === 100 }));
      setAnnouncements(announcementsRes.data ?? []);
      setHasMoreAnnouncements((announcementsRes.data ?? []).length === 100);
      setConversations(conversationsRes.data ?? []);
      setHasMoreConversations((conversationsRes.data ?? []).length === 100);

      const sessionIds = [...new Set((attendanceRes.data ?? []).map((record: any) => record.session_id))];
      if (sessionIds.length) {
        const { data: sessionRows, error: sessionError } = await db.from("school_attendance_sessions").select("id,attendance_date,section_id,status").eq("school_id", schoolId).in("id", sessionIds);
        if (requestId !== loadRequestId.current) return;
        if (sessionError) toast.error(sessionError.message);
        setAttendanceSessions(sessionRows ?? []);
      } else {
        setAttendanceSessions([]);
      }

      const { data: contactRows, error: contactsError } = await db.rpc("school_student_school_contacts_for_membership", { p_student_membership_id: studentId });
      if (requestId !== loadRequestId.current) return;
      if (contactsError) toast.error(contactsError.message);
      setContacts(contactRows ?? []);
    } catch (error: unknown) {
      if (requestId !== loadRequestId.current) return;
      console.error("[Master Minds] SchoolStudentPortal.tsx data load failed", error);
      toast.error(error instanceof Error ? error.message : "This workspace could not load its records. Please retry.");
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  }, [schoolId, studentId, activeMembership?.user_id, activeMembership?.section_id, db]);

  useEffect(() => { void load(); }, [load]);

  const loadMoreCollection = async (key: string) => {
    if (!schoolId || !studentId || loadingCollections[key] || !hasMoreCollections[key]) return;
    const identity = `${schoolId}:${studentId}:${activeMembership?.section_id ?? ""}`;
    setLoadingCollections((current) => ({ ...current, [key]: true }));
    try {
      const lengths: Record<string, number> = {
        results: results.length, behavior: behaviorReports.length, homework: homework.length,
        books: books.length, quizzes: quizzes.length, quizAttempts: quizAttempts.length,
      };
      const offset = lengths[key] ?? 0;
      let query: any;
      switch (key) {
        case "results":
          query = db.from("school_term_results").select("id,term_id,section_id,grade_label,subject_name,average_score,letter_grade,rank_position,overall_average_score,overall_rank_position,status,published_at").eq("school_id", schoolId).eq("student_membership_id", studentId).eq("status", "published").order("published_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 99);
          break;
        case "behavior":
          query = db.from("school_behavior_reports").select("id,report_type,severity,description,review_note,reviewed_at,created_at,status").eq("school_id", schoolId).eq("student_membership_id", studentId).eq("status", "approved").order("reviewed_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 99);
          break;
        case "homework":
          query = db.from("school_homework_assignments").select("id,title,subject_name,instructions,due_at,status,created_at").eq("school_id", schoolId).eq("section_id", activeMembership?.section_id).eq("status", "approved").order("due_at", { ascending: true }).order("id", { ascending: true }).range(offset, offset + 99);
          break;
        case "books":
          query = db.from("library_books").select("id,title,author,subject,description,pdf_path,school_review_status,status").eq("school_id", schoolId).eq("school_section_id", activeMembership?.section_id).eq("school_review_status", "approved").eq("status", "approved").order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 99);
          break;
        case "quizzes":
          query = db.from("quizzes").select("id,title,description,subject,difficulty,time_limit,school_review_status,is_approved").eq("school_id", schoolId).eq("school_section_id", activeMembership?.section_id).eq("school_review_status", "approved").eq("is_approved", true).order("created_at", { ascending: false }).order("id", { ascending: false }).range(offset, offset + 99);
          break;
        case "quizAttempts":
          query = db.rpc("school_student_list_quiz_attempts_page", { p_student_membership_id: studentId, p_limit: 100, p_offset: offset });
          break;
        default:
          return;
      }
      const { data, error } = await query;
      if (error) throw error;
      if (loadedIdentity.current !== identity) return;
      const rows = data ?? [];
      const append = (current: any[]) => [...current, ...rows.filter((row: any) => !current.some((item) => (item.id ?? item.attempt_id) === (row.id ?? row.attempt_id)))];
      if (key === "homework" && rows.length) {
        const { data: submissionRows, error: submissionError } = await db.from("school_homework_submissions")
          .select("id,homework_id,response_text,attachment_path,status,grade,feedback,submitted_at")
          .eq("school_id", schoolId).eq("student_membership_id", studentId)
          .in("homework_id", rows.map((row: any) => row.id));
        if (submissionError) throw submissionError;
        if (loadedIdentity.current !== identity) return;
        setSubmissions((current) => [...current, ...(submissionRows ?? []).filter((row: any) => !current.some((item) => item.id === row.id))]);
      }
      if (key === "results") setResults((current) => append(current));
      else if (key === "behavior") setBehaviorReports((current) => append(current));
      else if (key === "homework") setHomework((current) => append(current));
      else if (key === "books") setBooks((current) => append(current));
      else if (key === "quizzes") setQuizzes((current) => append(current));
      else if (key === "quizAttempts") setQuizAttempts((current) => append(current));
      setHasMoreCollections((current) => ({ ...current, [key]: rows.length === 100 }));
    } catch (error: any) {
      toast.error(error?.message || "More records could not be loaded.");
    } finally {
      setLoadingCollections((current) => ({ ...current, [key]: false }));
    }
  };

  const loadMoreAttendance = async () => {
    if (!schoolId || !studentId || loadingMoreAttendance || !hasMoreAttendance) return;
    const identity = `${schoolId}:${studentId}:${activeMembership?.section_id ?? ""}`;
    setLoadingMoreAttendance(true);
    try {
      const start = attendanceRecords.length;
      const { data, error } = await db.from("school_attendance_records")
        .select("id,session_id,attendance_status,note,created_at")
        .eq("school_id", schoolId).eq("student_membership_id", studentId)
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(start, start + 99);
      if (error) throw error;
      if (loadedIdentity.current !== identity) return;
      const rows = data ?? [];
      setAttendanceRecords((current) => [...current, ...rows.filter((row) => !current.some((item) => item.id === row.id))]);
      setHasMoreAttendance(rows.length === 100);
      const sessionIds = [...new Set(rows.map((row) => row.session_id).filter(Boolean))];
      if (sessionIds.length) {
        const { data: sessions, error: sessionError } = await db.from("school_attendance_sessions")
          .select("id,attendance_date,section_id,status").eq("school_id", schoolId).in("id", sessionIds);
        if (sessionError) throw sessionError;
        if (loadedIdentity.current !== identity) return;
        setAttendanceSessions((current) => [...current, ...(sessions ?? []).filter((row) => !current.some((item) => item.id === row.id))]);
      }
    } catch (error: any) { toast.error(error?.message || "More attendance records could not be loaded."); }
    finally { setLoadingMoreAttendance(false); }
  };

  const loadMoreAnnouncements = async () => {
    if (!schoolId || loadingMoreAnnouncements || !hasMoreAnnouncements) return;
    const identity = `${schoolId}:${studentId}:${activeMembership?.section_id ?? ""}`;
    setLoadingMoreAnnouncements(true);
    try {
      const start = announcements.length;
      const { data, error } = await db.from("school_announcements")
        .select("id,title,body,audience_type,created_at,status").eq("school_id", schoolId).eq("status", "published")
        .order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + 99);
      if (error) throw error;
      if (loadedIdentity.current !== identity) return;
      const rows = data ?? [];
      setAnnouncements((current) => [...current, ...rows.filter((row) => !current.some((item) => item.id === row.id))]);
      setHasMoreAnnouncements(rows.length === 100);
    } catch (error: any) { toast.error(error?.message || "More announcements could not be loaded."); }
    finally { setLoadingMoreAnnouncements(false); }
  };

  const loadMoreConversations = async () => {
    if (!schoolId || loadingMoreConversations || !hasMoreConversations) return;
    const identity = `${schoolId}:${studentId}:${activeMembership?.section_id ?? ""}`;
    setLoadingMoreConversations(true);
    try {
      const start = conversations.length;
      const { data, error } = await db.from("school_conversations")
        .select("id,conversation_type,section_id,student_membership_id,subject_name,last_message_at")
        .eq("school_id", schoolId).order("last_message_at", { ascending: false }).order("id", { ascending: false })
        .range(start, start + 99);
      if (error) throw error;
      if (loadedIdentity.current !== identity) return;
      const rows = data ?? [];
      setConversations((current) => [...current, ...rows.filter((row) => !current.some((item) => item.id === row.id))]);
      setHasMoreConversations(rows.length === 100);
    } catch (error: any) { toast.error(error?.message || "More conversations could not be loaded."); }
    finally { setLoadingMoreConversations(false); }
  };

  const studentName = profile?.name || activeMembership?.school_username || "Student";
  const termName = (termId: string) => terms.find((term) => term.id === termId)?.name || "Term";
  const unreadHomework = homework.filter((item) => !submissions.some((submission) => submission.homework_id === item.id && ["submitted", "graded"].includes(submission.status))).length;
  const memberName = (membershipId: string) => contacts.find((contact) => contact.contact_membership_id === membershipId)?.contact_name || (membershipId === studentId ? studentName : "School contact");

  const submitHomework = async (item: any) => {
    const existing = submissions.find((submission) => submission.homework_id === item.id);
    const response = homeworkDrafts[item.id] ?? existing?.response_text ?? "";
    const file = homeworkFiles[item.id] ?? null;
    if (!response.trim() && !file && !existing?.attachment_path) return toast.error("Write a response or attach a file before submitting.");
    if (file && (!["application/pdf","image/jpeg","image/png","image/webp","text/plain","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/msword"].includes(file.type) || file.size > 10 * 1024 * 1024)) {
      return toast.error("Attachment must be a supported file type and no larger than 10 MB.");
    }
    if (existing?.status === "submitted" || existing?.status === "graded") return toast.error("Wait for teacher feedback before submitting again.");
    setHomeworkUploading((current) => ({ ...current, [item.id]: true }));
    let uploadedPath: string | null = null;
    try {
      if (file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "") || "attachment";
        const objectPath = `${schoolId}/${item.id}/${studentId}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await db.storage.from("school-homework-attachments").upload(objectPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploadedPath = objectPath;
      }
      const attachmentPath = uploadedPath || existing?.attachment_path || null;
      const payload = {
        school_id: schoolId, homework_id: item.id, student_membership_id: studentId,
        response_text: response.trim() || null, attachment_path: attachmentPath,
        status: "submitted", submitted_at: new Date().toISOString(),
      };
      const query = existing
        ? db.from("school_homework_submissions").update({ response_text: payload.response_text, attachment_path: payload.attachment_path, status: payload.status, submitted_at: payload.submitted_at }).eq("id", existing.id)
        : db.from("school_homework_submissions").insert(payload);
      const { error } = await query;
      if (error) throw error;
      if (uploadedPath && existing?.attachment_path && existing.attachment_path !== uploadedPath) {
        await db.storage.from("school-homework-attachments").remove([existing.attachment_path]);
      }
      setHomeworkFiles((current) => ({ ...current, [item.id]: null }));
      toast.success("Homework submitted to your teacher.");
      await load();
    } catch (error: any) {
      if (uploadedPath) await db.storage.from("school-homework-attachments").remove([uploadedPath]);
      toast.error(error?.message || "Homework submission failed. Please retry.");
    } finally {
      setHomeworkUploading((current) => ({ ...current, [item.id]: false }));
    }
  };
  const openHomeworkAttachment = async (path: string) => {
    // Reserve the popup synchronously in the click handler so browser popup blockers
    // do not prevent opening the private file after the signed-URL request completes.
    const popup = window.open("about:blank", "_blank");
    if (!popup) return toast.error("Allow pop-ups to view the private attachment.");

    try {
      const { data, error } = await db.storage.from("school-homework-attachments").createSignedUrl(path, 60);
      if (error || !data?.signedUrl) {
        popup.close();
        return toast.error(error?.message || "Attachment is unavailable.");
      }
      // Supabase clients expose the project URL publicly; StorageBucketApi.url is
      // protected and must not be read here. Resolve absolute and relative signed
      // URLs against the project origin without duplicating the storage path.
      const projectUrl = SUPABASE_URL.replace(/\/$/, "");
      const storageBase = `${projectUrl}/storage/v1/`;
      const signedPath = data.signedUrl.startsWith("http") || data.signedUrl.startsWith("/storage/v1/")
        ? data.signedUrl
        : data.signedUrl.replace(/^\/+/, "");
      const signedUrl = new URL(signedPath, storageBase).toString();
      popup.location.replace(signedUrl);
      popup.focus();
    } catch (error: any) {
      popup.close();
      toast.error(error?.message || "Attachment could not be opened. Please retry.");
    }
  };

  const createConversation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newContactId) return toast.error("Choose a teacher or School Manager.");
    const selectedContact = contacts.find((contact) => contact.contact_membership_id === newContactId);
    const { data, error } = await db.rpc("school_create_conversation", {
      p_school_id: schoolId,
      p_conversation_type: "direct",
      p_student_membership_id: studentId,
      p_participant_membership_ids: [studentId, newContactId],
      p_subject_name: selectedContact ? `${selectedContact.contact_name} · ${selectedContact.contact_role}` : null,
    });
    if (error) return toast.error(error.message);
    setSelectedConversationId(data);
    setNewContactId("");
    toast.success("Conversation created.");
    await load();
  };

  useEffect(() => {
    conversationRequestId.current += 1;
    if (!selectedConversationId || !schoolId) { setMessages([]); setHasMoreMessages(false); setMessageHistoryCount(0); return; }
    setMessages([]);
    setHasMoreMessages(false);
    setMessageHistoryCount(0);
    let cancelled = false;
    const fetchMessages = async () => {
      const { data, error } = await db.from("school_messages").select("id,body,sender_membership_id,created_at").eq("school_id", schoolId).eq("conversation_id", selectedConversationId).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 99);
      if (!cancelled) {
        if (error) toast.error(error.message);
        else { setMessages([...(data ?? [])].reverse()); setHasMoreMessages((data ?? []).length === 100); setMessageHistoryCount((data ?? []).length); }
      }
    };
    void fetchMessages();
    return () => { cancelled = true; };
  }, [selectedConversationId, schoolId, db]);

  useEffect(() => {
    if (!selectedConversationId || !schoolId) return;
    const channel = supabase
      .channel(`school-student-messages:${selectedConversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "school_messages",
          filter: `conversation_id=eq.${selectedConversationId}`,
        },
        (payload) => {
          const incoming = payload.new as any;
          if (incoming.school_id !== schoolId || incoming.conversation_id !== selectedConversationId) return;
          setMessages((current) => current.some((message) => message.id === incoming.id)
            ? current
            : [...current, incoming].sort((left, right) =>
                new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
              ));
        },
      )
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [selectedConversationId, schoolId]);

  const loadMoreMessages = async () => {
    if (!selectedConversationId || !schoolId || loadingMoreMessages || !hasMoreMessages) return;
    setLoadingMoreMessages(true);
    const requestId = conversationRequestId.current;
    const conversationId = selectedConversationId;
    try {
      const offset = messageHistoryCount;
      const { data, error } = await db.from("school_messages")
        .select("id,body,sender_membership_id,created_at")
        .eq("school_id", schoolId).eq("conversation_id", selectedConversationId)
        .order("created_at", { ascending: false }).order("id", { ascending: false })
        .range(offset, offset + 99);
      if (error) throw error;
      if (requestId !== conversationRequestId.current || conversationId !== selectedConversationId) return;
      const older = [...(data ?? [])].reverse();
      setMessages((current) => [...older.filter((row) => !current.some((item) => item.id === row.id)), ...current]);
      setHasMoreMessages((data ?? []).length === 100);
      setMessageHistoryCount((current) => current + (data ?? []).length);
    } catch (error: any) {
      toast.error(error?.message || "Older messages could not be loaded.");
    } finally {
      setLoadingMoreMessages(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const conversationId = selectedConversationId;
    const requestId = conversationRequestId.current;
    const body = messageDraft.trim();
    if (!conversationId || !body) return;
    const { data, error } = await db.from("school_messages").insert({
      school_id: schoolId, conversation_id: conversationId,
      sender_membership_id: studentId, body,
    }).select("id,body,sender_membership_id,created_at").single();
    if (error) return toast.error(error.message);
    if (requestId !== conversationRequestId.current || conversationId !== selectedConversationId) return;
    setMessageDraft("");
    if (data) {
      setMessages((current) => current.some((message) => message.id === data.id)
        ? current
        : [...current, data].sort((left, right) =>
            new Date(left.created_at).getTime() - new Date(right.created_at).getTime()
          ));
    }
  };

  const renderOverview = () => (
    <div className="space-y-6">
      <SchoolPageHeading title={`Hello, ${studentName}`} description={`${activeMembership?.grade_label || "School student"} · ${activeSchool?.name || "School workspace"}`} action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Published subject results" value={results.length} detail="Official school results" icon={GraduationCap} />
        <SchoolMetric label="Homework to complete" value={unreadHomework} detail="Approved assignments" icon={ClipboardList} />
        <SchoolMetric label="Attendance records" value={attendanceRecords.length} detail="Your school attendance history" icon={CalendarCheck} />
        <SchoolMetric label="Learning resources" value={books.length} detail="Approved class resources" icon={Library} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SchoolPanel title="Latest announcements">
          {announcements.length ? <div className="divide-y divide-slate-100">{announcements.slice(0, 5).map((item) => <div key={item.id} className="py-3 first:pt-0 last:pb-0"><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-600">{item.body}</p><p className="mt-1 text-[11px] text-slate-500">{new Date(item.created_at).toLocaleDateString()}</p></div>)}</div> : <SchoolEmptyState title="No announcements" description="School announcements will appear here." />}
        </SchoolPanel>
        <SchoolPanel title="Next steps">
          <div className="space-y-2"><button onClick={() => setPage("homework")} className="w-full rounded-md border border-slate-100 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">Review homework and assignments</button><button onClick={() => setPage("results")} className="w-full rounded-md border border-slate-100 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">Check published results</button><button onClick={() => setPage("library")} className="w-full rounded-md border border-slate-100 px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-50">Open class learning resources</button></div>
        </SchoolPanel>
      </div>
    </div>
  );

  const renderResults = () => {
    const summaries = [...new Map(results.map((result) => [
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
        <SchoolPageHeading title="My academic results" description="Official results published by your Division Director appear here after teacher marks are reviewed and calculated." />
        {results.length ? <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {summaries.map((summary) => <SchoolPanel key={`${summary.term_id}:${summary.section_id}`} title={`${termName(summary.term_id)} · ${summary.grade_label}`}>
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-slate-500">Overall average</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{summary.overall_average_score === null ? "Incomplete" : `${Number(summary.overall_average_score).toFixed(2)}%`}</p></div>
                <div><p className="text-xs text-slate-500">Overall rank</p><p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{summary.overall_rank_position ? `#${summary.overall_rank_position}` : "—"}</p></div>
              </div>
            </SchoolPanel>)}
          </div>
          <SchoolPanel title="Published subject report card"><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Term</th><th className="pb-2">Subject</th><th className="pb-2">Subject average</th><th className="pb-2">Letter grade</th><th className="pb-2">Subject rank</th></tr></thead><tbody className="divide-y divide-slate-100">{results.map((result) => <tr key={result.id}><td className="py-3 text-slate-600">{termName(result.term_id)}</td><td className="py-3 font-medium text-slate-800">{result.subject_name}</td><td className="py-3 tabular-nums text-slate-700">{result.average_score === null ? "—" : Number(result.average_score).toFixed(2) + "%"}</td><td className="py-3 text-slate-600">{result.letter_grade || "—"}</td><td className="py-3 tabular-nums text-slate-600">{result.rank_position ? `#${result.rank_position}` : "—"}</td></tr>)}</tbody></table></div>{hasMoreCollections.results && <div className="mt-4 flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreCollection("results")} disabled={loadingCollections.results}>{loadingCollections.results ? "Loading…" : "Load more results"}</SchoolSecondaryButton></div>}</SchoolPanel>
        </> : <SchoolEmptyState title="No results published yet" description="Your official averages and ranks will appear after your Division Director publishes the term results." />}
      </div>
    );
  };

  const renderHomework = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Homework & assignments" description="Read approved assignments and submit your work to the teacher." />
      {homework.length ? (
        <>
          <div className="space-y-3">
            {homework.map((item) => {
              const submission = submissions.find((row) => row.homework_id === item.id);
              return (
                <SchoolPanel
                  key={item.id}
                  title={item.title}
                  description={`${item.subject_name} · Due ${item.due_at ? new Date(item.due_at).toLocaleString() : "No due date"}`}
                >
                  <p className="whitespace-pre-wrap text-sm text-slate-700">{item.instructions}</p>
                  <div className="mt-3"><SchoolStatus value={submission?.status || "not_submitted"} /></div>
                  <SchoolField label="Your response">
                    <textarea
                      className={schoolTextareaClass}
                      rows={4}
                      disabled={submission?.status === "submitted" || submission?.status === "graded"}
                      value={homeworkDrafts[item.id] ?? submission?.response_text ?? ""}
                      onChange={(event) => setHomeworkDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                      placeholder="Write your homework response…"
                    />
                  </SchoolField>
                  <SchoolField label="Attachment (optional, max 10 MB)">
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx"
                      disabled={submission?.status === "submitted" || submission?.status === "graded"}
                      className={schoolInputClass + " py-2"}
                      onChange={(event) => setHomeworkFiles((current) => ({ ...current, [item.id]: event.target.files?.[0] ?? null }))}
                    />
                    {homeworkFiles[item.id] && <p className="mt-1 text-xs text-slate-500">Selected: {homeworkFiles[item.id]?.name}</p>}
                    {submission?.attachment_path && !homeworkFiles[item.id] && (
                      <button
                        type="button"
                        onClick={() => void openHomeworkAttachment(submission.attachment_path)}
                        className="mt-2 inline-flex items-center text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <FileText className="mr-1 h-3.5 w-3.5" />
                        View current attachment
                      </button>
                    )}
                  </SchoolField>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    {submission?.feedback && <p className="text-xs text-slate-600">Teacher feedback: {submission.feedback}</p>}
                    {submission?.grade !== null && submission?.grade !== undefined && (
                      <p className="text-xs font-semibold text-slate-700">Grade: {submission.grade}</p>
                    )}
                    <SchoolPrimaryButton
                      onClick={() => void submitHomework(item)}
                      disabled={submission?.status === "graded" || submission?.status === "submitted" || homeworkUploading[item.id]}
                    >
                      {homeworkUploading[item.id]
                        ? "Uploading & submitting…"
                        : submission?.status === "graded"
                          ? "Already graded"
                          : submission?.status === "submitted"
                            ? "Submitted — awaiting teacher"
                            : "Submit homework"}
                    </SchoolPrimaryButton>
                  </div>
                </SchoolPanel>
              );
            })}
          </div>
          {hasMoreCollections.homework && (
            <div className="flex justify-center">
              <SchoolSecondaryButton
                onClick={() => void loadMoreCollection("homework")}
                disabled={loadingCollections.homework}
              >
                {loadingCollections.homework ? "Loading…" : "Load more homework"}
              </SchoolSecondaryButton>
            </div>
          )}
        </>
      ) : (
        <SchoolEmptyState title="No homework assigned" description="Approved homework from your teachers will appear here." />
      )}
    </div>
  );

  const renderAttendance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="My attendance" description="Daily attendance recorded by your homeroom teacher." />
      {attendanceRecords.length ? <SchoolPanel title="Attendance history"><div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Date</th><th className="pb-2">Attendance</th><th className="pb-2">Note</th></tr></thead><tbody className="divide-y divide-slate-100">{attendanceRecords.map((record) => <tr key={record.id}><td className="py-3 text-slate-600">{attendanceSessions.find((session) => session.id === record.session_id)?.attendance_date || new Date(record.created_at).toLocaleDateString()}</td><td className="py-3"><SchoolStatus value={record.attendance_status} /></td><td className="py-3 text-slate-600">{record.note || "—"}</td></tr>)}</tbody></table></div>{hasMoreAttendance && <div className="mt-4 flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreAttendance()} disabled={loadingMoreAttendance}>{loadingMoreAttendance ? "Loading…" : "Load more attendance"}</SchoolSecondaryButton></div>}</SchoolPanel> : <SchoolEmptyState title="No attendance history" description="Your homeroom teacher's daily records will appear here." />}
    </div>
  );

  const renderBehavior = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="My behavior record" description="Reviewed and approved reports from your teachers and homeroom teacher." />
      {behaviorReports.length > 0 ? (
        <SchoolPanel title="Approved reports">
          <div className="space-y-3">
            {behaviorReports.map((report) => (
              <div key={report.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold capitalize text-slate-800">{report.report_type.replace(/_/g, " ")}</p>
                  <SchoolStatus value={report.severity} />
                </div>
                <p className="mt-2 text-sm text-slate-700">{report.description}</p>
                {report.review_note && <p className="mt-2 text-xs text-slate-600">School note: {report.review_note}</p>}
              </div>
            ))}
          </div>
          {hasMoreCollections.behavior && <div className="mt-4 flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreCollection("behavior")} disabled={loadingCollections.behavior}>{loadingCollections.behavior ? "Loading…" : "Load more reports"}</SchoolSecondaryButton></div>}
        </SchoolPanel>
      ) : (
        <SchoolEmptyState title="No approved behavior reports" description="Reviewed reports will appear here." />
      )}
    </div>
  );

  const renderLibrary = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Textbooks & digital library" description="School-approved textbooks, notes, and learning resources for your section." />
      {books.length ? (
        <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {books.map((book) => (
              <SchoolPanel
                key={book.id}
                title={book.title}
                description={`${book.subject} · ${book.author || "School resource"}`}
              >
                <p className="line-clamp-3 text-sm text-slate-600">{book.description}</p>
                {bookUrls[String(book.id)] ? (
                  <a
                    href={bookUrls[String(book.id)]}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center text-sm font-semibold text-blue-700 hover:underline"
                  >
                    <FileText className="mr-2 h-4 w-4" />Open PDF
                  </a>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">PDF unavailable. Please retry later.</p>
                )}
              </SchoolPanel>
            ))}
          </div>
          {hasMoreCollections.books && (
            <div className="flex justify-center">
              <SchoolSecondaryButton
                onClick={() => void loadMoreCollection("books")}
                disabled={loadingCollections.books}
              >
                {loadingCollections.books ? "Loading…" : "Load more resources"}
              </SchoolSecondaryButton>
            </div>
          )}
        </>
      ) : (
        <SchoolEmptyState title="No approved resources yet" description="Your teacher's approved textbooks and notes will appear here." />
      )}
    </div>
  );

  const startSchoolQuiz = async (quiz: any) => {
    if (!studentId || quizStartingId) return;
    setQuizStartingId(quiz.id);
    setLastQuizResult(null);
    try {
      const { data, error } = await db.rpc("school_student_start_quiz_attempt", {
        p_student_membership_id: studentId,
        p_quiz_id: quiz.id,
      });
      if (error) throw error;
      if (!data?.attempt_id || !Array.isArray(data.questions) || !data.questions.length) {
        throw new Error("The quiz could not be opened. Please try again.");
      }
      setActiveQuizAttempt(data);
      setQuizAnswers({});
      quizAutoSubmitAttempt.current = null;
    } catch (error: any) {
      toast.error(error?.message || "The quiz could not be started.");
    } finally {
      setQuizStartingId(null);
    }
  };

  const submitSchoolQuiz = async () => {
    if (!activeQuizAttempt || quizSubmitting) return;
    setQuizSubmitting(true);
    try {
      const answers = Object.fromEntries(activeQuizAttempt.questions.map((question: any) => [String(question.id), quizAnswers[String(question.id)] ?? null]));
      const { data, error } = await db.rpc("school_student_submit_quiz_attempt", {
        p_attempt_id: activeQuizAttempt.attempt_id,
        p_answers: answers,
      });
      if (error) throw error;
      setLastQuizResult(data);
      setActiveQuizAttempt(null);
      setQuizAnswers({});
      const { data: history, error: historyError } = await db.rpc("school_student_list_quiz_attempts_page", { p_student_membership_id: studentId, p_limit: 100, p_offset: 0 });
      if (historyError) {
        toast.error("Your quiz was submitted, but previous results could not be refreshed.");
      } else {
        setQuizAttempts(history ?? []);
        setHasMoreCollections((current) => ({ ...current, quizAttempts: (history ?? []).length === 100 }));
      }
      toast.success("Quiz submitted and graded securely.");
    } catch (error: any) {
      toast.error(error?.message || "Your quiz could not be submitted. Your answers are still on this page.");
    } finally {
      setQuizSubmitting(false);
    }
  };

  submitSchoolQuizRef.current = submitSchoolQuiz;

  useEffect(() => {
    if (!activeQuizAttempt?.expires_at) {
      setQuizRemainingSeconds(0);
      return;
    }
    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((new Date(activeQuizAttempt.expires_at).getTime() - Date.now()) / 1000));
      setQuizRemainingSeconds(remaining);
      if (remaining <= 10 && quizAutoSubmitAttempt.current !== activeQuizAttempt.attempt_id && !quizSubmitting) {
        quizAutoSubmitAttempt.current = activeQuizAttempt.attempt_id;
        void submitSchoolQuizRef.current?.();
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuizAttempt, quizSubmitting]);

  const renderQuizzes = () => (
    <div className="space-y-5">
      <SchoolPageHeading
        title="School quizzes"
        description="Complete quizzes approved by academic leadership. Your answers are graded securely by the school system."
      />
      {activeQuizAttempt ? (
        <SchoolPanel
          title={activeQuizAttempt.quiz_title || "School quiz"}
          description={`Started ${new Date(activeQuizAttempt.started_at).toLocaleString()} · Submit by ${new Date(activeQuizAttempt.expires_at).toLocaleTimeString()}`}
        >
          <div className="space-y-5">
            {activeQuizAttempt.questions.map((question: any, index: number) => (
              <div key={question.id} className="rounded-lg border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Question {index + 1} of {activeQuizAttempt.questions.length}
                </p>
                <p className="mt-2 font-medium text-slate-900">{question.question_text}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(Array.isArray(question.options) ? question.options : []).map((option: string, optionIndex: number) => (
                    <label key={optionIndex} className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
                      <input
                        type="radio"
                        name={`school-quiz-${question.id}`}
                        value={option}
                        checked={quizAnswers[String(question.id)] === option}
                        onChange={() => setQuizAnswers((current) => ({ ...current, [String(question.id)]: option }))}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-semibold text-slate-600">
                Time remaining: {Math.floor(quizRemainingSeconds / 60)}:{String(quizRemainingSeconds % 60).padStart(2, "0")}
              </p>
              <p className="text-xs text-slate-500">
                Unanswered questions will be marked incorrect. The server enforces the quiz deadline.
              </p>
              <SchoolPrimaryButton type="button" onClick={() => void submitSchoolQuiz()} disabled={quizSubmitting}>
                {quizSubmitting ? "Submitting…" : "Submit quiz"}
              </SchoolPrimaryButton>
            </div>
          </div>
        </SchoolPanel>
      ) : (
        <>
          {lastQuizResult && (
            <SchoolPanel title="Quiz result" description="Your submission has been graded by the school system.">
              <div className="grid gap-3 sm:grid-cols-3">
                <SchoolMetric label="Score" value={`${lastQuizResult.percentage}%`} icon={GraduationCap} />
                <SchoolMetric label="Correct answers" value={`${lastQuizResult.correct_answers} / ${lastQuizResult.total_questions}`} icon={ClipboardList} />
                <SchoolMetric label="Points" value={`${lastQuizResult.score_points} / ${lastQuizResult.total_points}`} icon={BookOpen} />
              </div>
            </SchoolPanel>
          )}
          {quizzes.length ? (
            <>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {quizzes.map((quiz) => (
                  <SchoolPanel
                    key={quiz.id}
                    title={quiz.title}
                    description={`${quiz.subject} · ${quiz.difficulty}`}
                  >
                    <p className="text-sm text-slate-600">{quiz.description}</p>
                    <p className="mt-2 text-xs text-slate-500">{quiz.time_limit} minute time limit</p>
                    <div className="mt-3 flex items-center justify-between">
                      <SchoolStatus value="approved" />
                      <SchoolPrimaryButton
                        type="button"
                        onClick={() => void startSchoolQuiz(quiz)}
                        disabled={quizStartingId !== null}
                      >
                        {quizStartingId === quiz.id ? "Opening…" : "Start quiz"}
                      </SchoolPrimaryButton>
                    </div>
                  </SchoolPanel>
                ))}
              </div>
              {hasMoreCollections.quizzes && (
                <div className="flex justify-center">
                  <SchoolSecondaryButton
                    onClick={() => void loadMoreCollection("quizzes")}
                    disabled={loadingCollections.quizzes}
                  >
                    {loadingCollections.quizzes ? "Loading…" : "Load more quizzes"}
                  </SchoolSecondaryButton>
                </div>
              )}
            </>
          ) : (
            <SchoolEmptyState title="No approved quizzes" description="Your teachers' quizzes will appear after academic leadership approval." />
          )}
          <SchoolPanel title="Previous quiz results">
            {quizAttempts.length ? (
              <div className="divide-y divide-slate-100">
                {quizAttempts.map((attempt: any) => (
                  <div key={attempt.attempt_id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-slate-800">{attempt.quiz_title}</p>
                      <p className="text-xs text-slate-500">
                        {attempt.subject} · {new Date(attempt.submitted_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-sm font-semibold text-slate-800">
                      {attempt.percentage}% · {attempt.correct_answers}/{attempt.total_questions} correct
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Your completed school quiz results will appear here.</p>
            )}
            {hasMoreCollections.quizAttempts && (
              <div className="mt-3 flex justify-center">
                <SchoolSecondaryButton
                  onClick={() => void loadMoreCollection("quizAttempts")}
                  disabled={loadingCollections.quizAttempts}
                >
                  {loadingCollections.quizAttempts ? "Loading…" : "Load more quiz history"}
                </SchoolSecondaryButton>
              </div>
            )}
          </SchoolPanel>
        </>
      )}
    </div>
  );

  const renderAnnouncements = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="School announcements" description="Updates shared with your school, grade, or class." />
      {announcements.length ? <div className="space-y-3">{announcements.map((item) => <SchoolPanel key={item.id} title={item.title} description={new Date(item.created_at).toLocaleString()}><p className="whitespace-pre-wrap text-sm text-slate-700">{item.body}</p></SchoolPanel>)}{hasMoreAnnouncements && <div className="flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreAnnouncements()} disabled={loadingMoreAnnouncements}>{loadingMoreAnnouncements ? "Loading…" : "Load more announcements"}</SchoolSecondaryButton></div>}</div> : <SchoolEmptyState title="No announcements" description="School announcements will appear here." />}
    </div>
  );

  const renderMessages = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Messages" description="Contact teachers assigned to your class or your School Manager." />
      <SchoolPanel title="Start a conversation">
        <form onSubmit={createConversation} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full max-w-sm"><SchoolField label="Teacher or School Manager"><select className={schoolSelectClass} value={newContactId} onChange={(event) => setNewContactId(event.target.value)}><option value="">Choose contact</option>{contacts.map((contact) => <option key={contact.contact_membership_id} value={contact.contact_membership_id}>{contact.contact_name} · {contact.contact_role}{contact.subject_name ? ` · ${contact.subject_name}` : ""}</option>)}</select></SchoolField></div>
          <SchoolPrimaryButton type="submit">Start conversation</SchoolPrimaryButton>
        </form>
      </SchoolPanel>
      <div className="grid gap-4 xl:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.3fr)]">
        <SchoolPanel title="Conversations">{conversations.length ? <div className="space-y-1">{conversations.map((conversation) => <button key={conversation.id} onClick={() => setSelectedConversationId(conversation.id)} className={["w-full rounded-md border px-3 py-2.5 text-left", selectedConversationId === conversation.id ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-slate-50"].join(" ")}><p className="text-sm font-medium text-slate-800">{conversation.conversation_type === "class" ? "Class conversation" : "Direct conversation"}</p><p className="mt-1 text-xs text-slate-500">{conversation.subject_name || "School message"}</p></button>)}</div> : <SchoolEmptyState title="No conversations" description="Start a conversation with an assigned teacher." />}{hasMoreConversations && <div className="mt-3 flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreConversations()} disabled={loadingMoreConversations}>{loadingMoreConversations ? "Loading…" : "Load more conversations"}</SchoolSecondaryButton></div>}</SchoolPanel>
        <SchoolPanel title="Messages">{selectedConversationId ? <><div className="max-h-[420px] space-y-3 overflow-y-auto">{hasMoreMessages && <div className="flex justify-center"><SchoolSecondaryButton onClick={() => void loadMoreMessages()} disabled={loadingMoreMessages}>{loadingMoreMessages ? "Loading…" : "Load older messages"}</SchoolSecondaryButton></div>}{messages.map((message) => <div key={message.id} className={["max-w-[85%] rounded-lg px-3 py-2 text-sm", message.sender_membership_id === studentId ? "ml-auto bg-blue-600 text-white" : "bg-slate-100 text-slate-800"].join(" ")}><p>{message.body}</p><p className="mt-1 text-[10px] opacity-70">{memberName(message.sender_membership_id)} · {new Date(message.created_at).toLocaleString()}</p></div>)}</div><form onSubmit={sendMessage} className="mt-4 flex gap-2"><input className={schoolInputClass} value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Write a message…" /><SchoolPrimaryButton type="submit" ariaLabel="Send message"><Send className="h-4 w-4" /></SchoolPrimaryButton></form></> : <SchoolEmptyState title="Select a conversation" description="Choose a conversation to read and reply." />}</SchoolPanel>
      </div>
    </div>
  );

  let content: React.ReactNode;
  switch (page) {
    case "results": content = renderResults(); break;
    case "homework": content = renderHomework(); break;
    case "attendance": content = renderAttendance(); break;
    case "behavior": content = renderBehavior(); break;
    case "library": content = renderLibrary(); break;
    case "quizzes": content = renderQuizzes(); break;
    case "announcements": content = renderAnnouncements(); break;
    case "messages": content = renderMessages(); break;
    default: content = renderOverview();
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-3 py-5 sm:px-5 sm:py-7">
      <header className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">School workspace</p>
            <h1 className="mt-1 truncate text-xl font-semibold text-foreground sm:text-2xl">{activeSchool?.name || "Your school"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeMembership?.grade_label ? `Grade ${activeMembership.grade_label} · ` : ""}Your school learning and class records
            </p>
          </div>
          <p className="text-xs text-muted-foreground">School records stay separate from your personal learning progress.</p>
        </div>
        <nav aria-label="School learning sections" className="-mx-1 mt-4 flex gap-1 overflow-x-auto px-1 pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPage(item.id);
                  setSearchParams(item.id === "overview" ? {} : { section: item.id }, { replace: true });
                }}
                aria-current={active ? "page" : undefined}
                className={[
                  "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                ].join(" ")}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>
      {loading && <div role="status" className="text-xs text-muted-foreground">Refreshing your school records…</div>}
      <section aria-label="School learning content">{content}</section>
    </div>
  );
}

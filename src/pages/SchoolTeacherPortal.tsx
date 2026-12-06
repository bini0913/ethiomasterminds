import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, School, ClipboardCheck, BookOpen, Library, CalendarCheck,
  ShieldCheck, MessageSquare, ClipboardList, BarChart3, Plus, Send, Check, FileText,
  RefreshCw, Upload, CalendarDays, Eye, Download, Pencil, X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUser } from "@/context/UserContext";
import { useSchoolPortal } from "@/context/SchoolPortalContext";
import SchoolPortalShell, { SchoolNavItem } from "@/components/school/SchoolPortalShell";
import SchoolLeadershipShortcut from "@/components/school/SchoolLeadershipShortcut";
import SchoolStaffLeaveWorkspace from "@/components/school/SchoolStaffLeaveWorkspace";
import SchoolCurriculumWorkspace from "@/components/school/SchoolCurriculumWorkspace";
import {
  SchoolPageHeading, SchoolMetric, SchoolPanel, SchoolStatus, SchoolEmptyState,
  SchoolPrimaryButton, SchoolSecondaryButton, SchoolField,
  schoolInputClass, schoolSelectClass, schoolTextareaClass,
} from "@/components/school/SchoolPortalPrimitives";
import { createBook, downloadBookPdf, getPdfPublicUrl, updateBook } from "@/lib/libraryApi";

const navItems: SchoolNavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "classes", label: "My Classes", icon: School },
  { id: "curriculum", label: "Curriculum Delivery", icon: BookOpen },
  { id: "assessments", label: "Assessments & Marks", icon: ClipboardCheck },
  { id: "quizzes", label: "Questions & Quizzes", icon: BookOpen },
  { id: "homework", label: "Homework", icon: ClipboardList },
  { id: "library", label: "Textbooks & Notes", icon: Library },
  { id: "attendance", label: "Homeroom Attendance", icon: CalendarCheck },
  { id: "behavior", label: "Behavior Reports", icon: ShieldCheck },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "tasks", label: "Assigned Tasks", icon: ClipboardList },
  { id: "my_leave", label: "My Leave", icon: CalendarDays },
  { id: "progress", label: "Student Progress", icon: BarChart3 },
];

type QuizQuestionDraft = {
  key: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation: string;
  points: string;
};

let questionKey = 1;
const blankQuestion = (): QuizQuestionDraft => ({
  key: questionKey++, question_text: "", option_a: "", option_b: "",
  option_c: "", option_d: "", correct_answer: "", explanation: "", points: "10",
});

export default function SchoolTeacherPortal() {
  const { user } = useUser();
  const { activeSchool, activeMembership } = useSchoolPortal();
  const db = supabase as any;
  const schoolId = activeSchool?.id;
  const [page, setPage] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [assignments, setAssignments] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [homework, setHomework] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [attendanceSessions, setAttendanceSessions] = useState<any[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<any[]>([]);
  const [attendanceRecordsError, setAttendanceRecordsError] = useState<string | null>(null);
  const [behaviorReports, setBehaviorReports] = useState<any[]>([]);
  const [behaviorFollowups, setBehaviorFollowups] = useState<any[]>([]);
  const [behaviorReviewNotes, setBehaviorReviewNotes] = useState<Record<string, string>>({});
  const [behaviorFollowupOutcome, setBehaviorFollowupOutcome] = useState<Record<string, string>>({});
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [bookUploads, setBookUploads] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [taskEvents, setTaskEvents] = useState<any[]>([]);
  const [taskEventsError, setTaskEventsError] = useState<string | null>(null);
  const [taskSubmittingId, setTaskSubmittingId] = useState("");
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [messageSending, setMessageSending] = useState(false);

  const [assessmentTitle, setAssessmentTitle] = useState("");
  const [assessmentSectionId, setAssessmentSectionId] = useState("");
  const [assessmentSubject, setAssessmentSubject] = useState("");
  const [assessmentTermId, setAssessmentTermId] = useState("");
  const [assessmentCategoryId, setAssessmentCategoryId] = useState("");
  const [assessmentMaxScore, setAssessmentMaxScore] = useState("100");
  const [assessmentDueAt, setAssessmentDueAt] = useState("");
  const [assessmentInstructions, setAssessmentInstructions] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [markValues, setMarkValues] = useState<Record<string, string>>({});
  const [markNotes, setMarkNotes] = useState<Record<string, string>>({});

  const [quizTitle, setQuizTitle] = useState("");
  const [quizDescription, setQuizDescription] = useState("");
  const [quizSectionId, setQuizSectionId] = useState("");
  const [quizSubject, setQuizSubject] = useState("");
  const [quizDifficulty, setQuizDifficulty] = useState("medium");
  const [quizTimeLimit, setQuizTimeLimit] = useState("20");
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestionDraft[]>([blankQuestion()]);

  const [homeworkTitle, setHomeworkTitle] = useState("");
  const [homeworkInstructions, setHomeworkInstructions] = useState("");
  const [homeworkSectionId, setHomeworkSectionId] = useState("");
  const [homeworkSubject, setHomeworkSubject] = useState("");
  const [homeworkDueAt, setHomeworkDueAt] = useState("");
  const [homeworkTotalPoints, setHomeworkTotalPoints] = useState("100");
  const [editingHomeworkId, setEditingHomeworkId] = useState("");
  const [selectedHomeworkId, setSelectedHomeworkId] = useState("");
  const [gradeValues, setGradeValues] = useState<Record<string, string>>({});
  const [gradeFeedback, setGradeFeedback] = useState<Record<string, string>>({});

  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [bookDescription, setBookDescription] = useState("");
  const [bookSectionId, setBookSectionId] = useState("");
  const [bookSubject, setBookSubject] = useState("");
  const [bookType, setBookType] = useState<"textbook" | "notes" | "practice" | "reference">("textbook");
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [bookUploading, setBookUploading] = useState(false);
  const [editingBookId, setEditingBookId] = useState("");
  const [bookSearch, setBookSearch] = useState("");
  const [bookStatusFilter, setBookStatusFilter] = useState("all");
  const [bookActionId, setBookActionId] = useState("");

  const [attendanceSectionId, setAttendanceSectionId] = useState("");
  const [attendanceDate, setAttendanceDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [attendanceValues, setAttendanceValues] = useState<Record<string, string>>({});
  const [attendanceNotes, setAttendanceNotes] = useState<Record<string, string>>({});

  const [behaviorStudentId, setBehaviorStudentId] = useState("");
  const [behaviorType, setBehaviorType] = useState("positive");
  const [behaviorSeverity, setBehaviorSeverity] = useState("low");
  const [behaviorDescription, setBehaviorDescription] = useState("");
  const [followupReportId, setFollowupReportId] = useState("");
  const [followupType, setFollowupType] = useState("check_in");
  const [followupDueDate, setFollowupDueDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [followupNotes, setFollowupNotes] = useState("");

  const [messageStudentId, setMessageStudentId] = useState("");
  const [messageParticipants, setMessageParticipants] = useState<string[]>([]);
  const [parentContacts, setParentContacts] = useState<any[]>([]);
  const [messageSectionId, setMessageSectionId] = useState("");
  const [messageDraft, setMessageDraft] = useState("");
  const [taskResponseById, setTaskResponseById] = useState<Record<string, string>>({});
  const loadRequestRef = useRef(0);

  const load = useCallback(async () => {
    if (!schoolId || !activeMembership?.id) return;
    const requestId = ++loadRequestRef.current;
    setLoading(true);
    try {
      const [
        assignmentsRes, sectionsRes, subjectsRes, termsRes, categoriesRes,
        membersRes, assessmentsRes, marksRes, homeworkRes, sessionsRes,
        behaviorRes, behaviorFollowupsRes, quizzesRes, booksRes, tasksRes, conversationsRes, bookUploadsRes, evaluationsRes,
      ] = await Promise.all([
      db.from("school_teacher_assignments").select("id,section_id,subject_name,assignment_kind").eq("school_id", schoolId).eq("teacher_membership_id", activeMembership.id),
      db.from("school_sections").select("id,academic_year_id,grade_label,section_name,homeroom_teacher_id").eq("school_id", schoolId),
      db.from("school_subjects").select("id,academic_year_id,grade_label,subject_name,active").eq("school_id", schoolId).eq("active", true),
      db.from("school_terms").select("id,academic_year_id,name,term_number,starts_on,ends_on").eq("school_id", schoolId).order("term_number"),
      db.from("school_assessment_categories").select("id,academic_year_id,grade_label,category_name,category_key,weight_percent").eq("school_id", schoolId),
      db.from("school_memberships").select("id,user_id,school_role,status,grade_label,section_id,school_username,student_number").eq("school_id", schoolId).eq("school_role", "student"),
      db.from("school_assessments").select("id,title,section_id,subject_name,term_id,category_id,max_score,status,review_feedback,created_at").eq("school_id", schoolId).eq("created_by_membership_id", activeMembership.id).order("created_at", { ascending: false }),
      db.from("school_student_marks").select("id,assessment_id,student_membership_id,score,status,teacher_note").eq("school_id", schoolId).eq("entered_by_membership_id", activeMembership.id),
      db.from("school_homework_assignments").select("id,title,section_id,subject_name,instructions,due_at,total_points,status,review_feedback,created_at").eq("school_id", schoolId).eq("teacher_membership_id", activeMembership.id).order("created_at", { ascending: false }),
      db.from("school_attendance_sessions").select("id,section_id,attendance_date,recorded_by_membership_id,status,submitted_at").eq("school_id", schoolId).order("attendance_date", { ascending: false }).limit(60),
      db.from("school_behavior_reports").select("id,student_membership_id,section_id,reported_by_membership_id,report_type,severity,description,status,review_note,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(100),
      db.from("school_behavior_followups").select("id,report_id,student_membership_id,section_id,assigned_to_membership_id,follow_up_type,due_date,notes,status,outcome,completed_at,created_at").eq("school_id", schoolId).order("due_date", { ascending: true }),
      db.from("quizzes").select("id,title,subject,grade,school_section_id,school_review_status,school_review_feedback,created_at").eq("school_id", schoolId).eq("school_teacher_membership_id", activeMembership.id).order("created_at", { ascending: false }),
      db.from("library_books").select("id,title,author,description,subject,type,grade_level,school_grade_label,school_section_id,school_review_status,status,pdf_path,created_at,uploader_id").eq("school_id", schoolId).order("created_at", { ascending: false }),
      db.from("school_staff_tasks").select("id,title,description,status,due_date,priority,task_type,response,assigned_by_membership_id,submitted_at,verified_at,created_at,updated_at").eq("school_id", schoolId).eq("assigned_to_membership_id", activeMembership.id).order("created_at", { ascending: false }),
      db.from("school_conversations").select("id,conversation_type,section_id,student_membership_id,subject_name,last_message_at").eq("school_id", schoolId).order("last_message_at", { ascending: false }).limit(100),
      db.from("book_uploads").select("book_id,moderation_note,status,school_review_status,updated_at").eq("uploader_id", user?.id || "").eq("school_id", schoolId),
        db.from("school_staff_evaluations").select("id,evaluation_type,rating,period_start,period_end,notes,created_at").eq("school_id", schoolId).eq("target_membership_id", activeMembership.id).order("created_at", { ascending: false }).limit(50),
      ]);
      const requiredResults = [
        ["teacher assignments", assignmentsRes],
        ["sections", sectionsRes],
        ["subjects", subjectsRes],
        ["terms", termsRes],
        ["assessment categories", categoriesRes],
        ["student memberships", membersRes],
        ["assessments", assessmentsRes],
        ["student marks", marksRes],
        ["homework", homeworkRes],
        ["attendance sessions", sessionsRes],
        ["behavior reports", behaviorRes],
        ["behavior follow-ups", behaviorFollowupsRes],
        ["quizzes", quizzesRes],
        ["library books", booksRes],
        ["staff tasks", tasksRes],
        ["conversations", conversationsRes],
        ["book uploads", bookUploadsRes],
      ] as const;
      const failedResults = requiredResults.filter(([, result]) => result.error);
      const error = failedResults[0]?.[1].error;
      if (error) {
        console.error("[SchoolTeacherPortal] Required workspace queries failed:", JSON.stringify(failedResults.map(([name, result]) => ({
          query: name,
          code: result.error?.code ?? null,
          message: result.error?.message ?? "Unknown query error",
          details: result.error?.details ?? null,
          hint: result.error?.hint ?? null,
        }))));
        toast.error(error.message || "Teacher workspace could not be loaded.");
        setLoadError("Some school records could not be loaded. Try again.");
        return;
      }
      if (requestId !== loadRequestRef.current) return;
      setLoadError(evaluationsRes.error ? "Performance evaluations are temporarily unavailable. Other teacher records are available." : null);
      if (evaluationsRes.error) toast.error(evaluationsRes.error.message || "Performance evaluations could not be loaded.");
    setAssignments(assignmentsRes.data ?? []);
    setSections(sectionsRes.data ?? []);
    setSubjects(subjectsRes.data ?? []);
    setTerms(termsRes.data ?? []);
    setCategories(categoriesRes.data ?? []);
    setMembers(membersRes.data ?? []);
    setAssessments(assessmentsRes.data ?? []);
    setMarks(marksRes.data ?? []);
    setHomework(homeworkRes.data ?? []);
    setAttendanceSessions(sessionsRes.data ?? []);
    setBehaviorReports(behaviorRes.data ?? []);
    setBehaviorFollowups(behaviorFollowupsRes.data ?? []);
    setQuizzes(quizzesRes.data ?? []);
    setBooks(booksRes.data ?? []);
    setBookUploads(bookUploadsRes.data ?? []);
    setEvaluations(evaluationsRes.data ?? []);
    const loadedTasks = tasksRes.data ?? [];
    setTasks(loadedTasks);
    const loadedTaskIds = loadedTasks.map((task: any) => task.id);
    if (loadedTaskIds.length) {
      const { data: taskEventRows, error: taskEventError } = await db.from("school_staff_task_events")
        .select("id,task_id,event_type,previous_status,new_status,created_at")
        .in("task_id", loadedTaskIds).order("created_at", { ascending: false });
      if (requestId === loadRequestRef.current) {
        setTaskEvents(taskEventRows ?? []);
        setTaskEventsError(taskEventError ? "Task history is temporarily unavailable." : null);
      }
    } else {
      setTaskEvents([]);
      setTaskEventsError(null);
    }
    setConversations(conversationsRes.data ?? []);
    if (!assessmentTermId && termsRes.data?.length) setAssessmentTermId(termsRes.data[0].id);
    const userIds = [...new Set((membersRes.data ?? []).map((member: any) => member.user_id))];
    if (user?.id) userIds.push(user.id);
    if (userIds.length) {
      const { data: profileRows, error: profileError } = await db.from("profiles").select("id,name,username").in("id", [...new Set(userIds)]);
      if (profileError) toast.error(profileError.message || "Some profile names could not be loaded.");
      setProfiles(Object.fromEntries((profileRows ?? []).map((profile: any) => [profile.id, profile])));
    }
    const sectionIds = [...new Set((assignmentsRes.data ?? []).map((assignment: any) => assignment.section_id))];
    if (sectionIds.length) {
      const homeworkIds = (homeworkRes.data ?? []).map((item: any) => item.id);
      if (homeworkIds.length) {
        const { data: submissionRows, error: submissionError } = await db.from("school_homework_submissions").select("id,homework_id,student_membership_id,response_text,attachment_path,status,grade,feedback,submitted_at").in("homework_id", homeworkIds);
        if (submissionError) {
          setSubmissionsError(submissionError.message || "Homework submissions could not be loaded.");
          toast.error(submissionError.message);
        } else {
          setSubmissionsError(null);
          setSubmissions((submissionRows ?? []).map((submission: any) => ({ ...submission, total_points: (homeworkRes.data ?? []).find((item: any) => item.id === submission.homework_id)?.total_points ?? 100 })));
        }
      } else { setSubmissionsError(null); setSubmissions([]); }
      const sessionIds = (sessionsRes.data ?? []).map((session: any) => session.id);
      if (sessionIds.length) {
        const { data: recordRows, error: recordError } = await db.from("school_attendance_records").select("id,session_id,student_membership_id,attendance_status,note").in("session_id", sessionIds);
        if (recordError) {
          setAttendanceRecordsError(recordError.message || "Attendance records could not be loaded.");
          toast.error(recordError.message);
        } else {
          setAttendanceRecordsError(null);
          setAttendanceRecords(recordRows ?? []);
        }
      } else { setAttendanceRecordsError(null); setAttendanceRecords([]); }
    } else {
      setSubmissionsError(null);
      setAttendanceRecordsError(null);
      setSubmissions([]);
      setAttendanceRecords([]);
    }
    } catch (error: any) {
      console.error("[SchoolTeacherPortal] Workspace load threw:", {
        message: error?.message ?? String(error),
        code: error?.code ?? null,
        details: error?.details ?? null,
        hint: error?.hint ?? null,
        stack: error?.stack ?? null,
      });
      if (requestId === loadRequestRef.current) {
        toast.error(error?.message || "Teacher workspace could not be loaded.");
        setLoadError("Some school records could not be loaded. Try again.");
      }
    } finally {
      if (requestId === loadRequestRef.current) setLoading(false);
    }
  }, [schoolId, activeMembership?.id, user?.id, db, assessmentTermId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    setMarkValues({});
    setMarkNotes({});
  }, [selectedAssessmentId]);

  useEffect(() => {
    if (!attendanceSectionId || !attendanceDate) {
      setAttendanceValues({});
      setAttendanceNotes({});
      return;
    }
    const existingSession = attendanceSessions.find(
      (session) => session.section_id === attendanceSectionId && session.attendance_date === attendanceDate
    );
    if (!existingSession) {
      setAttendanceValues({});
      setAttendanceNotes({});
      return;
    }
    const existingRecords = attendanceRecords.filter((record) => record.session_id === existingSession.id);
    setAttendanceValues(Object.fromEntries(existingRecords.map((record) => [record.student_membership_id, record.attendance_status])));
    setAttendanceNotes(Object.fromEntries(existingRecords.map((record) => [record.student_membership_id, record.note || ""])));
  }, [attendanceSectionId, attendanceDate, attendanceSessions, attendanceRecords]);

  const assignedSectionIds = useMemo(() => [...new Set(assignments.map((assignment) => assignment.section_id))], [assignments]);
  const assignedSections = sections.filter((section) => assignedSectionIds.includes(section.id));
  const homeroomSectionIds = useMemo(() => [...new Set(assignments.filter((assignment) => assignment.assignment_kind === "homeroom").map((assignment) => assignment.section_id))], [assignments]);
  const homeroomSections = sections.filter((section) => homeroomSectionIds.includes(section.id));
  const assignedStudents = members.filter((member) => member.status === "active" && assignedSectionIds.includes(member.section_id));
  const selectedAttendanceSession = attendanceSessions.find((session) => session.section_id === attendanceSectionId && session.attendance_date === attendanceDate);
  const attendanceReadOnly = Boolean(selectedAttendanceSession && (selectedAttendanceSession.status !== "open" || selectedAttendanceSession.recorded_by_membership_id !== activeMembership?.id));
  const memberName = (membershipId: string) => {
    const member = members.find((item) => item.id === membershipId);
    if (member) return profiles[member.user_id]?.name || member.school_username || "Student";
    return parentContacts.find((parent) => parent.parent_membership_id === membershipId)?.parent_name || "School member";
  };
  const sectionLabel = (sectionId: string | null) => {
    const section = sections.find((item) => item.id === sectionId);
    return section ? `${section.grade_label} ${section.section_name}` : "—";
  };
  const subjectsForSection = (sectionId: string) => {
    const section = sections.find((item) => item.id === sectionId);
    return subjects.filter((subject) => subject.grade_label === section?.grade_label && subject.academic_year_id === section?.academic_year_id);
  };
  const assignmentsForSection = (sectionId: string) => assignments.filter((assignment) => assignment.section_id === sectionId);
  const pendingAssessmentCount = assessments.filter((item) => ["draft", "rejected"].includes(item.status)).length;
  const pendingHomeworkCount = homework.filter((item) => ["draft", "rejected", "pending"].includes(item.status)).length;
  const pendingQuizCount = quizzes.filter((item) => ["draft", "rejected", "pending"].includes(item.school_review_status)).length;
  const behaviorReportsForReview = behaviorReports.filter((report) => report.status === "pending" && homeroomSectionIds.includes(report.section_id));
  const progressRows = useMemo(() => assignedStudents.map((student) => {
    const approvedMarks = marks.filter((mark) => mark.student_membership_id === student.id && mark.status === "approved");
    const percentages = approvedMarks.map((mark) => {
      const assessment = assessments.find((item) => item.id === mark.assessment_id);
      return assessment?.max_score ? (Number(mark.score) / Number(assessment.max_score)) * 100 : null;
    }).filter((value): value is number => value !== null && Number.isFinite(value));
    const studentSubmissions = submissions.filter((submission) => submission.student_membership_id === student.id);
    const gradedSubmissions = studentSubmissions.filter((submission) => submission.grade !== null && submission.grade !== undefined && Number.isFinite(Number(submission.grade)) && Number(submission.total_points) > 0);
    const homeworkPercentages = gradedSubmissions.map((submission) => (Number(submission.grade) / Number(submission.total_points)) * 100);
    return {
      student,
      approvedCount: approvedMarks.length,
      average: percentages.length ? `${(percentages.reduce((sum, value) => sum + value, 0) / percentages.length).toFixed(1)}%` : "—",
      homeworkCount: studentSubmissions.length,
      gradedHomeworkCount: gradedSubmissions.length,
      homeworkAverage: homeworkPercentages.length ? `${(homeworkPercentages.reduce((sum, value) => sum + value, 0) / homeworkPercentages.length).toFixed(1)}%` : "—",
    };
  }), [assignedStudents, marks, assessments, submissions]);

  const createAssessment = async (event: React.FormEvent) => {
    event.preventDefault();
    const section = sections.find((item) => item.id === assessmentSectionId);
    const term = terms.find((item) => item.id === assessmentTermId);
    const category = categories.find((item) => item.id === assessmentCategoryId);
    const subjectAssignment = assignmentsForSection(assessmentSectionId).find((item) => item.assignment_kind === "subject" && item.subject_name === assessmentSubject);
    const maxScore = Number(assessmentMaxScore);
    if (!section || !assessmentTitle.trim() || !assessmentSubject || !assessmentTermId || !assessmentCategoryId || !Number.isFinite(maxScore) || maxScore <= 0) return toast.error("Complete all assessment details with a valid maximum score.");
    if (!subjectAssignment) return toast.error("Choose a subject assigned to you for this section.");
    if (!term || term.academic_year_id !== section.academic_year_id) return toast.error("Choose a term from the selected section's academic year.");
    if (!category || category.academic_year_id !== section.academic_year_id || category.grade_label !== section.grade_label) return toast.error("Choose a grading category for this grade and academic year.");
    const { data, error } = await db.from("school_assessments").insert({
      school_id: schoolId, academic_year_id: section.academic_year_id, term_id: assessmentTermId,
      section_id: section.id, category_id: assessmentCategoryId, subject_name: assessmentSubject,
      title: assessmentTitle.trim(), instructions: assessmentInstructions.trim() || null,
      max_score: Number(assessmentMaxScore), due_at: assessmentDueAt || null,
      created_by_membership_id: activeMembership?.id, status: "draft",
    }).select("id").single();
    if (error) return toast.error(error.message);
    setSelectedAssessmentId(data.id);
    setAssessmentTitle(""); setAssessmentInstructions(""); setAssessmentDueAt("");
    toast.success("Assessment draft created. Enter student marks below.");
    await load();
  };

  const saveMarks = async () => {
    const assessment = assessments.find((item) => item.id === selectedAssessmentId);
    if (!assessment) return toast.error("Choose an assessment first.");
    const students = assignedStudents.filter((student) => student.section_id === assessment.section_id);
    const rows = students.filter((student) => markValues[student.id] !== undefined && markValues[student.id] !== "").map((student) => ({
      school_id: schoolId, assessment_id: assessment.id, student_membership_id: student.id,
      score: Number(markValues[student.id]), entered_by_membership_id: activeMembership?.id,
      status: "draft", teacher_note: markNotes[student.id] || null,
    }));
    if (!rows.length) return toast.error("Enter at least one student's mark.");
    if (rows.some((row) => !Number.isFinite(row.score) || row.score < 0 || row.score > Number(assessment.max_score))) return toast.error("Every entered mark must be a valid number between 0 and the assessment maximum.");
    const { error } = await db.from("school_student_marks").upsert(rows, { onConflict: "assessment_id,student_membership_id" });
    if (error) return toast.error(error.message);
    toast.success("Draft marks saved.");
    await load();
  };

  const submitAssessment = async () => {
    if (!selectedAssessmentId) return toast.error("Choose an assessment first.");
    const assessment = assessments.find((item) => item.id === selectedAssessmentId);
    if (!assessment) return toast.error("The selected assessment is unavailable. Refresh and try again.");
    const students = assignedStudents.filter((student) => student.section_id === assessment.section_id);
    const missingStudents = students.filter((student) => {
      const input = markValues[student.id];
      const saved = marks.find((mark) => mark.assessment_id === assessment.id && mark.student_membership_id === student.id);
      return (input === undefined || input.trim() === "") && !saved;
    });
    if (missingStudents.length) return toast.error(`Complete marks for all students first (${missingStudents.length} remaining).`);
    const invalidStudents = students.filter((student) => {
      const input = markValues[student.id];
      const saved = marks.find((mark) => mark.assessment_id === assessment.id && mark.student_membership_id === student.id);
      const score = input !== undefined && input.trim() !== "" ? Number(input) : Number(saved?.score);
      return !Number.isFinite(score) || score < 0 || score > Number(assessment.max_score);
    });
    if (invalidStudents.length) return toast.error("Correct invalid or out-of-range marks before submitting.");
    const { error } = await db.rpc("school_submit_assessment", { p_assessment_id: selectedAssessmentId });
    if (error) return toast.error(error.message);
    toast.success("Assessment and marks submitted to the authorized academic leader for review.");
    await load();
  };

  const addQuestionRow = () => setQuizQuestions((current) => current.length < 40 ? [...current, blankQuestion()] : current);
  const updateQuestion = (key: number, patch: Partial<QuizQuestionDraft>) => setQuizQuestions((current) => current.map((question) => question.key === key ? { ...question, ...patch } : question));
  const createQuiz = async (event: React.FormEvent) => {
    event.preventDefault();
    if (activeMembership?.question_submission_suspended) return toast.error(activeMembership.question_submission_suspension_reason || "Question submissions are temporarily suspended by the School Manager.");
    const assigned = assignmentsForSection(quizSectionId).some((assignment) => assignment.assignment_kind === "subject" && assignment.subject_name === quizSubject);
    const timeLimit = Number(quizTimeLimit);
    if (!assigned || !quizTitle.trim() || quizTitle.trim().length > 160) return toast.error("Choose an assigned subject and provide a quiz title (up to 160 characters).");
    if (!Number.isInteger(timeLimit) || timeLimit < 1 || timeLimit > 240) return toast.error("Time limit must be between 1 and 240 minutes.");
    if (quizQuestions.length < 1 || quizQuestions.length > 40) return toast.error("A quiz must contain between 1 and 40 questions.");
    const invalidQuestion = quizQuestions.find((question) => {
      const options = [question.option_a, question.option_b, question.option_c, question.option_d].map((option) => option.trim()).filter(Boolean);
      const correct = question.correct_answer.trim();
      return !question.question_text.trim() || question.question_text.trim().length > 4000
        || options.length < 2 || options.length > 4
        || new Set(options).size !== options.length || !options.includes(correct)
        || !Number.isInteger(Number(question.points)) || Number(question.points) < 1 || Number(question.points) > 100;
    });
    if (invalidQuestion) return toast.error("Each question needs text, 2–4 unique options, a correct option, and 1–100 points.");
    const questionPayload = quizQuestions.map((question) => ({
      question_text: question.question_text.trim(),
      options: [question.option_a, question.option_b, question.option_c, question.option_d].map((option) => option.trim()).filter(Boolean),
      correct_answer: question.correct_answer.trim(),
      points: Number(question.points),
      explanation: question.explanation.trim(),
    }));
    const { data: quizId, error } = await db.rpc("school_teacher_create_and_submit_quiz", {
      p_title: quizTitle.trim(),
      p_description: quizDescription.trim(),
      p_section_id: quizSectionId,
      p_subject_name: quizSubject,
      p_difficulty: quizDifficulty,
      p_time_limit: timeLimit,
      p_questions: questionPayload,
    });
    if (error || !quizId) return toast.error(error?.message || "Quiz could not be created and submitted.");
    setQuizTitle(""); setQuizDescription(""); setQuizQuestions([blankQuestion()]);
    toast.success("Quiz and questions saved together and submitted for academic review.");
    await load();
  };

  const createHomework = async (event: React.FormEvent) => {
    event.preventDefault();
    const section = sections.find((item) => item.id === homeworkSectionId);
    const totalPoints = Number(homeworkTotalPoints);
    if (!section || !assignmentsForSection(homeworkSectionId).some((assignment) => assignment.assignment_kind === "subject" && assignment.subject_name === homeworkSubject)
      || !homeworkTitle.trim() || !homeworkInstructions.trim()) return toast.error("Choose an assigned section and subject and complete the homework details.");
    if (homeworkTitle.trim().length < 2 || homeworkTitle.trim().length > 180 || homeworkInstructions.trim().length > 8000) return toast.error("Title must be 2–180 characters and instructions at most 8000 characters.");
    if (!Number.isFinite(totalPoints) || totalPoints <= 0 || totalPoints > 10000) return toast.error("Maximum points must be greater than 0 and no more than 10000.");
    if (editingHomeworkId) {
      const { error } = await db.rpc("school_teacher_update_submit_homework", {
        p_homework_id: editingHomeworkId, p_title: homeworkTitle.trim(),
        p_instructions: homeworkInstructions.trim(), p_due_at: homeworkDueAt ? new Date(homeworkDueAt).toISOString() : null,
        p_total_points: totalPoints,
      });
      if (error) return toast.error(error.message);
      toast.success("Homework updated and resubmitted for approval.");
    } else {
      const { data, error } = await db.rpc("school_teacher_create_submit_homework", {
        p_section_id: section.id, p_subject_name: homeworkSubject,
        p_title: homeworkTitle.trim(), p_instructions: homeworkInstructions.trim(),
        p_due_at: homeworkDueAt ? new Date(homeworkDueAt).toISOString() : null, p_total_points: totalPoints,
      });
      if (error || !data) return toast.error(error?.message || "Homework could not be created and submitted.");
      toast.success("Homework submitted for authorized academic leader approval.");
    }
    setHomeworkTitle(""); setHomeworkInstructions(""); setHomeworkDueAt(""); setHomeworkTotalPoints("100"); setEditingHomeworkId("");
    await load();
  };
  const editHomework = (item: any) => {
    setEditingHomeworkId(item.id); setHomeworkTitle(item.title || "");
    setHomeworkSectionId(item.section_id); setHomeworkSubject(item.subject_name);
    setHomeworkInstructions(item.instructions || ""); setHomeworkDueAt(item.due_at ? (() => { const due = new Date(item.due_at); due.setMinutes(due.getMinutes() - due.getTimezoneOffset()); return due.toISOString().slice(0,16); })() : "");
    setHomeworkTotalPoints(String(item.total_points ?? 100));
  };

  const gradeSubmission = async (submission: any) => {
    const gradeText = gradeValues[submission.id] ?? (submission.grade === null || submission.grade === undefined ? "" : String(submission.grade));
    if (gradeText === undefined) return toast.error("Enter a grade, or clear the field to return the work for corrections.");
    const grade = gradeText.trim() === "" ? null : Number(gradeText);
    const max = Number(submission.total_points ?? 100);
    if (grade !== null && (!Number.isFinite(grade) || grade < 0 || grade > max)) return toast.error(`Grade must be between 0 and ${max}.`);
    const feedback = gradeFeedback[submission.id] ?? submission.feedback ?? "";
    if (feedback.length > 5000) return toast.error("Feedback is limited to 5000 characters.");
    const { error } = await db.rpc("school_teacher_grade_homework", {
      p_submission_id: submission.id, p_grade: grade, p_feedback: feedback.trim() || null,
    });
    if (error) return toast.error(error.message);
    toast.success(grade === null ? "Work returned for corrections with feedback." : "Grade and feedback saved.");
    await load();
  };

  const resetBookForm = () => {
    setBookTitle(""); setBookAuthor(""); setBookDescription(""); setBookFile(null);
    setBookSectionId(""); setBookSubject(""); setBookType("textbook"); setEditingBookId("");
  };

  const editRejectedBook = (book: any) => {
    if (book.school_review_status !== "rejected" || book.uploader_id !== user?.id) return;
    setEditingBookId(book.id);
    setBookTitle(book.title || "");
    setBookAuthor(book.author || "");
    setBookDescription(book.description || "");
    setBookSectionId(book.school_section_id || "");
    setBookSubject(book.subject || "");
    setBookType(["textbook", "notes", "practice", "reference"].includes(book.type) ? book.type : "textbook");
    setBookFile(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openLibraryBook = async (book: any) => {
    const popup = window.open("about:blank", "_blank");
    if (!popup) return toast.error("Allow pop-ups to preview this private resource.");
    setBookActionId(book.id);
    try {
      const signedUrl = await getPdfPublicUrl(book.pdf_path);
      if (!signedUrl) throw new Error("The resource file is unavailable.");
      popup.opener = null;
      popup.location.href = signedUrl;
    } catch (error: any) {
      popup.close();
      toast.error(error?.message || "Resource preview is unavailable.");
    } finally {
      setBookActionId("");
    }
  };

  const downloadLibraryBook = async (book: any) => {
    setBookActionId(book.id);
    try {
      await downloadBookPdf(book.pdf_path, book.title || "learning-resource");
      toast.success("Resource download started.");
    } catch (error: any) {
      toast.error(error?.message || "Resource download failed.");
    } finally {
      setBookActionId("");
    }
  };

  const uploadLibraryBook = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bookTitle.trim() || !bookSubject || !bookSectionId || !user?.id) {
      return toast.error("Complete the resource title, assigned section and subject.");
    }
    setBookUploading(true);
    try {
      if (editingBookId) {
        const rejectedBook = books.find((book) => book.id === editingBookId && book.school_review_status === "rejected");
        if (!rejectedBook) throw new Error("This resource is no longer available for correction.");
        await updateBook(editingBookId, {
          title: bookTitle.trim(),
          author: bookAuthor.trim() || user.name,
          description: bookDescription.trim(),
          type: bookType,
        });
        const { error } = await db.rpc("school_teacher_resubmit_library_book", { p_book_id: editingBookId });
        if (error) throw error;
        toast.success("Corrected resource resubmitted for academic review.");
      } else {
        if (!bookFile) return toast.error("Choose a PDF file to upload.");
        const section = sections.find((item) => item.id === bookSectionId);
        if (!section || !assignmentsForSection(section.id).some((assignment) =>
          assignment.assignment_kind === "subject" && assignment.subject_name === bookSubject
        )) return toast.error("Choose a subject assigned to you in the selected section.");
        await createBook({
          title: bookTitle.trim(), author: bookAuthor.trim() || user.name,
          subject: bookSubject, description: bookDescription.trim(),
          gradeLevel: Number(String(section.grade_label).match(/\d+/)?.[0] || 0) || null,
          type: bookType, bookCategory: "academic", pdfFile: bookFile,
          uploaderId: user.id, uploaderRole: "teacher",
          schoolSubmission: { schoolId: schoolId!, sectionId: section.id },
        });
        toast.success("Resource uploaded and sent for authorized academic review.");
      }
      resetBookForm();
      await load();
    } catch (error: any) {
      toast.error(error?.message || "Library resource could not be saved.");
    } finally {
      setBookUploading(false);
    }
  };

  const recordAttendance = async (event: React.FormEvent) => {
    event.preventDefault();
    const section = sections.find((item) => item.id === attendanceSectionId);
    if (!section || !homeroomSectionIds.includes(section.id)) return toast.error("Only your assigned homeroom section can record daily attendance.");
    if (!attendanceDate || attendanceDate > new Date().toLocaleDateString("en-CA")) return toast.error("Choose a valid attendance date that is not in the future.");
    const students = assignedStudents.filter((student) => student.section_id === section.id);
    if (!students.length) return toast.error("No active students are enrolled in this section.");
    const records = students.map((student) => ({
      student_membership_id: student.id,
      attendance_status: attendanceValues[student.id] || "present",
      note: attendanceNotes[student.id]?.trim() || null,
    }));
    const { error } = await db.rpc("school_teacher_submit_attendance", {
      p_section_id: section.id,
      p_attendance_date: attendanceDate,
      p_records: records,
    });
    if (error) return toast.error("Attendance could not be submitted: " + error.message);
    toast.success("Attendance submitted. Linked parents have been notified.");
    setAttendanceValues({});
    setAttendanceNotes({});
    await load();
  };

  const createBehaviorReport = async (event: React.FormEvent) => {
    event.preventDefault();
    const student = members.find((member) => member.id === behaviorStudentId);
    if (!student || !behaviorDescription.trim()) return toast.error("Choose a student and describe the behavior.");
    const { error } = await db.from("school_behavior_reports").insert({
      school_id: schoolId, student_membership_id: student.id, section_id: student.section_id,
      reported_by_membership_id: activeMembership?.id, report_type: behaviorType,
      severity: behaviorSeverity, description: behaviorDescription.trim(), status: "pending",
    });
    if (error) return toast.error(error.message);
    setBehaviorDescription("");
    toast.success("Behavior report submitted to the homeroom teacher for review.");
    await load();
  };

  const reviewBehaviorReport = async (report: any, approve: boolean) => {
    const reviewNote = behaviorReviewNotes[report.id]?.trim() || "";
    if (reviewNote.length > 1000) return toast.error("Review notes cannot exceed 1000 characters.");
    if (!approve && reviewNote.length < 3) return toast.error("Add a reason of at least 3 characters before rejecting a report.");
    const { error } = await db.rpc("school_review_behavior_report", {
      p_report_id: report.id,
      p_approve: approve,
      p_review_note: reviewNote || null,
    });
    if (error) return toast.error(error.message);
    setBehaviorReviewNotes((current) => ({ ...current, [report.id]: "" }));
    toast.success(approve ? "Behavior report approved and added to the student record." : "Behavior report rejected.");
    await load();
  };

  const createBehaviorFollowup = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!followupReportId || !followupDueDate || followupNotes.trim().length < 3) {
      return toast.error("Choose an approved report, due date and meaningful follow-up notes.");
    }
    const { error } = await db.rpc("school_teacher_create_behavior_followup", {
      p_report_id: followupReportId,
      p_follow_up_type: followupType,
      p_due_date: followupDueDate,
      p_notes: followupNotes.trim(),
    });
    if (error) return toast.error(error.message);
    setFollowupReportId("");
    setFollowupNotes("");
    toast.success("Student support follow-up assigned to the homeroom teacher.");
    await load();
  };

  const updateBehaviorFollowup = async (followup: any, status: "in_progress" | "completed" | "cancelled") => {
    const outcome = behaviorFollowupOutcome[followup.id]?.trim() || "";
    if (status === "completed" && outcome.length < 3) {
      return toast.error("Add the outcome before completing this follow-up.");
    }
    const { error } = await db.rpc("school_teacher_update_behavior_followup", {
      p_followup_id: followup.id,
      p_status: status,
      p_outcome: outcome || null,
    });
    if (error) return toast.error(error.message);
    setBehaviorFollowupOutcome((current) => ({ ...current, [followup.id]: "" }));
    toast.success(status === "completed" ? "Student support follow-up completed." : status === "cancelled" ? "Follow-up cancelled." : "Follow-up marked in progress.");
    await load();
  };

  const createConversation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (messageSectionId) {
      const { data, error } = await db.rpc("school_create_conversation", {
        p_school_id: schoolId, p_conversation_type: "class", p_section_id: messageSectionId,
        p_participant_membership_ids: [], p_subject_name: null,
      });
      if (error) return toast.error(error.message);
      setSelectedConversationId(data); setMessageSectionId("");
      toast.success("Class conversation created.");
      await load();
      return;
    }
    if (!messageStudentId) return toast.error("Choose a student.");
    const { data, error } = await db.rpc("school_create_conversation", {
      p_school_id: schoolId, p_conversation_type: "direct",
      p_student_membership_id: messageStudentId,
      p_participant_membership_ids: [...new Set([activeMembership?.id, ...messageParticipants].filter(Boolean))],
      p_subject_name: null,
    });
    if (error) return toast.error(error.message);
    setSelectedConversationId(data); setMessageStudentId(""); setMessageParticipants([]);
    toast.success("Direct conversation created.");
    await load();
  };

  useEffect(() => {
    if (!messageStudentId) { setParentContacts([]); setMessageParticipants([]); return; }
    let cancelled = false;
    const loadParentContacts = async () => {
      const { data, error } = await db.rpc("school_teacher_parent_contacts", { p_student_membership_id: messageStudentId });
      if (cancelled) return;
      if (error) {
        setParentContacts([]);
        toast.error(error.message);
      } else setParentContacts(data ?? []);
    };
    void loadParentContacts();
    return () => { cancelled = true; };
  }, [messageStudentId, db]);

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = messageDraft.trim();
    if (!selectedConversationId || !body || messageSending) return;
    if (body.length > 10000) return toast.error("Messages must be 10,000 characters or fewer.");
    setMessageSending(true);
    const { error } = await db.from("school_messages").insert({
      school_id: schoolId, conversation_id: selectedConversationId,
      sender_membership_id: activeMembership?.id, body,
    });
    if (error) { setMessageSending(false); return toast.error(error.message); }
    setMessageDraft("");
    const { data, error: fetchError } = await db.from("school_messages").select("id,body,sender_membership_id,created_at").eq("school_id", schoolId).eq("conversation_id", selectedConversationId).order("created_at", { ascending: true });
    if (fetchError) toast.error(fetchError.message); else setMessages(data ?? []);
    setMessageSending(false);
  };

  const updateTask = async (task: any, status: "in_progress" | "submitted") => {
    const response = taskResponseById[task.id] ?? task.response ?? "";
    if (status === "submitted" && response.trim().length < 3) {
      toast.error("Add a meaningful response before submitting this task.");
      return;
    }
    setTaskSubmittingId(task.id);
    const { error } = await db.rpc("school_teacher_update_assigned_task", {
      p_task_id: task.id, p_status: status, p_response: response,
    });
    setTaskSubmittingId("");
    if (error) return toast.error(error.message || "Task could not be updated.");
    toast.success(status === "submitted" ? "Task submitted for review." : "Task marked in progress.");
    await load();
  };

  useEffect(() => {
    if (!selectedConversationId || !schoolId || !activeMembership?.id) { setMessages([]); return; }
    let cancelled = false;
    const fetchMessages = async () => {
      const { data, error } = await db.from("school_messages").select("id,body,sender_membership_id,created_at").eq("school_id", schoolId).eq("conversation_id", selectedConversationId).order("created_at", { ascending: true });
      if (cancelled) return;
      if (error) { toast.error(error.message); return; }
      setMessages(data ?? []);
      const { error: readError } = await db.rpc("school_teacher_mark_conversation_read", {
        p_school_id: schoolId, p_teacher_membership_id: activeMembership.id, p_conversation_id: selectedConversationId,
      });
      if (readError && !cancelled) toast.error(readError.message);
      if (!cancelled) {
        const { data: counts, error: countError } = await db.rpc("school_teacher_conversation_unread_counts", {
          p_school_id: schoolId, p_teacher_membership_id: activeMembership.id,
        });
        if (!countError) setUnreadCounts(Object.fromEntries((counts ?? []).map((item: any) => [item.conversation_id, Number(item.unread_count)])));
      }
    };
    void fetchMessages();
    return () => { cancelled = true; };
  }, [selectedConversationId, schoolId, activeMembership?.id, db]);

  useEffect(() => {
    if (!schoolId || !activeMembership?.id) return;
    let cancelled = false;
    const refreshUnreadCounts = async () => {
      const { data, error } = await db.rpc("school_teacher_conversation_unread_counts", {
        p_school_id: schoolId, p_teacher_membership_id: activeMembership.id,
      });
      if (!cancelled && !error) setUnreadCounts(Object.fromEntries((data ?? []).map((item: any) => [item.conversation_id, Number(item.unread_count)])));
    };
    void refreshUnreadCounts();
    return () => { cancelled = true; };
  }, [conversations, schoolId, activeMembership?.id, db]);

  useEffect(() => {
    if (!schoolId || !activeMembership?.id) return;
    const channel = supabase.channel("school-teacher-messages-" + schoolId + "-" + activeMembership.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "school_messages", filter: "school_id=eq." + schoolId }, async (payload: any) => {
        const conversationId = payload.new?.conversation_id;
        void load();
        if (conversationId && conversationId === selectedConversationId) {
          const { data, error } = await db.from("school_messages").select("id,body,sender_membership_id,created_at")
            .eq("school_id", schoolId).eq("conversation_id", conversationId).order("created_at", { ascending: true });
          if (!error) {
            setMessages(data ?? []);
            await db.rpc("school_teacher_mark_conversation_read", {
              p_school_id: schoolId, p_teacher_membership_id: activeMembership.id, p_conversation_id: conversationId,
            });
            const { data: counts } = await db.rpc("school_teacher_conversation_unread_counts", {
              p_school_id: schoolId, p_teacher_membership_id: activeMembership.id,
            });
            if (counts) setUnreadCounts(Object.fromEntries(counts.map((item: any) => [item.conversation_id, Number(item.unread_count)])));
          }
        }
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [schoolId, activeMembership?.id, selectedConversationId, load, db]);

  const today = new Date().toLocaleDateString("en-CA");
  const assessmentsNeedingAction = assessments.filter((item) => ["draft", "rejected"].includes(item.status));
  const homeworkNeedingAction = homework.filter((item) => ["draft", "rejected", "pending"].includes(item.status));
  const submissionsNeedingGrading = submissions.filter((item) => item.grade === null || item.grade === undefined);
  const overdueTasks = tasks.filter((task) => task.due_date && task.due_date < today && !["verified", "cancelled", "completed"].includes(task.status));
  const dueSoonTasks = tasks.filter((task) => task.due_date && task.due_date >= today && task.due_date <= new Date(Date.now() + 7 * 86400000).toLocaleDateString("en-CA") && !["verified", "cancelled", "completed"].includes(task.status));
  const renderOverview = () => (
    <div className="space-y-6">
      <SchoolPageHeading title="Teacher workspace" description="A focused overview of assigned teaching, academic work, student support, and school responsibilities." action={<SchoolSecondaryButton onClick={() => void load()}><RefreshCw className="mr-2 h-4 w-4" />Refresh</SchoolSecondaryButton>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SchoolMetric label="Assigned sections" value={assignedSections.length} detail="Sections from active teacher assignments" icon={School} />
        <SchoolMetric label="Active students" value={assignedStudents.length} detail="Active students in your assigned sections" icon={School} />
        <SchoolMetric label="Assessments" value={assessments.length} detail="Assessments you created" icon={ClipboardCheck} />
        <SchoolMetric label="Assessment action needed" value={assessmentsNeedingAction.length} detail="Draft or returned assessments" icon={ClipboardCheck} />
        <SchoolMetric label="Homework action needed" value={homeworkNeedingAction.length} detail="Draft, returned or pending review" icon={ClipboardList} />
        <SchoolMetric label="Submissions to grade" value={submissionsNeedingGrading.length} detail="Student work without a recorded grade" icon={ClipboardList} />
        <SchoolMetric label="Homeroom sections" value={homeroomSections.length} detail="Assigned sections with attendance authority" icon={CalendarCheck} />
        <SchoolMetric label="Tasks overdue" value={overdueTasks.length} detail="Assigned tasks past due and still open" icon={ClipboardList} />
      </div>
      <SchoolPanel title="Today's teaching focus" description="Action counts are calculated from your loaded school records. Select a workflow to continue.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[
            { title: "Assessment drafts and returned work", count: assessmentsNeedingAction.length, page: "assessments", detail: "Complete, correct or resubmit assessments." },
            { title: "Homework workflow", count: homeworkNeedingAction.length, page: "homework", detail: "Review draft, returned and pending homework." },
            { title: "Student work to grade", count: submissionsNeedingGrading.length, page: "homework", detail: "Grade submissions and give feedback." },
            { title: "Overdue staff tasks", count: overdueTasks.length, page: "tasks", detail: "Update outstanding tasks past their deadline." },
            { title: "Tasks due soon", count: dueSoonTasks.length, page: "tasks", detail: "Open tasks due within the next seven days." },
            { title: "Student support", count: behaviorReportsForReview.length, page: "behavior", detail: "Review behavior reports for your homeroom sections." },
          ].map((item) => (
            <button key={item.title} type="button" onClick={() => setPage(item.page)} className="flex min-h-[112px] flex-col items-start rounded-lg border border-slate-200 bg-white p-4 text-left transition hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
              <div className="flex w-full items-center justify-between gap-3"><span className="text-sm font-medium text-slate-800">{item.title}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-sm font-semibold tabular-nums text-slate-700">{item.count}</span></div>
              <p className="mt-2 text-xs leading-5 text-slate-500">{item.detail}</p>
            </button>
          ))}
        </div>
      </SchoolPanel>
      <SchoolPanel title="Your teaching assignments" description="Assignment-derived scope. No unassigned sections are shown or selectable here.">
        {assignments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Section</th><th className="pb-2">Subject / role</th><th className="pb-2">Assignment</th><th className="pb-2">Students</th></tr></thead><tbody className="divide-y divide-slate-100">{assignments.map((assignment) => <tr key={assignment.id}><td className="py-3 font-medium text-slate-800">{sectionLabel(assignment.section_id)}</td><td className="py-3 text-slate-600">{assignment.subject_name || "—"}</td><td className="py-3 capitalize text-slate-600">{assignment.assignment_kind}</td><td className="py-3 tabular-nums text-slate-600">{assignedStudents.filter((student) => student.section_id === assignment.section_id).length}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No class assignments" description="The School Manager or Admin must assign your subjects and sections before you can access class records." />}
      </SchoolPanel>
      <SchoolPanel title="Upcoming and outstanding tasks" description="Tasks are shown only when assigned to your teacher membership.">
        {tasks.filter((task) => !["verified", "cancelled", "completed"].includes(task.status)).length ? <div className="space-y-2">{tasks.filter((task) => !["verified", "cancelled", "completed"].includes(task.status)).slice(0, 6).map((task) => <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-100 p-3"><div className="min-w-0"><p className="font-medium text-slate-800">{task.title}</p><p className="mt-1 text-xs text-slate-500">{task.due_date ? `Due ${task.due_date}` : "No due date"} · {task.priority || "Normal"} priority</p></div><SchoolStatus value={task.status} /><SchoolSecondaryButton onClick={() => setPage("tasks")}>Open tasks</SchoolSecondaryButton></div>)}</div> : <SchoolEmptyState title="No outstanding tasks" description="You are up to date with currently assigned tasks." />}
      </SchoolPanel>
    </div>
  );

  const renderClasses = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="My classes" description="Only students in your assigned sections are included in your class records." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{assignedSections.map((section) => <SchoolPanel key={section.id} title={sectionLabel(section.id)} description={`${assignedStudents.filter((student) => student.section_id === section.id).length} active students`}><div className="space-y-2">{assignmentsForSection(section.id).map((assignment) => <div key={assignment.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2"><span className="text-sm text-slate-700">{assignment.subject_name}</span><SchoolStatus value={assignment.assignment_kind} /></div>)}</div></SchoolPanel>)}</div>
      {!assignedSections.length && <SchoolEmptyState title="No assigned classes" description="Your class list will appear after your Division Director assigns your sections." />}
    </div>
  );

  const renderAssessments = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Assessments & marks" description="Create class activities, tests, and exam assessments. Save marks as drafts, then submit the assessment to an authorized academic leader for verification." />
      <SchoolPanel title="Create assessment">
        <form onSubmit={createAssessment} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SchoolField label="Assessment title"><input className={schoolInputClass} value={assessmentTitle} onChange={(event) => setAssessmentTitle(event.target.value)} placeholder="Chapter 1 test" /></SchoolField>
          <SchoolField label="Assigned section"><select className={schoolSelectClass} value={assessmentSectionId} onChange={(event) => { const nextSectionId = event.target.value; const nextSection = sections.find((section) => section.id === nextSectionId); setAssessmentSectionId(nextSectionId); setAssessmentSubject(""); setAssessmentCategoryId(""); setAssessmentTermId(terms.find((term) => term.academic_year_id === nextSection?.academic_year_id)?.id || ""); }}><option value="">Choose section</option>{assignedSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField>
          <SchoolField label="Assigned subject"><select className={schoolSelectClass} value={assessmentSubject} onChange={(event) => setAssessmentSubject(event.target.value)}><option value="">Choose subject</option>{assignmentsForSection(assessmentSectionId).filter((assignment) => assignment.assignment_kind === "subject").map((assignment) => <option key={assignment.id} value={assignment.subject_name}>{assignment.subject_name}</option>)}</select></SchoolField>
          <SchoolField label="Term"><select className={schoolSelectClass} value={assessmentTermId} onChange={(event) => setAssessmentTermId(event.target.value)}><option value="">Choose term</option>{terms.filter((term) => term.academic_year_id === sections.find((section) => section.id === assessmentSectionId)?.academic_year_id).map((term) => <option key={term.id} value={term.id}>{term.name}</option>)}</select></SchoolField>
          <SchoolField label="Assessment category"><select className={schoolSelectClass} value={assessmentCategoryId} onChange={(event) => setAssessmentCategoryId(event.target.value)}><option value="">Choose category</option>{categories.filter((category) => category.grade_label === sections.find((section) => section.id === assessmentSectionId)?.grade_label && category.academic_year_id === sections.find((section) => section.id === assessmentSectionId)?.academic_year_id).map((category) => <option key={category.id} value={category.id}>{category.category_name} · {category.weight_percent}%</option>)}</select></SchoolField>
          <SchoolField label="Maximum score"><input type="number" min="1" step="0.5" className={schoolInputClass} value={assessmentMaxScore} onChange={(event) => setAssessmentMaxScore(event.target.value)} /></SchoolField>
          <SchoolField label="Due date"><input type="datetime-local" className={schoolInputClass} value={assessmentDueAt} onChange={(event) => setAssessmentDueAt(event.target.value)} /></SchoolField>
          <SchoolField label="Instructions"><input className={schoolInputClass} value={assessmentInstructions} onChange={(event) => setAssessmentInstructions(event.target.value)} /></SchoolField>
          <div className="md:col-span-2 xl:col-span-4"><SchoolPrimaryButton type="submit">Create assessment draft</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Enter student marks" description="Choose one of your draft or rejected assessments, enter scores, and save.">
        <div className="mb-4 max-w-md"><SchoolField label="Assessment"><select className={schoolSelectClass} value={selectedAssessmentId} onChange={(event) => setSelectedAssessmentId(event.target.value)}><option value="">Choose assessment</option>{assessments.filter((item) => ["draft", "rejected"].includes(item.status)).map((item) => <option key={item.id} value={item.id}>{item.title} · {sectionLabel(item.section_id)}</option>)}</select></SchoolField></div>
        {selectedAssessmentId ? <div className="space-y-3">{assignedStudents.filter((student) => student.section_id === assessments.find((item) => item.id === selectedAssessmentId)?.section_id).map((student) => <div key={student.id} className="grid gap-2 rounded-md border border-slate-100 p-3 sm:grid-cols-[minmax(0,1fr)_140px_minmax(0,1fr)] sm:items-center"><div><p className="text-sm font-medium text-slate-800">{memberName(student.id)}</p><p className="text-xs text-slate-500">{student.school_username}</p></div><SchoolField label="Score"><input type="number" min="0" max={assessments.find((item) => item.id === selectedAssessmentId)?.max_score || 100} step="0.5" className={schoolInputClass} value={markValues[student.id] ?? marks.find((mark) => mark.assessment_id === selectedAssessmentId && mark.student_membership_id === student.id)?.score ?? ""} onChange={(event) => setMarkValues((current) => ({ ...current, [student.id]: event.target.value }))} /></SchoolField><SchoolField label="Teacher note"><input className={schoolInputClass} value={markNotes[student.id] ?? marks.find((mark) => mark.assessment_id === selectedAssessmentId && mark.student_membership_id === student.id)?.teacher_note ?? ""} onChange={(event) => setMarkNotes((current) => ({ ...current, [student.id]: event.target.value }))} /></SchoolField></div>)}
          <div className="flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void saveMarks()}>Save draft marks</SchoolPrimaryButton><SchoolSecondaryButton onClick={() => void submitAssessment()}>Submit for authorized academic leader review</SchoolSecondaryButton></div>
        </div> : <SchoolEmptyState title="Choose an assessment" description="Student mark entry will appear after you select a draft or rejected assessment." />}
      </SchoolPanel>
      <SchoolPanel title="Your assessment records">
        {assessments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Assessment</th><th className="pb-2">Class</th><th className="pb-2">Subject</th><th className="pb-2">Marks</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{assessments.map((item) => <tr key={item.id}><td className="py-3 font-medium text-slate-800"><p>{item.title}</p>{item.review_feedback && <p className="mt-1 text-xs font-normal text-amber-700">Manager feedback: {item.review_feedback}</p>}</td><td className="py-3 text-slate-600">{sectionLabel(item.section_id)}</td><td className="py-3 text-slate-600">{item.subject_name}</td><td className="py-3 tabular-nums text-slate-600">{marks.filter((mark) => mark.assessment_id === item.id).length}</td><td className="py-3"><SchoolStatus value={item.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No assessments yet" description="Create your first assessment above." />}
      </SchoolPanel>
    </div>
  );

  const renderQuizzes = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Questions & quizzes" description="Create original questions for your assigned subjects. Every school quiz is reviewed by an authorized academic leader before students can access it." />
      <SchoolPanel title="Create quiz and questions">
        {activeMembership?.question_submission_suspended && <div className="mb-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">Question submissions are temporarily suspended by the School Manager. Your teacher account and other portal features remain active. Reason: {activeMembership.question_submission_suspension_reason}</div>}
        <form onSubmit={createQuiz} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <SchoolField label="Quiz title"><input className={schoolInputClass} value={quizTitle} onChange={(event) => setQuizTitle(event.target.value)} /></SchoolField>
            <SchoolField label="Assigned section"><select className={schoolSelectClass} value={quizSectionId} onChange={(event) => setQuizSectionId(event.target.value)}><option value="">Choose section</option>{assignedSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField>
            <SchoolField label="Subject"><select className={schoolSelectClass} value={quizSubject} onChange={(event) => setQuizSubject(event.target.value)}><option value="">Choose subject</option>{assignmentsForSection(quizSectionId).filter((assignment) => assignment.assignment_kind === "subject").map((assignment) => <option key={assignment.id} value={assignment.subject_name}>{assignment.subject_name}</option>)}</select></SchoolField>
            <SchoolField label="Difficulty"><select className={schoolSelectClass} value={quizDifficulty} onChange={(event) => setQuizDifficulty(event.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option><option value="extreme">Extreme</option></select></SchoolField>
            <SchoolField label="Time limit (minutes)"><input type="number" min="1" className={schoolInputClass} value={quizTimeLimit} onChange={(event) => setQuizTimeLimit(event.target.value)} /></SchoolField>
            <SchoolField label="Description"><input className={schoolInputClass} value={quizDescription} onChange={(event) => setQuizDescription(event.target.value)} /></SchoolField>
          </div>
          <div className="space-y-3">
            {quizQuestions.map((question, index) => <div key={question.key} className="rounded-lg border border-slate-200 p-3">
              <div className="mb-3 flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Question {index + 1}</p>{quizQuestions.length > 1 && <button type="button" onClick={() => setQuizQuestions((current) => current.filter((item) => item.key !== question.key))} className="text-xs font-semibold text-red-600">Remove</button>}</div>
              <SchoolField label="Question text"><textarea className={schoolTextareaClass} value={question.question_text} onChange={(event) => updateQuestion(question.key, { question_text: event.target.value })} /></SchoolField>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {(["option_a", "option_b", "option_c", "option_d"] as const).map((key) => <SchoolField key={key} label={key.replace("option_", "Option ").toUpperCase()}><input className={schoolInputClass} value={question[key]} onChange={(event) => updateQuestion(question.key, { [key]: event.target.value })} /></SchoolField>)}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <SchoolField label="Correct answer"><select className={schoolSelectClass} value={question.correct_answer} onChange={(event) => updateQuestion(question.key, { correct_answer: event.target.value })}><option value="">Choose correct option</option>{[question.option_a, question.option_b, question.option_c, question.option_d].filter(Boolean).map((option) => <option key={option} value={option}>{option}</option>)}</select></SchoolField>
                <SchoolField label="Points"><input type="number" min="1" className={schoolInputClass} value={question.points} onChange={(event) => updateQuestion(question.key, { points: event.target.value })} /></SchoolField>
                <SchoolField label="Explanation"><input className={schoolInputClass} value={question.explanation} onChange={(event) => updateQuestion(question.key, { explanation: event.target.value })} /></SchoolField>
              </div>
            </div>)}
          </div>
          <div className="flex flex-wrap gap-2"><SchoolSecondaryButton onClick={addQuestionRow} disabled={quizQuestions.length >= 40}><Plus className="mr-2 h-4 w-4" />Add question</SchoolSecondaryButton><SchoolPrimaryButton type="submit" disabled={Boolean(activeMembership?.question_submission_suspended)}>Submit quiz for academic review</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Your submitted quizzes">
        {quizzes.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Quiz</th><th className="pb-2">Class</th><th className="pb-2">Subject</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{quizzes.map((quiz) => <tr key={quiz.id}><td className="py-3 font-medium text-slate-800"><p>{quiz.title}</p>{quiz.school_review_feedback && <p className="mt-1 text-xs font-normal text-amber-700">Manager feedback: {quiz.school_review_feedback}</p>}</td><td className="py-3 text-slate-600">{sectionLabel(quiz.school_section_id)}</td><td className="py-3 text-slate-600">{quiz.subject}</td><td className="py-3"><SchoolStatus value={quiz.school_review_status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No quizzes created" description="Create a quiz for one of your assigned subjects." />}
      </SchoolPanel>
    </div>
  );

  const openHomeworkAttachment = async (path: string) => {
    const popup = window.open("about:blank", "_blank");
    if (!popup) return toast.error("Allow pop-ups to view the private attachment.");
    const { data, error } = await db.storage.from("school-homework-attachments").createSignedUrl(path, 60);
    if (error || !data?.signedUrl) { popup.close(); return toast.error(error?.message || "Attachment is unavailable."); }
    popup.location.href = data.signedUrl;
  };

  const renderHomework = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Homework & assignments" description="Create homework for your assigned sections. An authorized academic leader approves it before students and parents can see it." />
      <SchoolPanel title="Create homework">
        <form onSubmit={createHomework} className="grid gap-3 md:grid-cols-2">
          <SchoolField label="Title"><input className={schoolInputClass} value={homeworkTitle} onChange={(event) => setHomeworkTitle(event.target.value)} /></SchoolField>
          <SchoolField label="Section"><select className={schoolSelectClass} value={homeworkSectionId} onChange={(event) => setHomeworkSectionId(event.target.value)}><option value="">Choose section</option>{assignedSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField>
          <SchoolField label="Subject"><select className={schoolSelectClass} value={homeworkSubject} onChange={(event) => setHomeworkSubject(event.target.value)}><option value="">Choose subject</option>{assignmentsForSection(homeworkSectionId).filter((assignment) => assignment.assignment_kind === "subject").map((assignment) => <option key={assignment.id} value={assignment.subject_name}>{assignment.subject_name}</option>)}</select></SchoolField>
          <SchoolField label="Due date"><input type="datetime-local" className={schoolInputClass} value={homeworkDueAt} onChange={(event) => setHomeworkDueAt(event.target.value)} /></SchoolField>
          <SchoolField label="Maximum points"><input type="number" min="0.01" max="10000" step="0.01" className={schoolInputClass} value={homeworkTotalPoints} onChange={(event) => setHomeworkTotalPoints(event.target.value)} /></SchoolField>
          <div className="md:col-span-2"><SchoolField label="Instructions"><textarea className={schoolTextareaClass} rows={4} value={homeworkInstructions} onChange={(event) => setHomeworkInstructions(event.target.value)} /></SchoolField></div>
          <div className="md:col-span-2 flex flex-wrap gap-2"><SchoolPrimaryButton type="submit">{editingHomeworkId ? "Resubmit updated homework" : "Submit homework for approval"}</SchoolPrimaryButton>{editingHomeworkId && <SchoolSecondaryButton onClick={() => { setEditingHomeworkId(""); setHomeworkTitle(""); setHomeworkInstructions(""); setHomeworkDueAt(""); setHomeworkTotalPoints("100"); }}>Cancel edit</SchoolSecondaryButton>}</div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Your homework">
        {homework.length ? <div className="space-y-3">{homework.map((item) => <div key={item.id} className="rounded-lg border border-slate-200 p-3"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 text-xs text-slate-500">{sectionLabel(item.section_id)} · {item.subject_name} · Due {item.due_at ? new Date(item.due_at).toLocaleString() : "No due date"}</p></div><SchoolStatus value={item.status} /><span className="text-xs text-slate-500">Max: {item.total_points ?? 100} points</span></div>{item.review_feedback && <p className="mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-800">Manager feedback: {item.review_feedback}</p>}{(item.status === "draft" || item.status === "rejected") && <button type="button" onClick={() => editHomework(item)} className="mr-3 mt-3 text-xs font-semibold text-blue-700 hover:underline">Edit & resubmit</button>}<button type="button" onClick={() => setSelectedHomeworkId(item.id)} className="mt-3 text-xs font-semibold text-blue-700 hover:underline">View student submissions ({submissions.filter((submission) => submission.homework_id === item.id).length})</button></div>)}</div> : <SchoolEmptyState title="No homework assignments" description="Create homework above." />}
      </SchoolPanel>
      {selectedHomeworkId && <SchoolPanel title="Student submissions" action={<button type="button" onClick={() => setSelectedHomeworkId("")} className="text-xs font-semibold text-slate-500 hover:text-slate-800">Close</button>}>
        {submissionsError ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{submissionsError} <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">Retry</button></div> : submissions.filter((submission) => submission.homework_id === selectedHomeworkId).length ? <div className="space-y-3">{submissions.filter((submission) => submission.homework_id === selectedHomeworkId).map((submission) => <div key={submission.id} className="rounded-md border border-slate-100 p-3"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-800">{memberName(submission.student_membership_id)}</p><SchoolStatus value={submission.status} /></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{submission.response_text || "No written response"}</p>{submission.attachment_path && <button type="button" onClick={() => void openHomeworkAttachment(submission.attachment_path)} className="mt-2 inline-flex items-center text-xs font-semibold text-blue-700 hover:underline"><FileText className="mr-1 h-3.5 w-3.5" />Open private student attachment</button>}<div className="mt-3 grid gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]"><input type="number" min="0" max={submission.total_points ?? 100} step="0.01" className={schoolInputClass} placeholder={`Grade / ${submission.total_points ?? 100}`} value={gradeValues[submission.id] ?? submission.grade ?? ""} onChange={(event) => setGradeValues((current) => ({ ...current, [submission.id]: event.target.value }))} /><input className={schoolInputClass} placeholder="Feedback" value={gradeFeedback[submission.id] ?? submission.feedback ?? ""} onChange={(event) => setGradeFeedback((current) => ({ ...current, [submission.id]: event.target.value }))} /><SchoolSecondaryButton onClick={() => void gradeSubmission(submission)}>Save feedback</SchoolSecondaryButton></div></div>)}</div> : <SchoolEmptyState title="No submissions yet" description="Student submissions appear after homework is approved." />}
      </SchoolPanel>}
    </div>
  );

  const renderLibrary = () => {
    const visibleBooks = books.filter((book) => {
      const status = book.school_review_status || book.status || "unknown";
      if (status !== "approved" && book.uploader_id !== user?.id) return false;
      const matchesStatus = bookStatusFilter === "all" || status === bookStatusFilter;
      const query = bookSearch.trim().toLowerCase();
      const matchesSearch = !query || [book.title, book.author, book.subject, book.description]
        .some((value) => String(value || "").toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
    const pendingCount = books.filter((book) => book.uploader_id === user?.id && (book.school_review_status || book.status) === "pending").length;
    const approvedCount = books.filter((book) => (book.school_review_status || book.status) === "approved").length;
    const rejectedCount = books.filter((book) => book.uploader_id === user?.id && book.school_review_status === "rejected").length;

    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Textbooks, notes & resources" description="Upload PDF learning materials for your assigned subjects and sections. Students and linked parents can access school resources only after authorized approval." />
        <div className="grid gap-3 sm:grid-cols-3">
          <SchoolMetric label="Awaiting review" value={pendingCount} icon={RefreshCw} />
          <SchoolMetric label="Approved resources" value={approvedCount} icon={Check} />
          <SchoolMetric label="Returned for correction" value={rejectedCount} icon={FileText} />
        </div>
        <SchoolPanel title={editingBookId ? "Correct and resubmit resource" : "Upload learning resource"}>
          <form onSubmit={uploadLibraryBook} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <SchoolField label="Resource title"><input required maxLength={180} className={schoolInputClass} value={bookTitle} onChange={(event) => setBookTitle(event.target.value)} /></SchoolField>
            <SchoolField label="Author"><input maxLength={160} className={schoolInputClass} value={bookAuthor} onChange={(event) => setBookAuthor(event.target.value)} /></SchoolField>
            <SchoolField label="Assigned section"><select required disabled={!!editingBookId} className={schoolSelectClass} value={bookSectionId} onChange={(event) => { setBookSectionId(event.target.value); setBookSubject(""); }}><option value="">Choose section</option>{assignedSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField>
            <SchoolField label="Subject"><select required disabled={!!editingBookId} className={schoolSelectClass} value={bookSubject} onChange={(event) => setBookSubject(event.target.value)}><option value="">Choose subject</option>{assignmentsForSection(bookSectionId).filter((assignment) => assignment.assignment_kind === "subject").map((assignment) => <option key={assignment.id} value={assignment.subject_name}>{assignment.subject_name}</option>)}</select></SchoolField>
            <SchoolField label="Resource type"><select className={schoolSelectClass} value={bookType} onChange={(event) => setBookType(event.target.value as typeof bookType)}><option value="textbook">Textbook</option><option value="notes">Notes</option><option value="practice">Practice</option><option value="reference">Reference</option></select></SchoolField>
            {!editingBookId && <SchoolField label="PDF file (maximum 50 MB)"><input required type="file" accept="application/pdf,.pdf" className={schoolInputClass + " py-2"} onChange={(event) => setBookFile(event.target.files?.[0] ?? null)} /></SchoolField>}
            <div className="md:col-span-2 xl:col-span-3"><SchoolField label="Description"><textarea maxLength={4000} className={schoolTextareaClass} value={bookDescription} onChange={(event) => setBookDescription(event.target.value)} /></SchoolField></div>
            <div className="flex flex-wrap items-center gap-2 md:col-span-2 xl:col-span-3">
              <SchoolPrimaryButton type="submit" disabled={bookUploading}><Upload className="mr-2 h-4 w-4" />{bookUploading ? "Saving…" : editingBookId ? "Save corrections and resubmit" : "Upload for academic review"}</SchoolPrimaryButton>
              {editingBookId && <SchoolSecondaryButton type="button" onClick={resetBookForm}><X className="mr-2 h-4 w-4" />Cancel correction</SchoolSecondaryButton>}
              <p className="text-xs text-slate-500">{editingBookId ? "The original PDF and assigned class remain unchanged. Update the metadata requested in the review feedback." : "PDF files are validated before upload and remain private behind signed, permission-checked access."}</p>
            </div>
          </form>
        </SchoolPanel>
        <SchoolPanel title="Resources for your assigned classes">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <input aria-label="Search resources" placeholder="Search title, author or subject" className={schoolInputClass + " min-w-0 flex-1"} value={bookSearch} onChange={(event) => setBookSearch(event.target.value)} />
            <select aria-label="Filter resources by review status" className={schoolSelectClass + " sm:w-52"} value={bookStatusFilter} onChange={(event) => setBookStatusFilter(event.target.value)}>
              <option value="all">All statuses</option><option value="pending">Awaiting review</option><option value="approved">Approved</option><option value="rejected">Returned for correction</option>
            </select>
          </div>
          {visibleBooks.length ? <div className="space-y-3">
            {visibleBooks.map((book) => {
              const status = book.school_review_status || book.status || "unknown";
              const feedback = bookUploads.find((upload) => upload.book_id === book.id)?.moderation_note;
              return <article key={book.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900">{book.title}</h3><SchoolStatus value={status} /></div>
                    <p className="mt-1 text-sm text-slate-600">{book.author || "Author not provided"} · {book.subject} · {sectionLabel(book.school_section_id)} · {book.type || "Resource"}</p>
                    {book.description && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{book.description}</p>}
                    {feedback && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"><span className="font-medium">Academic review feedback:</span> {feedback}</div>}
                    <p className="mt-2 text-xs text-slate-500">Submitted {book.created_at ? new Date(book.created_at).toLocaleDateString() : "date unavailable"}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    <button type="button" onClick={() => void openLibraryBook(book)} disabled={bookActionId === book.id} className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Eye className="mr-1.5 h-4 w-4" />Preview</button>
                    <button type="button" onClick={() => void downloadLibraryBook(book)} disabled={bookActionId === book.id} className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download className="mr-1.5 h-4 w-4" />Download</button>
                    {status === "rejected" && book.uploader_id === user?.id && <button type="button" onClick={() => editRejectedBook(book)} className="inline-flex items-center rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"><Pencil className="mr-1.5 h-4 w-4" />Correct & resubmit</button>}
                  </div>
                </div>
              </article>;
            })}
          </div> : <SchoolEmptyState title={books.length ? "No matching resources" : "No resources uploaded"} description={books.length ? "Change the search or status filter to see your class resources." : "Upload textbooks, notes, and learning PDFs for your assigned classes."} />}
        </SchoolPanel>
      </div>
    );
  };

    const renderAttendance = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Homeroom attendance" description="Daily attendance can only be recorded for sections where you are the assigned homeroom teacher." />
      <SchoolPanel title="Record daily attendance">
        {!homeroomSections.length ? <SchoolEmptyState title="No homeroom section assigned" description="You can record attendance after your Division Director assigns you as a homeroom teacher." /> : <form onSubmit={recordAttendance} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2"><SchoolField label="Homeroom section"><select className={schoolSelectClass} value={attendanceSectionId} onChange={(event) => setAttendanceSectionId(event.target.value)}><option value="">Choose homeroom section</option>{homeroomSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField><SchoolField label="Attendance date"><input type="date" className={schoolInputClass} max={new Date().toLocaleDateString("en-CA")} value={attendanceDate} onChange={(event) => setAttendanceDate(event.target.value)} /></SchoolField></div>
          {attendanceReadOnly && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">This attendance session is {selectedAttendanceSession?.status === "open" ? "owned by another teacher" : selectedAttendanceSession?.status}. It is read-only.</div>}
          {assignedStudents.filter((student) => student.section_id === attendanceSectionId).map((student) => <div key={student.id} className="grid gap-2 rounded-md border border-slate-100 p-3 sm:grid-cols-[minmax(0,1fr)_160px_minmax(0,1fr)] sm:items-center"><p className="text-sm font-medium text-slate-800">{memberName(student.id)}</p><select className={schoolSelectClass} value={attendanceValues[student.id] || "present"} onChange={(event) => setAttendanceValues((current) => ({ ...current, [student.id]: event.target.value }))} disabled={attendanceReadOnly}><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select><input className={schoolInputClass} placeholder="Optional note" value={attendanceNotes[student.id] || ""} onChange={(event) => setAttendanceNotes((current) => ({ ...current, [student.id]: event.target.value }))} disabled={attendanceReadOnly} /></div>)}
          <SchoolPrimaryButton type="submit" disabled={!attendanceSectionId || attendanceReadOnly}>Submit attendance</SchoolPrimaryButton>
        </form>}
      </SchoolPanel>
      <SchoolPanel title="Attendance history">
        {attendanceRecordsError ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{attendanceRecordsError} <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">Retry</button></div> : attendanceSessions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Date</th><th className="pb-2">Section</th><th className="pb-2">Records</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{attendanceSessions.map((session) => <tr key={session.id}><td className="py-3 text-slate-700">{session.attendance_date}</td><td className="py-3 text-slate-600">{sectionLabel(session.section_id)}</td><td className="py-3 tabular-nums text-slate-600">{attendanceRecords.filter((record) => record.session_id === session.id).length}</td><td className="py-3"><SchoolStatus value={session.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No attendance records" description="Submitted homeroom attendance sessions will appear here." />}
      </SchoolPanel>
    </div>
  );

  const renderBehavior = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Student behavior reports" description="Submit observations about students you teach. Their homeroom teacher reviews and manages the overall behavior record." />
      <SchoolPanel title="Submit behavior report">
        <form onSubmit={createBehaviorReport} className="grid gap-3 md:grid-cols-2">
          <SchoolField label="Student"><select className={schoolSelectClass} value={behaviorStudentId} onChange={(event) => setBehaviorStudentId(event.target.value)}><option value="">Choose student</option>{assignedStudents.map((student) => <option key={student.id} value={student.id}>{memberName(student.id)} · {sectionLabel(student.section_id)}</option>)}</select></SchoolField>
          <SchoolField label="Report type"><select className={schoolSelectClass} value={behaviorType} onChange={(event) => setBehaviorType(event.target.value)}><option value="positive">Positive behavior</option><option value="concern">Behavior concern</option><option value="incident">Incident</option><option value="academic_integrity">Academic integrity</option></select></SchoolField>
          <SchoolField label="Severity"><select className={schoolSelectClass} value={behaviorSeverity} onChange={(event) => setBehaviorSeverity(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></SchoolField>
          <div className="md:col-span-2"><SchoolField label="Description"><textarea className={schoolTextareaClass} value={behaviorDescription} onChange={(event) => setBehaviorDescription(event.target.value)} /></SchoolField></div>
          <div className="md:col-span-2"><SchoolPrimaryButton type="submit">Submit to homeroom teacher</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <SchoolPanel title="Reports awaiting homeroom review">
        {behaviorReportsForReview.length ? <div className="space-y-3">{behaviorReportsForReview.map((report) => <div key={report.id} className="rounded-md border border-slate-100 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-slate-800">{memberName(report.student_membership_id)} · {sectionLabel(report.section_id)}</p><p className="mt-1 text-xs capitalize text-slate-500">{report.report_type} · {report.severity} severity</p></div><SchoolStatus value={report.status} /></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{report.description}</p><textarea className={schoolTextareaClass + " mt-3"} value={behaviorReviewNotes[report.id] || ""} onChange={(event) => setBehaviorReviewNotes((current) => ({ ...current, [report.id]: event.target.value }))} placeholder="Optional review note" /><div className="mt-3 flex flex-wrap gap-2"><SchoolPrimaryButton onClick={() => void reviewBehaviorReport(report, true)}>Approve report</SchoolPrimaryButton><SchoolSecondaryButton onClick={() => void reviewBehaviorReport(report, false)}>Reject report</SchoolSecondaryButton></div></div>)}</div> : <SchoolEmptyState title="No reports awaiting review" description="Pending reports for your homeroom sections will appear here." />}
      </SchoolPanel>
      <SchoolPanel title="Student support follow-ups">
        <form onSubmit={createBehaviorFollowup} className="grid gap-3 md:grid-cols-2">
          <SchoolField label="Approved homeroom report">
            <select className={schoolSelectClass} value={followupReportId} onChange={(event) => setFollowupReportId(event.target.value)}>
              <option value="">Choose an approved report</option>
              {behaviorReports.filter((report) => report.status === "approved" && homeroomSectionIds.includes(report.section_id)).map((report) => (
                <option key={report.id} value={report.id}>{memberName(report.student_membership_id)} · {report.report_type} · {new Date(report.created_at).toLocaleDateString()}</option>
              ))}
            </select>
          </SchoolField>
          <SchoolField label="Follow-up type">
            <select className={schoolSelectClass} value={followupType} onChange={(event) => setFollowupType(event.target.value)}>
              <option value="check_in">Student check-in</option>
              <option value="parent_meeting">Parent meeting</option>
              <option value="learning_support">Learning support</option>
              <option value="counseling_referral">Counseling referral</option>
              <option value="monitoring">Ongoing monitoring</option>
            </select>
          </SchoolField>
          <SchoolField label="Due date"><input type="date" min={new Date().toLocaleDateString("en-CA")} className={schoolInputClass} value={followupDueDate} onChange={(event) => setFollowupDueDate(event.target.value)} /></SchoolField>
          <div className="md:col-span-2"><SchoolField label="Private follow-up notes"><textarea className={schoolTextareaClass} maxLength={2000} value={followupNotes} onChange={(event) => setFollowupNotes(event.target.value)} placeholder="Describe the support action and what should be checked." /></SchoolField></div>
          <div className="md:col-span-2"><SchoolPrimaryButton type="submit" disabled={!followupReportId || followupNotes.trim().length < 3}>Assign follow-up to homeroom teacher</SchoolPrimaryButton></div>
        </form>
        <div className="mt-5 space-y-3">
          {behaviorFollowups.length ? behaviorFollowups.map((followup) => (
            <div key={followup.id} className="rounded-md border border-slate-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-sm font-semibold text-slate-800">{memberName(followup.student_membership_id)} · {sectionLabel(followup.section_id)}</p><p className="mt-1 text-xs capitalize text-slate-500">{followup.follow_up_type.replace(/_/g, " ")} · Due {followup.due_date}</p></div>
                <SchoolStatus value={followup.status} />
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{followup.notes}</p>
              {followup.outcome && <p className="mt-2 rounded bg-slate-50 p-2 text-sm text-slate-600">Outcome: {followup.outcome}</p>}
              {["open", "in_progress"].includes(followup.status) && (
                <>
                  <textarea className={schoolTextareaClass + " mt-3"} maxLength={2000} value={behaviorFollowupOutcome[followup.id] || ""} onChange={(event) => setBehaviorFollowupOutcome((current) => ({ ...current, [followup.id]: event.target.value }))} placeholder="Record the outcome before completing this follow-up." />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {followup.status === "open" && <SchoolSecondaryButton onClick={() => void updateBehaviorFollowup(followup, "in_progress")}>Start follow-up</SchoolSecondaryButton>}
                    <SchoolPrimaryButton onClick={() => void updateBehaviorFollowup(followup, "completed")}>Complete with outcome</SchoolPrimaryButton>
                    <SchoolSecondaryButton onClick={() => void updateBehaviorFollowup(followup, "cancelled")}>Cancel</SchoolSecondaryButton>
                  </div>
                </>
              )}
            </div>
          )) : <SchoolEmptyState title="No support follow-ups" description="Approved reports in your homeroom sections can be assigned a private follow-up action here." />}
        </div>
      </SchoolPanel>
      <SchoolPanel title="Reports you submitted">
        {behaviorReports.filter((report) => report.reported_by_membership_id === activeMembership?.id).length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Class</th><th className="pb-2">Type</th><th className="pb-2">Severity</th><th className="pb-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{behaviorReports.filter((report) => report.reported_by_membership_id === activeMembership?.id).map((report) => <tr key={report.id}><td className="py-3 font-medium text-slate-800">{memberName(report.student_membership_id)}</td><td className="py-3 text-slate-600">{sectionLabel(report.section_id)}</td><td className="py-3 capitalize text-slate-600">{report.report_type}</td><td className="py-3 capitalize text-slate-600">{report.severity}</td><td className="py-3"><SchoolStatus value={report.status} /></td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No behavior reports" description="Your submitted reports will appear here." />}
      </SchoolPanel>
    </div>
  );

  const renderMessages = () => (
    <div className="space-y-5">
      <SchoolPageHeading title="Class and parent communication" description="Create a class thread or direct conversation with a student and their parent." />
      <SchoolPanel title="Start conversation">
        <form onSubmit={createConversation} className="grid gap-3 md:grid-cols-2">
          <SchoolField label="Class thread (optional)"><select className={schoolSelectClass} value={messageSectionId} onChange={(event) => setMessageSectionId(event.target.value)}><option value="">No class thread</option>{assignedSections.map((section) => <option key={section.id} value={section.id}>{sectionLabel(section.id)}</option>)}</select></SchoolField>
          {!messageSectionId && <>
            <SchoolField label="Student"><select className={schoolSelectClass} value={messageStudentId} onChange={(event) => setMessageStudentId(event.target.value)}><option value="">Choose student</option>{assignedStudents.map((student) => <option key={student.id} value={student.id}>{memberName(student.id)}</option>)}</select></SchoolField>
            <SchoolField label="Linked parent contacts"><select multiple className="min-h-24 w-full rounded-md border border-slate-200 bg-white p-2 text-sm" value={messageParticipants} onChange={(event) => setMessageParticipants(Array.from(event.target.selectedOptions).map((option) => option.value))}>{parentContacts.map((parent) => <option key={parent.parent_membership_id} value={parent.parent_membership_id}>{parent.parent_name}</option>)}</select></SchoolField>
          </>}
          <div className="md:col-span-2"><SchoolPrimaryButton type="submit"><Plus className="mr-2 h-4 w-4" />Create conversation</SchoolPrimaryButton></div>
        </form>
      </SchoolPanel>
      <div className="grid gap-4 xl:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.3fr)]">
        <SchoolPanel title="Conversations" description={Object.values(unreadCounts).reduce((total, count) => total + count, 0) + " unread messages"}>{conversations.length ? <div className="space-y-1">{conversations.map((conversation) => <button key={conversation.id} onClick={() => setSelectedConversationId(conversation.id)} className={["w-full rounded-md border px-3 py-2.5 text-left", selectedConversationId === conversation.id ? "border-blue-200 bg-blue-50" : "border-transparent hover:bg-slate-50"].join(" ")}><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-slate-800">{conversation.conversation_type === "class" ? "Class · " + sectionLabel(conversation.section_id) : memberName(conversation.student_membership_id)}</p>{Number(unreadCounts[conversation.id] || 0) > 0 && <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">{unreadCounts[conversation.id]}</span>}</div><p className="mt-1 text-xs text-slate-500">{conversation.subject_name || "School conversation"} · {conversation.last_message_at ? new Date(conversation.last_message_at).toLocaleString() : "No messages yet"}</p></button>)}</div> : <SchoolEmptyState title="No conversations" description="Create a class thread or direct conversation." />}</SchoolPanel>
        <SchoolPanel title="Messages">{selectedConversationId ? <><div className="max-h-[420px] space-y-3 overflow-y-auto">{messages.map((message) => <div key={message.id} className={["max-w-[85%] rounded-lg px-3 py-2 text-sm", message.sender_membership_id === activeMembership?.id ? "ml-auto bg-blue-600 text-white" : "bg-slate-100 text-slate-800"].join(" ")}><p>{message.body}</p><p className="mt-1 text-[10px] opacity-70">{memberName(message.sender_membership_id)} · {new Date(message.created_at).toLocaleString()}</p></div>)}</div><form onSubmit={sendMessage} className="mt-4 flex gap-2"><textarea className={schoolTextareaClass + " min-h-12 flex-1"} rows={2} maxLength={10000} value={messageDraft} onChange={(event) => setMessageDraft(event.target.value)} placeholder="Write a message…" /><SchoolPrimaryButton type="submit" disabled={messageSending || !messageDraft.trim()}><Send className="h-4 w-4" /></SchoolPrimaryButton></form></> : <SchoolEmptyState title="Select a conversation" description="Choose a conversation to read and reply." />}</SchoolPanel>
      </div>
    </div>
  );

  const renderTasks = () => {
    const openCount = tasks.filter((task) => ["open", "in_progress", "returned"].includes(task.status)).length;
    const submittedCount = tasks.filter((task) => task.status === "submitted").length;
    const verifiedCount = tasks.filter((task) => task.status === "verified").length;
    const overdueCount = tasks.filter((task) => task.due_date && task.due_date < new Date().toLocaleDateString("en-CA") && !["verified", "cancelled"].includes(task.status)).length;
    const eventLabels: Record<string, string> = { created: "Task assigned", started: "Work started", submitted: "Submitted for review", verified: "Verified by reviewer", returned: "Returned for correction", cancelled: "Task cancelled", response_updated: "Response updated" };
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Assigned tasks" description="Complete tasks assigned by your School Manager or School Admin, track review outcomes, and resubmit returned work." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SchoolMetric label="Open tasks" value={openCount} detail="Open, in progress or returned" icon={ClipboardList} />
          <SchoolMetric label="Awaiting review" value={submittedCount} detail="Submitted to the task assigner" icon={ClipboardCheck} />
          <SchoolMetric label="Verified" value={verifiedCount} detail="Completed and reviewed" icon={Check} />
          <SchoolMetric label="Overdue" value={overdueCount} detail="Past due and not yet closed" icon={CalendarDays} />
        </div>
        {taskEventsError && <p role="status" className="text-xs text-amber-700">{taskEventsError}</p>}
        <SchoolPanel title="Your task list" description="Task details are assigned by school leadership and cannot be changed from the teacher portal.">
          {tasks.length ? <div className="space-y-3">{tasks.map((task) => {
            const editable = ["open", "in_progress", "returned"].includes(task.status);
            const response = taskResponseById[task.id] ?? task.response ?? "";
            const history = taskEvents.filter((event) => event.task_id === task.id).slice(0, 5);
            return <div key={task.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-sm font-semibold text-slate-800">{task.title}</p><p className="mt-1 text-xs text-slate-500">{String(task.task_type || "follow_up").replace(/_/g, " ")} · {task.priority} priority · {task.due_date ? `Due ${task.due_date}` : "No due date"}</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{task.description || "No additional instructions."}</p></div><SchoolStatus value={task.status} /></div>
              {task.submitted_at && <p className="mt-2 text-xs text-slate-500">Last submitted {new Date(task.submitted_at).toLocaleString()}</p>}
              {editable ? <><textarea className={schoolTextareaClass + " mt-3"} rows={3} maxLength={4000} value={response} onChange={(event) => setTaskResponseById((current) => ({ ...current, [task.id]: event.target.value }))} placeholder="Describe the work completed or the response to this task (max 4,000 characters)." /><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-500">{response.length}/4000 characters</span><div className="flex flex-wrap gap-2"><SchoolSecondaryButton disabled={taskSubmittingId === task.id} onClick={() => void updateTask(task, "in_progress")}>{taskSubmittingId === task.id ? "Saving…" : "Save progress"}</SchoolSecondaryButton><SchoolPrimaryButton disabled={taskSubmittingId === task.id || response.trim().length < 3} onClick={() => void updateTask(task, "submitted")}>{taskSubmittingId === task.id ? "Submitting…" : "Submit for review"}</SchoolPrimaryButton></div></div></> : task.response && <div className="mt-3 rounded-md bg-slate-50 p-3"><p className="text-xs font-medium text-slate-500">Your submitted response</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{task.response}</p></div>}
              {history.length > 0 && <div className="mt-3 border-t border-slate-100 pt-3"><p className="text-xs font-semibold text-slate-600">Task history</p><ol className="mt-2 space-y-1">{history.map((event) => <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>{eventLabels[event.event_type] || "Task updated"}</span><time>{new Date(event.created_at).toLocaleString()}</time></li>)}</ol></div>}
            </div>;
          })}</div> : <SchoolEmptyState title="No assigned tasks" description="Tasks assigned to your active School Teacher membership will appear here." />}
        </SchoolPanel>
      </div>
    );
  };

  const renderProgress = () => {
    const studentsWithMarks = progressRows.filter((row) => row.approvedCount > 0).length;
    const totalApprovedMarks = progressRows.reduce((sum, row) => sum + row.approvedCount, 0);
    const totalHomeworkSubmissions = progressRows.reduce((sum, row) => sum + row.homeworkCount, 0);
    return (
      <div className="space-y-5">
        <SchoolPageHeading title="Student progress" description="Review approved assessment results and graded homework for students in your assigned sections. Scores include only assessments and homework available to your teacher membership." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <SchoolMetric label="Assigned students" value={progressRows.length} detail="Active students in your assigned sections" icon={School} />
          <SchoolMetric label="Approved marks" value={totalApprovedMarks} detail={`${studentsWithMarks} students have approved marks`} icon={ClipboardCheck} />
          <SchoolMetric label="Homework submissions" value={totalHomeworkSubmissions} detail="Submissions for homework you assigned" icon={ClipboardList} />
        </div>
        <SchoolPanel title="Assigned student register" description="These are teacher-scoped signals, not official report-card averages or school-wide rankings.">
          {progressRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="pb-2">Student</th><th className="pb-2">Class</th><th className="pb-2">Approved marks</th><th className="pb-2">Assessment average</th><th className="pb-2">Homework submitted</th><th className="pb-2">Graded homework average</th></tr></thead><tbody className="divide-y divide-slate-100">{progressRows.map(({ student, approvedCount, average, homeworkCount, gradedHomeworkCount, homeworkAverage }) => <tr key={student.id}><td className="py-3 font-medium text-slate-800">{memberName(student.id)}</td><td className="py-3 text-slate-600">{sectionLabel(student.section_id)}</td><td className="py-3 tabular-nums text-slate-600">{approvedCount}</td><td className="py-3 tabular-nums text-slate-600">{average}</td><td className="py-3 tabular-nums text-slate-600">{homeworkCount}</td><td className="py-3 tabular-nums text-slate-600">{gradedHomeworkCount ? `${homeworkAverage} · ${gradedHomeworkCount} graded` : "—"}</td></tr>)}</tbody></table></div> : <SchoolEmptyState title="No assigned students" description="Student progress appears after your active section assignments are configured." />}
        </SchoolPanel>
        <SchoolPanel title="My performance evaluations" description="Read-only feedback published to your own School Teacher membership. These records cannot be edited from this portal.">
          {evaluations.length ? <div className="space-y-3">{evaluations.map((evaluation) => <div key={evaluation.id} className="rounded-md border border-slate-100 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold capitalize text-slate-800">{String(evaluation.evaluation_type || "Evaluation").replace(/_/g, " ")}</p><p className="mt-1 text-xs text-slate-500">{evaluation.period_start || evaluation.period_end ? `${evaluation.period_start || "Start not set"} – ${evaluation.period_end || "End not set"}` : new Date(evaluation.created_at).toLocaleDateString()}</p></div><p className="text-sm font-semibold tabular-nums text-slate-700">{evaluation.rating}/5</p></div><p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{evaluation.notes}</p></div>)}</div> : <SchoolEmptyState title="No evaluations yet" description="Your School Manager's staff-performance evaluations and School Admin's academic-work reviews will appear here when published." />}
        </SchoolPanel>
      </div>
    );
  };

  let content: React.ReactNode;
  switch (page) {
    case "classes": content = renderClasses(); break;
    case "curriculum": content = <SchoolCurriculumWorkspace mode="teacher" schoolId={schoolId} years={[]} sections={sections} subjects={subjects} assignments={assignments} members={members} />; break;
    case "assessments": content = renderAssessments(); break;
    case "quizzes": content = renderQuizzes(); break;
    case "homework": content = renderHomework(); break;
    case "library": content = renderLibrary(); break;
    case "attendance": content = renderAttendance(); break;
    case "behavior": content = renderBehavior(); break;
    case "messages": content = renderMessages(); break;
    case "tasks": content = renderTasks(); break;
    case "my_leave": content = activeMembership?.id && schoolId ? <><SchoolPageHeading title="My Leave" description="Submit leave requests and follow their review status." /><SchoolStaffLeaveWorkspace schoolId={schoolId} membershipId={activeMembership.id} /></> : renderOverview(); break;
    case "progress": content = renderProgress(); break;
    default: content = renderOverview();
  }

  return (
    <SchoolPortalShell role="teacher" title="Teacher Portal" navItems={navItems} activeItem={page} onNavigate={setPage} headerActions={<SchoolLeadershipShortcut />}>
      {loading && <div className="mb-4 text-xs text-slate-500">Refreshing assigned school records…</div>}
      {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"><span>{loadError}</span><SchoolSecondaryButton onClick={() => void load()}>Try again</SchoolSecondaryButton></div>}
      {content}
    </SchoolPortalShell>
  );
}

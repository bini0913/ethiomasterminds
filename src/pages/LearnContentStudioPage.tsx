import { cloneElement, isValidElement, useCallback, useEffect, useId, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { FormEvent, ReactElement, ReactNode } from "react";
import { ArrowLeft, BookOpen, CalendarDays, CheckCircle2, Clock3, FileText, GraduationCap, Layers3, Loader2, Plus, RefreshCw, Search, ShieldCheck, SlidersHorizontal, Upload, UserRound, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/context/UserContext";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import LessonBlockBuilder from "@/components/learn/LessonBlockBuilder";
import LessonStudentPreview from "@/components/learn/LessonStudentPreview";
import { parseLessonImportFile } from "@/lib/learnLessonImport";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ContentType = "curriculum" | "unit" | "topic" | "lesson";
type StudioTab = "overview" | "curricula" | "units" | "topics" | "lessons" | "reviews" | "history";
type ContentRow = Record<string, any> & { id: string; status: string; version: number; created_by?: string | null };

const TABLES: Record<ContentType, string> = {
  curriculum: "learn_curricula",
  unit: "learn_units",
  topic: "learn_topics",
  lesson: "learn_lessons",
};
const TYPE_BY_TAB = { curricula: "curriculum", units: "unit", topics: "topic", lessons: "lesson" } as const;
const LABELS: Record<ContentType, string> = {
  curriculum: "Curriculum",
  unit: "Unit",
  topic: "Topic",
  lesson: "Lesson",
};
const STATUS_STYLES: Record<string, string> = {
  draft: "secondary",
  in_review: "outline",
  approved: "default",
  published: "default",
  archived: "secondary",
};

const blankForm = (type: ContentType): Record<string, string> => {
  if (type === "curriculum") return { code: "", name: "", region: "", academic_year_label: "", grade_levels: "9, 10, 11, 12" };
  if (type === "unit") return { curriculum_id: "", grade_level: "9", subject: "", unit_code: "", title: "", description: "", sequence_number: "1", learning_objectives: "", source_title: "", source_reference: "", source_url: "" };
  if (type === "topic") return { unit_id: "", title: "", description: "", sequence_number: "1", source_reference: "" };
  return { topic_id: "", title: "", sequence_number: "1", learning_objectives: "", estimated_minutes: "15", source_reference: "", body: JSON.stringify({ blocks: [] }, null, 2) };
};

const toLines = (value: unknown) => Array.isArray(value) ? value.join("\n") : "";
const fromLines = (value: string) => value.split("\n").map((item) => item.trim()).filter(Boolean);
const normaliseLookup = (value: unknown) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const normaliseUnitCode = (value: unknown) => {
  const normalised = normaliseLookup(value);
  return normalised.startsWith("unit") ? `u${normalised.slice(4)}` : normalised;
};
const safeHttpUrl = (value: string) => {
  if (!value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

export default function LearnContentStudioPage() {
  const { user } = useUser();
  const role = user?.role;
  const isAdmin = role === "admin" || role === "super_admin" || role === "extreme_admin";
  const isTeacher = role === "teacher";
  const canAuthor = isAdmin || isTeacher;
  const [tab, setTab] = useState<StudioTab>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [curricula, setCurricula] = useState<ContentRow[]>([]);
  const [units, setUnits] = useState<ContentRow[]>([]);
  const [topics, setTopics] = useState<ContentRow[]>([]);
  const [lessons, setLessons] = useState<ContentRow[]>([]);
  const [reviews, setReviews] = useState<ContentRow[]>([]);
  const [revisions, setRevisions] = useState<ContentRow[]>([]);
  const [editorType, setEditorType] = useState<ContentType>("unit");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingVersion, setEditingVersion] = useState<number | null>(null);
  const [reviewPreview, setReviewPreview] = useState<{ type: ContentType; row: ContentRow } | null>(null);
  const [reviewDecision, setReviewDecision] = useState<{ type: ContentType; row: ContentRow; decision: "approved" | "needs_revision" | "rejected" } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ kind: "revision" | "archive"; type: ContentType; row: ContentRow } | null>(null);
  const [savingPendingAction, setSavingPendingAction] = useState(false);
  const [form, setForm] = useState<Record<string, string>>(blankForm("unit"));
  const [editorOpen, setEditorOpen] = useState(false);
  const [contentSearch, setContentSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const db = supabase as any;
    const [c, u, t, l, r, v] = await Promise.all([
      db.from("learn_curricula").select("*").order("name"),
      db.from("learn_units").select("*").order("grade_level").order("subject").order("sequence_number"),
      db.from("learn_topics").select("*").order("sequence_number"),
      db.from("learn_lessons").select("*").order("sequence_number"),
      db.from("learn_content_reviews").select("*").order("created_at", { ascending: false }).limit(300),
      db.from("learn_content_revisions").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    const failed = [c, u, t, l, r, v].find((result) => result.error);
    if (failed?.error) {
      setError(failed.error.message || "The Content Studio could not load.");
    } else {
      setCurricula((c.data || []) as ContentRow[]);
      setUnits((u.data || []) as ContentRow[]);
      setTopics((t.data || []) as ContentRow[]);
      setLessons((l.data || []) as ContentRow[]);
      setReviews((r.data || []) as ContentRow[]);
      setRevisions((v.data || []) as ContentRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const allItems = useMemo(() => ([
    ...curricula.map((row) => ({ ...row, entity_type: "curriculum" as const })),
    ...units.map((row) => ({ ...row, entity_type: "unit" as const })),
    ...topics.map((row) => ({ ...row, entity_type: "topic" as const })),
    ...lessons.map((row) => ({ ...row, entity_type: "lesson" as const })),
  ] as Array<ContentRow & { entity_type: ContentType }>), [curricula, units, topics, lessons]);

  const inReview = allItems.filter((item) => item.status === "in_review");
  const adminLessonQueue = lessons.filter((item) => item.status === "in_review");
  const readyToPublishLessons = lessons.filter((item) => item.status === "approved");
  const teacherCurriculumQueue = inReview.filter((item) =>
    item.entity_type !== "lesson" && item.created_by !== user?.id
  );

  const resetEditor = (type = editorType, open = true) => {
    setEditorType(type);
    setEditingId(null);
    setEditingVersion(null);
    setForm(blankForm(type));
    setContentSearch("");
    setStatusFilter("all");
    setEditorOpen(open);
  };

  const handleImportFile = async (file: File) => {
    setImporting(true);
    try {
      const imported = await parseLessonImportFile(file);
      const matchingTopics = imported.topicTitle
        ? topics.filter((topic) => {
            const parentUnit = units.find((unit) => unit.id === topic.unit_id);
            const parentCurriculum = parentUnit && curricula.find((curriculum) => curriculum.id === parentUnit.curriculum_id);
            if (!parentUnit || parentCurriculum?.status !== "published" || parentUnit.status === "archived" || topic.status === "archived") return false;
            if (!isAdmin && !(topic.status === "published" || (topic.created_by === user?.id && ["draft", "in_review"].includes(topic.status)))) return false;
            if (imported.gradeLevel && Number(parentUnit.grade_level) !== imported.gradeLevel) return false;
            if (imported.subject && normaliseLookup(parentUnit.subject) !== normaliseLookup(imported.subject)) return false;
            if (imported.unitCode && normaliseUnitCode(parentUnit.unit_code) !== normaliseUnitCode(imported.unitCode)) return false;
            if (imported.unitTitle && normaliseLookup(parentUnit.title) !== normaliseLookup(imported.unitTitle)) return false;
            return normaliseLookup(topic.title) === normaliseLookup(imported.topicTitle);
          })
        : [];
      const matchedTopic = matchingTopics.length === 1 ? matchingTopics[0] : undefined;
      setEditorType("lesson");
      setEditingId(null);
      setEditingVersion(null);
      setForm({
        ...blankForm("lesson"),
        topic_id: matchedTopic?.id || "",
        title: imported.title,
        sequence_number: String(imported.sequenceNumber),
        learning_objectives: imported.learningObjectives.join("\\n"),
        estimated_minutes: String(imported.estimatedMinutes),
        source_reference: imported.sourceReference,
        body: JSON.stringify({ blocks: imported.blocks }, null, 2),
      });
      setTab("lessons");
      setEditorOpen(true);
      setImportDialogOpen(false);
      toast.success(matchedTopic
        ? "Lesson imported and matched to " + matchedTopic.title + ". Review it before saving."
        : "Lesson imported. Confirm its parent topic and complete any missing fields before saving.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The lesson file could not be imported.");
    } finally {
      setImporting(false);
    }
  };

  const editItem = (type: ContentType, row: ContentRow) => {
    if (type === "lesson" && row.status === "in_review") {
      toast.info("Submitted lessons are read-only during Admin review. Reject with feedback to return the lesson to its author.");
      return;
    }
    if (row.status === "published" || row.status === "approved" || row.status === "archived") {
      toast.info("Published and approved content is locked here. Create a reviewed revision before changing live content.");
      return;
    }
    setEditorType(type);
    setEditorOpen(true);
    setEditingId(row.id);
    setEditingVersion(row.version);
    if (type === "curriculum") {
      setForm({ code: row.code || "", name: row.name || "", region: row.region || "", academic_year_label: row.academic_year_label || "", grade_levels: (row.grade_levels || []).join(", ") });
    } else if (type === "unit") {
      setForm({ curriculum_id: row.curriculum_id, grade_level: String(row.grade_level), subject: row.subject, unit_code: row.unit_code, title: row.title, description: row.description || "", sequence_number: String(row.sequence_number), learning_objectives: toLines(row.learning_objectives), source_title: row.source_title || "", source_reference: row.source_reference || "", source_url: row.source_url || "" });
    } else if (type === "topic") {
      setForm({ unit_id: row.unit_id, title: row.title, description: row.description || "", sequence_number: String(row.sequence_number), source_reference: row.source_reference || "" });
    } else {
      const content = row.content && typeof row.content === "object" ? row.content : {};
      setForm({ topic_id: row.topic_id, title: row.title, sequence_number: String(row.sequence_number), learning_objectives: toLines(row.learning_objectives), estimated_minutes: String(row.estimated_minutes || 15), source_reference: row.source_reference || "", body: JSON.stringify(content.schemaVersion === 2 && Array.isArray(content.blocks) ? { blocks: content.blocks } : { blocks: [{ type: "markdown", body: typeof content.body === "string" ? content.body : "" }] }, null, 2) });
    }
    setTab(type === "curriculum" ? "curricula" : type === "unit" ? "units" : type === "topic" ? "topics" : "lessons");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canAuthor) return;
    const db = supabase as any;
    let payload: Record<string, any>;
    if (editorType === "curriculum") {
      if (!isAdmin) return;
      const gradeLevels = form.grade_levels.split(",").map((value) => Number(value.trim())).filter((value) => [9, 10, 11, 12].includes(value));
      if (!form.code.trim() || !form.name.trim() || !gradeLevels.length) { toast.error("Enter a curriculum code, name and at least one grade."); return; }
      payload = { code: form.code.trim().toLowerCase(), name: form.name.trim(), region: form.region.trim() || null, academic_year_label: form.academic_year_label.trim() || null, grade_levels: [...new Set(gradeLevels)] };
    } else if (editorType === "unit") {
      if (!form.curriculum_id || !form.subject.trim() || !form.unit_code.trim() || !form.title.trim() || !form.source_title.trim() || !form.source_reference.trim() || !fromLines(form.learning_objectives).length) { toast.error("Complete the curriculum, subject, unit code, title, textbook source and at least one learning objective."); return; }
      const sourceUrl = safeHttpUrl(form.source_url);
      if (form.source_url.trim() && !sourceUrl) { toast.error("Source URL must be a valid HTTP or HTTPS link."); return; }
      payload = { curriculum_id: form.curriculum_id, grade_level: Number(form.grade_level), subject: form.subject.trim(), unit_code: form.unit_code.trim(), title: form.title.trim(), description: form.description.trim(), sequence_number: Number(form.sequence_number), learning_objectives: fromLines(form.learning_objectives), source_title: form.source_title.trim(), source_reference: form.source_reference.trim(), source_url: sourceUrl };
    } else if (editorType === "topic") {
      if (!form.unit_id || !form.title.trim() || !form.source_reference.trim()) { toast.error("Choose a unit and provide a topic title and source reference."); return; }
      payload = { unit_id: form.unit_id, title: form.title.trim(), description: form.description.trim(), sequence_number: Number(form.sequence_number), source_reference: form.source_reference.trim() };
    } else {
      if (!form.topic_id || !form.title.trim() || !form.source_reference.trim() || !form.body.trim() || !fromLines(form.learning_objectives).length) { toast.error("Choose a topic and provide a lesson title, source reference, at least one learning objective and lesson content."); return; }
      let lessonBlocks: unknown;
      try {
        const parsed = JSON.parse(form.body);
        if (!parsed || !Array.isArray(parsed.blocks) || parsed.blocks.length === 0) throw new Error("Add at least one lesson block.");
        lessonBlocks = parsed.blocks;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Lesson blocks must be valid JSON with a blocks array.");
        return;
      }
      payload = { topic_id: form.topic_id, title: form.title.trim(), sequence_number: Number(form.sequence_number), learning_objectives: fromLines(form.learning_objectives), estimated_minutes: Number(form.estimated_minutes) || 15, source_reference: form.source_reference.trim(), content: { schemaVersion: 2, format: "blocks", blocks: lessonBlocks } };
    }

    setSaving(true);
    const table = TABLES[editorType];
    const result = editingId
      ? await db.from(table).update(payload).eq("id", editingId).eq("version", editingVersion).select("id").maybeSingle()
      : await db.from(table).insert({ ...payload, status: "draft" }).select("id").single();
    setSaving(false);
    if (result.error) { toast.error(result.error.message); return; }
    if (!result.data) { toast.error("This content changed or is no longer editable. Refresh the Studio and reopen the latest version."); return; }
    toast.success(editingId ? "Draft updated and a new version recorded." : LABELS[editorType] + " draft created.");
    resetEditor(editorType);
    await load();
  };

  const setStatus = async (type: ContentType, row: ContentRow, status: string): Promise<boolean> => {
    const db = supabase as any;
    const { data: updated, error: updateError } = await db.from(TABLES[type]).update({ status }).eq("id", row.id).eq("version", row.version).select("id").maybeSingle();
    if (updateError) { toast.error(updateError.message); return false; }
    if (!updated) { toast.error("This item changed in another session. Refresh the Studio before changing its status."); return false; }
    toast.success(LABELS[type] + " moved to " + status.replace("_", " ") + ".");
    await load();
    return true;
  };

  const createRevision = async (type: ContentType, row: ContentRow): Promise<boolean> => {
    if (!isAdmin) return false;
    const db = supabase as any;
    const { data: revised, error: revisionError } = await db.from(TABLES[type]).update({ status: "draft" }).eq("id", row.id).eq("version", row.version).select("id").maybeSingle();
    if (revisionError) { toast.error(revisionError.message); return false; }
    if (!revised) { toast.error("This item changed in another session. Refresh the Studio before creating a revision."); return false; }
    toast.success("A new draft version is ready. The currently published version remains available to students.");
    await load();
    editItem(type, { ...row, status: "draft", version: row.version + 1 });
    return true;
  };

  const confirmPendingAction = async () => {
    if (!pendingAction || savingPendingAction) return;
    setSavingPendingAction(true);
    const succeeded = pendingAction.kind === "revision"
      ? await createRevision(pendingAction.type, pendingAction.row)
      : await setStatus(pendingAction.type, pendingAction.row, "archived");
    setSavingPendingAction(false);
    if (succeeded) setPendingAction(null);
  };

  const verifyUnitSource = async (row: ContentRow) => {
    const db = supabase as any;
    const { data: updated, error: updateError } = await db.from(TABLES.unit).update({ source_verification: "verified" }).eq("id", row.id).eq("version", row.version).select("id").maybeSingle();
    if (updateError) { toast.error(updateError.message); return; }
    if (!updated) { toast.error("This unit changed in another session. Refresh the Studio before verifying its source."); return; }
    toast.success("Source verified. This creates a new recorded content version.");
    await load();
  };

  const openReviewDecision = (type: ContentType, row: ContentRow, decision: "approved" | "needs_revision" | "rejected") => {
    const canReview = type === "lesson" ? isAdmin : isTeacher;
    if (!canReview || (!isAdmin && row.created_by === user?.id)) {
      toast.error(type === "lesson" ? "Only an administrator can approve or reject lessons." : "A different teacher must review this content.");
      return;
    }
    setReviewNote("");
    setReviewDecision({ type, row, decision });
  };

  const submitReview = async () => {
    if (!reviewDecision || !user?.id) return;
    const { type, row, decision } = reviewDecision;
    const canReview = type === "lesson" ? isAdmin : isTeacher;
    if (!canReview || (!isAdmin && row.created_by === user.id)) return;
    if (decision !== "approved" && !reviewNote.trim()) {
      toast.error("A review note is required for requested changes or rejection.");
      return;
    }
    setSavingReview(true);
    const db = supabase as any;
    const { error: reviewError } = await db.from("learn_content_reviews").insert({
      entity_type: type, entity_id: row.id, reviewed_version: row.version,
      decision, review_note: reviewNote.trim(), reviewer_id: user.id,
    });
    setSavingReview(false);
    if (reviewError) { toast.error(reviewError.message); return; }
    toast.success("Decision recorded for version " + row.version + ".");
    setReviewDecision(null);
    setReviewNote("");
    await load();
  };

  const reviewForVersion = (type: ContentType, row: ContentRow) => reviews.find((review) =>
    review.entity_type === type && review.entity_id === row.id && review.reviewed_version === (row.status === "approved" || row.status === "published" ? row.version - 1 : row.version) && review.decision === "approved"
  );

  const latestReviewNoteFor = (type: ContentType, row: ContentRow) => reviews
    .filter((review) => review.entity_type === type && review.entity_id === row.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]?.review_note || "";

  const contentContextFor = (type: ContentType, row: ContentRow) => {
    if (type === "curriculum") {
      return Array.isArray(row.grade_levels) ? `Grades ${row.grade_levels.join(", ")}` : "Curriculum";
    }
    const unit = type === "unit"
      ? row
      : units.find((item) => item.id === (type === "topic" ? row.unit_id : topics.find((topic) => topic.id === row.topic_id)?.unit_id));
    const topic = type === "topic" ? row : type === "lesson" ? topics.find((item) => item.id === row.topic_id) : undefined;
    const curriculum = unit ? curricula.find((item) => item.id === unit.curriculum_id) : undefined;
    const details = [
      unit?.grade_level ? `Grade ${unit.grade_level}` : "",
      unit?.subject || "",
      unit?.unit_code ? `Unit ${unit.unit_code}` : "",
      topic?.title || "",
      curriculum?.name || "",
    ].filter(Boolean);
    return details.join(" · ") || LABELS[type];
  };

  const formatDate = (value?: string) => value
    ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
    : "Date unavailable";

  const renderStatusActions = (type: ContentType, row: ContentRow) => {
    const currentApproval = reviewForVersion(type, row);
    return <div className="flex flex-wrap gap-2">
      {row.status === "in_review" && (isAdmin || (isTeacher && type !== "lesson" && row.created_by !== user?.id)) && <Button size="sm" variant="outline" onClick={() => setReviewPreview({ type, row })}><BookOpen className="mr-1 h-4 w-4"/>Preview content</Button>}
      {isTeacher && type !== "lesson" && row.status === "in_review" && row.created_by !== user?.id && <>
        <Button size="sm" onClick={() => openReviewDecision(type, row, "approved")}><CheckCircle2 className="mr-1 h-4 w-4"/>Approve review</Button>
        <Button size="sm" variant="outline" onClick={() => openReviewDecision(type, row, "needs_revision")}><RefreshCw className="mr-1 h-4 w-4"/>Request revision</Button>
        <Button size="sm" variant="destructive" onClick={() => openReviewDecision(type, row, "rejected")}><XCircle className="mr-1 h-4 w-4"/>Reject</Button>
      </>}
      {isAdmin && type === "lesson" && row.status === "in_review" && row.created_by && <>
        <Button size="sm" onClick={() => openReviewDecision(type, row, "approved")}><CheckCircle2 className="mr-1 h-4 w-4"/>Approve lesson</Button>
        <Button size="sm" variant="destructive" onClick={() => openReviewDecision(type, row, "rejected")}><XCircle className="mr-1 h-4 w-4"/>Reject lesson</Button>
      </>}
      {isAdmin && type === "lesson" && row.status === "in_review" && !row.created_by && <p className="w-full rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs leading-5 text-muted-foreground">This lesson needs a teacher author assigned before Admin can approve or reject it.</p>}
      {isAdmin && type !== "lesson" && row.status === "draft" && <Button size="sm" variant="outline" onClick={() => void setStatus(type, row, "in_review")}>Submit for review</Button>}
      {isTeacher && row.status === "draft" && row.created_by === user?.id && <Button size="sm" variant="outline" onClick={() => void setStatus(type, row, "in_review")}>Submit to Admin</Button>}
      {isAdmin && type === "unit" && (row.status === "draft" || row.status === "in_review") && row.source_verification !== "verified" && row.source_title && row.source_reference && <Button size="sm" variant="outline" onClick={() => void verifyUnitSource(row)}><ShieldCheck className="mr-1 h-4 w-4"/>Verify source</Button>}
      {isAdmin && type !== "lesson" && row.status === "in_review" && currentApproval && (type !== "unit" || row.source_verification === "verified") && <Button size="sm" onClick={() => void setStatus(type, row, "approved")}>Mark approved</Button>}
      {isAdmin && type === "unit" && row.status === "in_review" && currentApproval && row.source_verification !== "verified" && <p className="w-full text-xs text-warning">Verify the textbook source first. The teacher must then review the updated version.</p>}
      {isAdmin && row.status === "approved" && <Button size="sm" onClick={() => void setStatus(type, row, "published")}>Publish</Button>}
      {(row.status === "draft" || (isAdmin && type !== "lesson" && row.status === "in_review")) && (isAdmin || row.created_by === user?.id) && <Button size="sm" variant="ghost" onClick={() => editItem(type, row)}>Edit draft</Button>}
      {isAdmin && (row.status === "published" || row.status === "approved") && <Button size="sm" variant="outline" onClick={() => setPendingAction({ kind: "revision", type, row })}>Create new version</Button>}
      {isAdmin && row.status !== "archived" && <Button size="sm" variant="ghost" onClick={() => setPendingAction({ kind: "archive", type, row })}>Archive</Button>}
    </div>;
  };

  const itemsFor = (type: ContentType) => type === "curriculum" ? curricula : type === "unit" ? units : type === "topic" ? topics : isTeacher ? lessons.filter((lesson) => lesson.created_by === user?.id) : lessons;
  const tabs: { id: StudioTab; label: string }[] = isAdmin ? [
    { id: "overview", label: "Overview" },
    { id: "curricula", label: "Curricula" }, { id: "units", label: "Units" },
    { id: "topics", label: "Topics" }, { id: "lessons", label: "Lessons" },
    { id: "reviews", label: "Review queue" }, { id: "history", label: "Version history" },
  ] : [
    { id: "overview", label: "Overview" },
    { id: "lessons", label: "My lessons" },
    { id: "reviews", label: "Review queue" },
  ];
  const activeContentType: ContentType | null =
    tab === "curricula" ? "curriculum" : tab === "units" ? "unit" : tab === "topics" ? "topic" : tab === "lessons" ? "lesson" : null;
  const rawContentItems = activeContentType ? itemsFor(activeContentType) : [];
  const visibleContentItems = activeContentType ? rawContentItems.filter((row) => {
    const matchesStatus = statusFilter === "all" || row.status === statusFilter;
    const context = contentContextFor(activeContentType, row).toLowerCase();
    const title = String(row.title || row.name || row.code || "").toLowerCase();
    return matchesStatus && (!contentSearch.trim() || title.includes(contentSearch.toLowerCase()) || context.includes(contentSearch.toLowerCase()));
  }) : [];
  const dashboardReviews = isAdmin ? adminLessonQueue : reviews.filter((item) =>
    lessons.some((lesson) => lesson.id === item.entity_id && lesson.created_by === user?.id)
  );

  if (loading) return <div className="flex min-h-[55vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin"/>Loading Content Studio…</div>;

  return <div className="learn-content-studio mx-auto min-w-0 max-w-7xl space-y-6 pb-10">
    <header className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Master Minds · Learn</span>
            <span className="h-1 w-1 rounded-full bg-muted-foreground" />
            <Badge variant="outline" className="rounded-full">{isAdmin ? "Admin workspace" : "Teacher workspace"}</Badge>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Content Studio</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {isAdmin
              ? "A focused control room for lesson quality, approval decisions and publication."
              : "Build clear, engaging lessons and send finished drafts to Admin for approval."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="mr-2 h-4 w-4" />Refresh
          </Button>
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />Import lesson file
          </Button>
          <Button onClick={() => { resetEditor("lesson"); setTab("lessons"); }}>
            <Plus className="mr-2 h-4 w-4" />Create lesson
          </Button>
        </div>
      </div>
    </header>
    {error && <Card className="border-destructive/40"><CardContent className="flex items-start gap-3 p-4 text-sm text-destructive"><XCircle className="mt-0.5 h-4 w-4 shrink-0"/><span>{error}</span><Button size="sm" variant="outline" className="ml-auto" onClick={() => void load()}>Retry</Button></CardContent></Card>}
    <nav className="learn-studio-tabs flex min-w-0 flex-wrap items-center gap-1 rounded-2xl border border-border bg-muted/50 p-1.5" aria-label="Content Studio sections">
      {tabs.filter((item) => item.id !== "curricula" || isAdmin).filter((item) => item.id !== "history" || isAdmin || revisions.length > 0).map((item) => {
        const active = tab === item.id;
        const queueCount = item.id === "reviews" ? (isAdmin ? adminLessonQueue.length + readyToPublishLessons.length : teacherCurriculumQueue.length) : 0;
        return <Button
          key={item.id}
          aria-label={item.label}
          aria-current={active ? "page" : undefined}
          size="sm"
          variant={active ? "secondary" : "ghost"}
          className={active ? "border border-border bg-background shadow-sm" : "text-muted-foreground"}
          onClick={() => {
            setTab(item.id);
            setContentSearch("");
            setStatusFilter("all");
            if (item.id in TYPE_BY_TAB) resetEditor(TYPE_BY_TAB[item.id as keyof typeof TYPE_BY_TAB], true);
            else setEditorOpen(false);
          }}
        >
          {item.label}
          {queueCount > 0 && <span aria-hidden="true" className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-foreground">{queueCount}</span>}
        </Button>;
      })}
    </nav>

    {tab === "overview" && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(isAdmin ? [
          { label: "Awaiting decision", value: adminLessonQueue.length, detail: "Teacher submissions", icon: Clock3, target: "reviews" as StudioTab, status: undefined },
          { label: "Ready to publish", value: readyToPublishLessons.length, detail: "Approved lessons", icon: BookOpen, target: "reviews" as StudioTab, status: undefined },
          { label: "Published", value: lessons.filter((item) => item.status === "published").length, detail: "Visible to students", icon: CheckCircle2, target: "lessons" as StudioTab, status: "published" },
          { label: "Draft lessons", value: lessons.filter((item) => item.status === "draft").length, detail: "Not yet submitted", icon: FileText, target: "lessons" as StudioTab, status: "draft" },
        ] : [
          { label: "My drafts", value: lessons.filter((item) => item.created_by === user?.id && item.status === "draft").length, detail: "Ready when you are", icon: FileText, target: "lessons" as StudioTab, status: "draft" },
          { label: "Awaiting Admin", value: lessons.filter((item) => item.created_by === user?.id && item.status === "in_review").length, detail: "Submitted for a decision", icon: Clock3, target: "lessons" as StudioTab, status: "in_review" },
          { label: "Published lessons", value: lessons.filter((item) => item.created_by === user?.id && item.status === "published").length, detail: "Live for students", icon: CheckCircle2, target: "lessons" as StudioTab, status: "published" },
        ]).map((metric) => <button key={metric.label} type="button" onClick={() => { setTab(metric.target); if (metric.target === "lessons") { resetEditor("lesson", false); setStatusFilter(metric.status || "all"); } }} className="text-left">
          <Card className="h-full transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
            <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted-foreground">{metric.label}</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{metric.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{metric.detail}</p>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><metric.icon className="h-5 w-5"/></span>
            </CardContent>
          </Card>
        </button>)}
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.85fr)]">
        <Card className="overflow-hidden border-primary/20">
          <CardContent className="flex flex-col gap-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <Badge variant="outline" className="mb-3">{isAdmin ? "Priority workspace" : "Your next step"}</Badge>
              <h2 className="text-xl font-bold tracking-tight">
                {isAdmin
                  ? adminLessonQueue.length > 0 ? "Review new lesson submissions" : readyToPublishLessons.length > 0 ? "Approved lessons are ready to publish" : "Your approval queue is clear"
                  : lessons.some((item) => item.created_by === user?.id && item.status === "draft") ? "Continue building your lessons" : lessons.some((item) => item.created_by === user?.id && item.status === "in_review") ? "Your lessons are with Admin" : "Start with your first lesson"}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                {isAdmin
                  ? adminLessonQueue.length > 0
                    ? `${adminLessonQueue.length} lesson${adminLessonQueue.length === 1 ? "" : "s"} need an Admin decision. Check the lesson context and preview before approving or rejecting.`
                    : readyToPublishLessons.length > 0
                      ? `${readyToPublishLessons.length} approved lesson${readyToPublishLessons.length === 1 ? " is" : "s are"} waiting for publication.`
                      : "New teacher submissions will appear here. Published lessons remain separate from drafts and pending decisions."
                  : "Save a draft as you work. When it is ready, submit it to Admin. Students only see the approved published version."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {isAdmin
                ? <Button onClick={() => setTab(adminLessonQueue.length || readyToPublishLessons.length ? "reviews" : "lessons")}>{adminLessonQueue.length ? "Open approval queue" : readyToPublishLessons.length ? "Publish approved lessons" : "Open lesson library"}<ArrowLeft className="ml-2 h-4 w-4 rotate-180"/></Button>
                : <Button onClick={() => {
                    const draft = lessons.find((item) => item.created_by === user?.id && item.status === "draft");
                    if (draft) editItem("lesson", draft);
                    else { resetEditor("lesson"); setTab("lessons"); }
                  }}>{lessons.some((item) => item.created_by === user?.id && item.status === "draft") ? "Continue a draft" : "Create lesson"}<Plus className="ml-2 h-4 w-4"/></Button>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base">The publishing journey</CardTitle><CardDescription>One clear path from authoring to students.</CardDescription></CardHeader>
          <CardContent>
            <ol className="space-y-3">
              {(isAdmin
                ? [{ title: "Teacher submits", detail: "A version enters your queue." }, { title: "Admin reviews", detail: "Preview, approve or reject." }, { title: "Admin publishes", detail: "Approved content goes live." }, { title: "Students learn", detail: "Only published content appears." }]
                : [{ title: "Create lesson", detail: "Choose a topic and learning goals." }, { title: "Save draft", detail: "Build and preview the lesson." }, { title: "Submit to Admin", detail: "Your submitted version is locked." }, { title: "Published", detail: "Students can then access it." }]
              ).map((step, index) => <li key={step.title} className="flex items-start gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                <div className="min-w-0"><p className="text-sm font-semibold">{step.title}</p><p className="text-xs leading-5 text-muted-foreground">{step.detail}</p></div>
              </li>)}
            </ol>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div><CardTitle>{isAdmin ? "Recent lesson submissions" : "My recent lessons"}</CardTitle><CardDescription className="mt-1">{isAdmin ? "Newest work from lesson authors." : "Your latest drafts and submissions."}</CardDescription></div>
            <Button size="sm" variant="ghost" onClick={() => setTab(isAdmin ? "reviews" : "lessons")}>View all<ArrowLeft className="ml-1 h-4 w-4 rotate-180"/></Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {(isAdmin ? lessons.filter((item) => item.status === "in_review") : lessons.filter((item) => item.created_by === user?.id)).slice(0, 5).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 p-3">
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.title || "Untitled lesson"}</p><p className="mt-1 text-xs text-muted-foreground">{contentContextFor("lesson", item)}</p><p className="mt-1 text-xs text-muted-foreground">Updated {formatDate(item.updated_at || item.created_at)}</p></div>
              <StatusPill status={item.status}/>
            </div>)}
            {(isAdmin ? adminLessonQueue.length : lessons.filter((item) => item.created_by === user?.id).length) === 0 && <div className="rounded-xl border border-dashed p-6 text-center"><p className="text-sm font-semibold">Nothing here yet</p><p className="mt-1 text-xs text-muted-foreground">{isAdmin ? "New lesson submissions will appear here." : "Your lesson drafts and progress will appear here."}</p></div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{isAdmin ? "Ready to publish" : "Latest Admin feedback"}</CardTitle><CardDescription>{isAdmin ? "Approved lessons awaiting the final publish action." : "Decisions and guidance on your submitted lessons."}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {isAdmin
              ? readyToPublishLessons.slice(0, 5).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 p-3"><div className="min-w-0"><p className="text-sm font-semibold">{item.title || "Untitled lesson"}</p><p className="mt-1 text-xs text-muted-foreground">{contentContextFor("lesson", item)}</p></div><StatusPill status={item.status}/></div>)
              : dashboardReviews.slice(0, 5).map((item) => <div key={item.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/70 p-3"><div className="min-w-0"><p className="text-sm font-semibold">{item.review_note || "Admin decision recorded"}</p><p className="mt-1 text-xs text-muted-foreground">Version {item.reviewed_version} · {formatDate(item.created_at)}</p></div><Badge variant={item.decision === "approved" ? "default" : "outline"}>{String(item.decision || "reviewed").replace("_", " ")}</Badge></div>)}
            {(isAdmin ? readyToPublishLessons.length : dashboardReviews.length) === 0 && <div className="rounded-xl border border-dashed p-6 text-center"><p className="text-sm font-semibold">{isAdmin ? "No lessons waiting to publish" : "No Admin feedback yet"}</p><p className="mt-1 text-xs text-muted-foreground">{isAdmin ? "Approved lessons will appear here." : "Admin decisions and revision notes will appear here."}</p></div>}
          </CardContent>
        </Card>
      </section>
    </>}
    {activeContentType && <>
      <div className={`learn-studio-workspace grid min-w-0 items-start gap-5 ${editorOpen ? "xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" : "grid-cols-1"}`}>
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary"><Layers3 className="h-3.5 w-3.5"/>{isTeacher ? "Author workspace" : "Content library"}</div>
                <CardTitle>{activeContentType === "lesson" && isTeacher ? "My lessons" : `${LABELS[activeContentType]} library`}</CardTitle>
                <CardDescription className="mt-1">{activeContentType === "lesson" ? isTeacher ? "Manage your drafts, track Admin decisions and find published lessons you authored." : "Search every lesson and review its place in the curriculum." : "Browse and manage the curriculum structure at each level."}</CardDescription>
              </div>
              <Button onClick={() => resetEditor(activeContentType)}><Plus className="mr-2 h-4 w-4"/>{activeContentType === "lesson" ? "New lesson" : `New ${LABELS[activeContentType].toLowerCase()}`}</Button>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px]">
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
                <Input aria-label={activeContentType === "lesson" ? "Search lessons by title or curriculum context" : `Search ${LABELS[activeContentType].toLowerCase()}s`} value={contentSearch} onChange={(event) => setContentSearch(event.target.value)} placeholder={activeContentType === "lesson" ? "Search by lesson, topic, subject or grade…" : `Search ${LABELS[activeContentType].toLowerCase()}s…`} className="pl-9"/>
              </div>
              <div className="relative">
                <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
                <select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 w-full appearance-none rounded-md border border-input bg-background pl-9 pr-8 text-sm">
                  <option value="all">All statuses</option><option value="draft">Draft</option><option value="in_review">{isTeacher ? "Awaiting Admin" : "Awaiting decision"}</option><option value="approved">Approved</option><option value="published">Published</option><option value="archived">Archived</option>
                </select>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Showing <strong className="text-foreground">{visibleContentItems.length}</strong> of <strong className="text-foreground">{rawContentItems.length}</strong> items</span>
              {(contentSearch || statusFilter !== "all") && <Button type="button" size="sm" variant="ghost" onClick={() => { setContentSearch(""); setStatusFilter("all"); }}>Clear filters</Button>}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {visibleContentItems.map((row) => <div key={row.id} className="rounded-xl border p-3 border-border/80 bg-card transition-colors hover:border-primary/30">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{LABELS[activeContentType]}</Badge>
                    <StatusPill status={row.status}/>
                    <span className="text-xs text-muted-foreground">Version {row.version}</span>
                  </div>
                  <h3 className="break-words text-base font-semibold">{row.title || row.name || row.code}</h3>
                  <p className="mt-1 flex items-start gap-1.5 text-xs leading-5 text-muted-foreground"><GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0"/><span>{contentContextFor(activeContentType, row)}</span></p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5"/>Updated {formatDate(row.updated_at || row.created_at)}</span>
                    {activeContentType === "lesson" && isAdmin && <span className="inline-flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5"/>{row.created_by ? "Teacher author assigned" : "Author needs assignment"}</span>}
                    {row.source_verification && <span>Source {row.source_verification}</span>}
                  </div>
                  {latestReviewNoteFor(activeContentType, row) && <p className="mt-3 rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground"><strong className="text-foreground">Latest feedback:</strong> {latestReviewNoteFor(activeContentType, row)}</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-3">{renderStatusActions(activeContentType, row)}</div>
            </div>)}
            {visibleContentItems.length === 0 && <div className="rounded-2xl border border-dashed border-border p-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><Search className="h-5 w-5"/></span>
              <h3 className="mt-3 text-sm font-semibold">{rawContentItems.length === 0 ? `No ${LABELS[activeContentType].toLowerCase()}s yet` : "No matching content"}</h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-muted-foreground">{rawContentItems.length === 0 ? "Create your first item to start building the curriculum." : "Try another search term or clear the status filter."}</p>
              {rawContentItems.length === 0 && <Button className="mt-4" onClick={() => resetEditor(activeContentType)}><Plus className="mr-2 h-4 w-4"/>Create {LABELS[activeContentType].toLowerCase()}</Button>}
            </div>}
          </CardContent>
        </Card>

        {editorOpen && <Card className="learn-studio-editor order-first min-w-0 overflow-hidden xl:order-last">
          <CardHeader className="border-b border-border/70 bg-muted/20">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Badge variant="outline" className="mb-2">{editingId ? `Editing version ${editingVersion || ""}` : "Draft editor"}</Badge>
                <CardTitle className="text-xl">{editingId ? "Edit draft" : `Create ${LABELS[editorType].toLowerCase()}`}</CardTitle>
                <CardDescription className="mt-1 leading-5">
                  {editorType === "lesson"
                    ? isTeacher
                      ? "Save a private draft as you work. When it is ready, submit it to Admin for approval."
                      : "Create a structured lesson draft. Teacher submissions are reviewed by Admin before publication."
                    : editorType === "curriculum"
                      ? "Curriculum records define the grade and regional scope for Learn."
                      : "Keep the curriculum structure accurate and grounded in its textbook source."}
                </CardDescription>
              </div>
              <Button type="button" size="icon" variant="ghost" aria-label="Close editor" onClick={() => setEditorOpen(false)}><XCircle className="h-5 w-5"/></Button>
            </div>
            {editorType === "lesson" && <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-2 text-center"><p className="text-[10px] font-bold uppercase text-primary">01</p><p className="mt-1 text-xs font-semibold">Details</p></div>
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-2 text-center"><p className="text-[10px] font-bold uppercase text-primary">02</p><p className="mt-1 text-xs font-semibold">Learning content</p></div>
              <div className="rounded-xl border border-border p-2 text-center"><p className="text-[10px] font-bold uppercase text-muted-foreground">03</p><p className="mt-1 text-xs font-semibold">Preview & save</p></div>
            </div>}
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {editorType === "curriculum" && !isAdmin ? <p className="text-sm text-muted-foreground">Only administrators can create or edit curriculum records.</p> : <form className="space-y-5" onSubmit={save}>
            {editorType === "curriculum" && <>
              <Field label="Curriculum code"><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ethiopia_national"/></Field>
              <Field label="Curriculum name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ethiopian National Curriculum"/></Field>
              <Field label="Region / jurisdiction"><Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="National / Oromia / Addis Ababa"/></Field>
              <Field label="Academic year (optional)"><Input value={form.academic_year_label} onChange={(e) => setForm({ ...form, academic_year_label: e.target.value })}/></Field>
              <Field label="Grades (comma-separated: 9, 10, 11, 12)"><Input required value={form.grade_levels} onChange={(e) => setForm({ ...form, grade_levels: e.target.value })}/></Field>
            </>}
            {editorType === "unit" && <>
              <Field label="Curriculum"><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.curriculum_id} onChange={(e) => { const selected = curricula.find((item) => item.id === e.target.value); setForm({ ...form, curriculum_id: e.target.value, grade_level: String(selected?.grade_levels?.[0] ?? 9) }); }}><option value="">Choose published curriculum</option>{curricula.filter((item) => item.status === "published").map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
              <div className="grid grid-cols-2 gap-3"><Field label="Grade"><select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.grade_level} onChange={(e) => setForm({ ...form, grade_level: e.target.value })}>{[9,10,11,12].filter((grade) => !form.curriculum_id || curricula.find((item) => item.id === form.curriculum_id)?.grade_levels?.includes(grade)).map((grade) => <option key={grade}>{grade}</option>)}</select></Field><Field label="Sequence"><Input type="number" min="1" required value={form.sequence_number} onChange={(e) => setForm({ ...form, sequence_number: e.target.value })}/></Field></div>
              <Field label="Subject"><Input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Mathematics"/></Field>
              <Field label="Unit code"><Input required value={form.unit_code} onChange={(e) => setForm({ ...form, unit_code: e.target.value })} placeholder="U1"/></Field>
              <Field label="Unit title"><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></Field>
              <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></Field>
              <Field label="Learning objectives (one per line)"><Textarea value={form.learning_objectives} onChange={(e) => setForm({ ...form, learning_objectives: e.target.value })}/></Field>
              <Field label="Textbook / source title"><Input required value={form.source_title} onChange={(e) => setForm({ ...form, source_title: e.target.value })}/></Field>
              <Field label="Page / section reference"><Input required value={form.source_reference} onChange={(e) => setForm({ ...form, source_reference: e.target.value })} placeholder="Unit 1, pages 12–18"/></Field>
              <Field label="Source URL (optional)"><Input value={form.source_url} onChange={(e) => setForm({ ...form, source_url: e.target.value })} placeholder="https://…"/></Field>
            </>}
            {editorType === "topic" && <>
              <Field label="Parent unit"><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.unit_id} onChange={(e) => setForm({ ...form, unit_id: e.target.value })}><option value="">Choose a unit you can access</option>{units.filter((item) => curricula.find((curriculum) => curriculum.id === item.curriculum_id)?.status === "published" && (isAdmin ? item.status !== "archived" : item.status === "published" || (item.created_by === user?.id && ["draft", "in_review"].includes(item.status)))).map((item) => <option key={item.id} value={item.id}>{item.title} · Grade {item.grade_level}</option>)}</select></Field>
              <Field label="Topic title"><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></Field>
              <Field label="Description"><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></Field>
              <Field label="Sequence"><Input type="number" min="1" required value={form.sequence_number} onChange={(e) => setForm({ ...form, sequence_number: e.target.value })}/></Field>
              <Field label="Textbook / source reference"><Input required value={form.source_reference} onChange={(e) => setForm({ ...form, source_reference: e.target.value })} placeholder="Pages 15–17"/></Field>
            </>}
            {editorType === "lesson" && <>
              <section className="space-y-4 rounded-2xl border border-border/80 p-4">
                <div>
                  <p className="text-sm font-semibold">Lesson details</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Place this lesson in the right subject and topic, then give it a clear title and learning time.</p>
                </div>
                <Field label="Parent topic"><select required className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={form.topic_id} onChange={(e) => setForm({ ...form, topic_id: e.target.value })}><option value="">Choose a topic you can access</option>{topics.filter((item) => { const parentUnit = units.find((unit) => unit.id === item.unit_id); const parentCurriculum = curricula.find((curriculum) => curriculum.id === parentUnit?.curriculum_id); return parentUnit && parentUnit.status !== "archived" && parentCurriculum?.status === "published" && (isAdmin ? item.status !== "archived" : item.status === "published" || (item.created_by === user?.id && ["draft", "in_review"].includes(item.status))); }).map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>
                <Field label="Lesson title"><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></Field>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="Sequence"><Input type="number" min="1" required value={form.sequence_number} onChange={(e) => setForm({ ...form, sequence_number: e.target.value })}/></Field><Field label="Estimated minutes"><Input type="number" min="1" max="240" value={form.estimated_minutes} onChange={(e) => setForm({ ...form, estimated_minutes: e.target.value })}/></Field></div>
              </section>

              <section className="space-y-4 rounded-2xl border border-border/80 p-4">
                <div>
                  <p className="text-sm font-semibold">Learning goals & source</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">State what students should learn and reference the textbook material used to create this lesson.</p>
                </div>
                <Field label="Learning objectives (one per line)"><Textarea value={form.learning_objectives} onChange={(e) => setForm({ ...form, learning_objectives: e.target.value })}/></Field>
                <Field label="Textbook / source reference"><Input required value={form.source_reference} onChange={(e) => setForm({ ...form, source_reference: e.target.value })}/></Field>
              </section>

              <section className="space-y-4 rounded-2xl border border-border/80 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">Lesson content</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">Build the learning experience with explanations, examples, visual aids and questions.</p>
                  </div>
                  <LessonStudentPreview value={form.body} title={form.title} sourceReference={form.source_reference}/>
                </div>
                <LessonBlockBuilder value={form.body} onChange={(body) => setForm({ ...form, body })}/>
                <p className="text-xs leading-5 text-muted-foreground">Answer keys and explanations are withheld from students until an answer is submitted. Existing Markdown lessons remain readable.</p>
              </section>
            </>}
            <div className="learn-studio-save sticky bottom-0 -mx-4 flex flex-wrap gap-2 border-t border-border bg-background/95 px-4 pt-4 pb-1 backdrop-blur sm:-mx-6 sm:px-6"><Button type="submit" disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Plus className="mr-2 h-4 w-4"/>}{editingId ? "Save draft" : "Create draft"}</Button><Button type="button" variant="outline" onClick={() => resetEditor(editorType)}>Clear form</Button></div>
          </form>}
          </CardContent>
        </Card>}
      </div>
    </>}
    {tab === "reviews" && (isAdmin ? <>
      <section className="grid gap-4 xl:grid-cols-2">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-warning"/>Admin approval queue</CardTitle>
                <CardDescription className="mt-1">Teacher submissions awaiting an Admin decision.</CardDescription>
              </div>
              <Badge variant="outline">{adminLessonQueue.length} pending</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {adminLessonQueue.map((item) => <div key={item.id} className="rounded-xl border p-4 border-border">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{item.title || "Untitled lesson"}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{contentContextFor("lesson", item)}</p>
                </div>
                <StatusPill status={item.status}/>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>Version {item.version}</span>
                <span>{item.created_by ? "Teacher author assigned" : "Author assignment needed"}</span>
                <span>Submitted {formatDate(item.updated_at || item.created_at)}</span>
              </div>
              <div className="mt-4 border-t border-border/70 pt-3">{renderStatusActions("lesson", item)}</div>
            </div>)}
            {adminLessonQueue.length === 0 && <div className="rounded-2xl border border-dashed border-border p-7 text-center">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-muted text-muted-foreground"><CheckCircle2 className="h-5 w-5"/></span>
              <p className="mt-3 text-sm font-semibold">No lessons need a decision</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">New teacher submissions will appear here when they are ready for Admin review.</p>
            </div>}
          </CardContent>
        </Card>

        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border/70 bg-muted/20">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary"/>Approved · ready to publish</CardTitle>
                <CardDescription className="mt-1">Publication is a separate Admin decision. Approved lessons are not visible to students yet.</CardDescription>
              </div>
              <Badge variant="outline">{readyToPublishLessons.length} ready</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 p-4 sm:p-5">
            {readyToPublishLessons.map((item) => <div key={item.id} className="rounded-xl border p-4 border-border">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><p className="font-semibold">{item.title || "Untitled lesson"}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{contentContextFor("lesson", item)}</p></div>
                <StatusPill status={item.status}/>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Version {item.version} · Approved lesson awaiting publication.</p>
              <div className="mt-4 border-t border-border/70 pt-3">{renderStatusActions("lesson", item)}</div>
            </div>)}
            {readyToPublishLessons.length === 0 && <div className="rounded-2xl border border-dashed border-border p-7 text-center">
              <p className="text-sm font-semibold">Nothing waiting to publish</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">Lessons approved by Admin will appear here for the final publish action.</p>
            </div>}
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader><CardTitle>Curriculum governance</CardTitle><CardDescription>Curricula, units and topics keep their separate teacher-review process. They are intentionally excluded from the lesson approval queue.</CardDescription></CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{teacherCurriculumQueue.length ? "Curriculum items are currently awaiting independent teacher review." : "No curriculum review items are currently visible."}</p>
          <Button variant="outline" onClick={() => setTab("curricula")}>Open curriculum library<ArrowLeft className="ml-2 h-4 w-4 rotate-180"/></Button>
        </CardContent>
      </Card>
    </> : <>
      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="border-b border-border/70 bg-muted/20">
          <div className="flex items-center justify-between gap-3">
            <div><CardTitle>Curriculum review queue</CardTitle><CardDescription className="mt-1">Review curriculum, unit and topic submissions from other authors. Lesson submissions are handled by Admin.</CardDescription></div>
            <Badge variant="outline">{teacherCurriculumQueue.length} pending</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 p-4 sm:p-5">
          {teacherCurriculumQueue.map((item) => <div key={item.entity_type + item.id} className="rounded-xl border p-4 border-border">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <Badge variant="outline">{LABELS[item.entity_type]}</Badge>
                <p className="mt-2 font-semibold">{item.title || item.name || item.code}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{contentContextFor(item.entity_type, item)}</p>
              </div>
              <StatusPill status={item.status}/>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Version {item.version} · Submitted {formatDate(item.updated_at || item.created_at)}</p>
            <div className="mt-4 border-t border-border/70 pt-3">{renderStatusActions(item.entity_type, item)}</div>
          </div>)}
          {teacherCurriculumQueue.length === 0 && <div className="rounded-2xl border border-dashed border-border p-7 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-muted text-muted-foreground"><CheckCircle2 className="h-5 w-5"/></span>
            <p className="mt-3 text-sm font-semibold">The review queue is clear.</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Your own lesson submissions are tracked in My lessons and cannot appear in this reviewer queue.</p>
          </div>}
        </CardContent>
      </Card>
    </>)}
    {tab === "history" && <Card><CardHeader><CardTitle>Version history</CardTitle><CardDescription>Every saved edit is recorded as an immutable snapshot.</CardDescription></CardHeader><CardContent className="space-y-3">{revisions.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0"><div><p className="font-medium">{LABELS[item.entity_type as ContentType]} · {item.change_summary}</p><p className="text-xs text-muted-foreground">Version {item.version} · {new Date(item.created_at).toLocaleString()}</p></div><Badge variant="outline">Snapshot</Badge></div>)}{revisions.length === 0 && <p className="text-sm text-muted-foreground">No version snapshots are available yet.</p>}</CardContent></Card>}
    <Dialog open={importDialogOpen} onOpenChange={(open) => { if (!importing) setImportDialogOpen(open); }}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Import a lesson file</DialogTitle>
          <DialogDescription>Bring a prepared lesson into the editor as a draft. It will still follow the normal teacher submission and Admin approval process.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <p className="text-sm font-semibold">Supported formats</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Master Minds lesson package (.json) imports its title, curriculum details, objectives, source reference and structured blocks. Markdown (.md) and text (.txt) import as lesson body text; you complete the other fields in the editor.</p>
            <p className="mt-2 text-xs text-muted-foreground">Maximum file size: 5 MB. PDF and Word files are not automatically parsed yet. The file is read in your browser and is not stored separately.</p>
            <a href="/templates/master-minds-lesson-template.json" download className="mt-3 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Download lesson package template</a>
          </div>
          <div className="space-y-2">
            <Label htmlFor="learn-lesson-import-file">Choose lesson file</Label>
            <Input id="learn-lesson-import-file" type="file" accept=".json,.md,.markdown,.txt,application/json,text/markdown,text/plain" disabled={importing} onChange={(event) => {
              const selectedFile = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (selectedFile) void handleImportFile(selectedFile);
            }}/>
          </div>
          {importing && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>Reading and validating lesson file…</p>}
        </div>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(reviewPreview)} onOpenChange={(open) => { if (!open) setReviewPreview(null); }}>
      <DialogContent className="max-w-3xl">
        {reviewPreview && <ReviewPreview type={reviewPreview.type} row={reviewPreview.row} curricula={curricula} units={units} topics={topics}/>}
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(reviewDecision)} onOpenChange={(open) => { if (!open && !savingReview) setReviewDecision(null); }}>
      <DialogContent className="max-w-lg">
        {reviewDecision && <>
          <DialogHeader>
            <DialogTitle>{reviewDecision.decision === "approved" ? "Approve this review" : reviewDecision.decision === "needs_revision" ? "Request a revision" : "Reject this submission"}</DialogTitle>
            <DialogDescription>{LABELS[reviewDecision.type]} · {reviewDecision.row.title || reviewDecision.row.name || reviewDecision.row.code} · Version {reviewDecision.row.version}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="learn-review-note">{reviewDecision.decision === "approved" ? "Review note (optional)" : "Explain what needs attention (required)"}</Label>
            <Textarea id="learn-review-note" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} rows={5} placeholder={reviewDecision.decision === "approved" ? "Add feedback for the author…" : "Describe the specific corrections needed…"}/>
            {reviewDecision.decision !== "approved" && <p className="text-xs text-muted-foreground">A clear note helps the author understand what to correct.</p>}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={savingReview} onClick={() => setReviewDecision(null)}>Cancel</Button>
            <Button variant={reviewDecision.decision === "rejected" ? "destructive" : "default"} disabled={savingReview || (reviewDecision.decision !== "approved" && !reviewNote.trim())} onClick={() => void submitReview()}>
              {savingReview && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
              {reviewDecision.decision === "approved" ? "Confirm approval" : reviewDecision.decision === "needs_revision" ? "Send revision request" : "Confirm rejection"}
            </Button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(pendingAction)} onOpenChange={(open) => { if (!open && !savingPendingAction) setPendingAction(null); }}>
      <DialogContent className="max-w-lg">
        {pendingAction && <>
          <DialogHeader>
            <DialogTitle>{pendingAction.kind === "revision" ? "Create a new draft version?" : "Archive this content?"}</DialogTitle>
            <DialogDescription>
              {pendingAction.kind === "revision"
                ? "A new draft will be created. Students will continue seeing the last published snapshot until this revision is reviewed and published."
                : "This item will leave the current student-facing curriculum. Its existing publication and version history will be retained."}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm font-medium">{LABELS[pendingAction.type]} · {pendingAction.row.title || pendingAction.row.name || pendingAction.row.code} · Version {pendingAction.row.version}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={savingPendingAction} onClick={() => setPendingAction(null)}>Cancel</Button>
            <Button variant={pendingAction.kind === "archive" ? "destructive" : "default"} disabled={savingPendingAction} onClick={() => void confirmPendingAction()}>
              {savingPendingAction && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
              {pendingAction.kind === "revision" ? "Create draft version" : "Archive content"}
            </Button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </div>;
}


function ReviewPreview({
  type, row, curricula, units, topics,
}: {
  type: ContentType;
  row: ContentRow;
  curricula: ContentRow[];
  units: ContentRow[];
  topics: ContentRow[];
}) {
  const objectives = Array.isArray(row.learning_objectives) ? row.learning_objectives : [];
  const blocks = row.content?.schemaVersion === 2 && Array.isArray(row.content.blocks)
    ? row.content.blocks
    : typeof row.content?.body === "string"
      ? [{ type: "markdown", body: row.content.body }]
      : [];
  const parentUnit = type === "topic" || type === "lesson"
    ? units.find((item) => item.id === (type === "topic" ? row.unit_id : topics.find((topic) => topic.id === row.topic_id)?.unit_id))
    : undefined;
  const parentTopic = type === "lesson" ? topics.find((item) => item.id === row.topic_id) : undefined;
  const parentCurriculum = type === "unit"
    ? curricula.find((item) => item.id === row.curriculum_id)
    : parentUnit ? curricula.find((item) => item.id === parentUnit.curriculum_id) : undefined;

  return <>
    <DialogHeader>
      <DialogTitle>Review preview: {row.title || row.name || row.code || LABELS[type]}</DialogTitle>
      <DialogDescription>Read-only view of version {row.version}. This preview does not change the submitted content or its publication status.</DialogDescription>
    </DialogHeader>
    <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge variant="outline">{LABELS[type]}</Badge>
        <Badge variant="secondary">{row.status.replace("_", " ")}</Badge>
        {type === "unit" && <span>Grade {row.grade_level} · {row.subject}</span>}
        {type === "lesson" && row.estimated_minutes && <span>{row.estimated_minutes} minutes</span>}
        {type === "curriculum" && Array.isArray(row.grade_levels) && <span>Grades {row.grade_levels.join(", ")}</span>}
      </div>
      {type === "curriculum" && <section className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">Curriculum details</h3>
        <p className="text-sm">Code: {row.code || "—"}</p>
        <p className="text-sm">Region / jurisdiction: {row.region || "Not specified"}</p>
        <p className="text-sm">Academic year: {row.academic_year_label || "Not specified"}</p>
      </section>}
      {type === "unit" && <section className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">Unit details</h3>
        <p className="text-sm text-muted-foreground">{parentCurriculum?.name || "Curriculum not found"} · {row.unit_code}</p>
        <p className="text-sm">{row.description || "No description provided."}</p>
      </section>}
      {type === "topic" && <section className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">Topic details</h3>
        <p className="text-sm text-muted-foreground">Unit: {parentUnit?.title || "Unit not found"}</p>
        <p className="text-sm">{row.description || "No description provided."}</p>
      </section>}
      {type === "lesson" && <section className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">Lesson details</h3>
        <p className="text-sm text-muted-foreground">{parentTopic?.title || "Topic not found"} · {parentUnit?.title || "Unit not found"}</p>
      </section>}
      {objectives.length > 0 && <section className="space-y-2 rounded-xl border p-4">
        <h3 className="font-semibold">Learning objectives</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm">{objectives.map((objective: string, index: number) => <li key={index}>{objective}</li>)}</ul>
      </section>}
      {(type === "unit" || type === "topic" || type === "lesson") && <section className="space-y-1 rounded-xl border p-4">
        <h3 className="font-semibold">Textbook / source reference</h3>
        {type === "unit" && <p className="text-sm">{row.source_title || "Source title not provided"}</p>}
        <p className="text-sm text-muted-foreground">{row.source_reference || "Source reference not provided"}</p>
        {type === "unit" && row.source_url && <a className="break-all text-sm text-primary underline" href={row.source_url} target="_blank" rel="noreferrer">Open source link</a>}
        {type === "unit" && <p className="text-xs text-muted-foreground">Verification: {row.source_verification || "Not verified"}</p>}
      </section>}
      {type === "lesson" && <section className="space-y-3">
        <h3 className="font-semibold">Lesson content ({blocks.length} blocks)</h3>
        {blocks.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">No readable lesson blocks were found in this version.</p>}
        {blocks.map((block: Record<string, any>, index: number) => <ReviewBlock key={index} block={block} index={index}/>)}
      </section>}
    </div>
  </>;
}

function ReviewBlock({ block, index }: { block: Record<string, any>; index: number }) {
  const heading = (label: string) => <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label} · Block {index + 1}</p>;
  if (block.type === "heading") return <section className="rounded-xl border p-4">{heading("Heading")}<h3 className="text-xl font-bold">{String(block.text || "")}</h3></section>;
  if (block.type === "paragraph") return <section className="rounded-xl border p-4">{heading("Explanation")}<p className="whitespace-pre-wrap text-sm leading-7">{String(block.text || "")}</p></section>;
  if (block.type === "markdown") return <section className="rounded-xl border p-4">{heading("Rich text")}<div className="prose prose-sm dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.body || "")}</ReactMarkdown></div></section>;
  if (block.type === "example") return <section className="rounded-xl border p-4">{heading("Worked example")}<h4 className="mb-2 font-semibold">{String(block.title || "Worked example")}</h4><div className="prose prose-sm dark:prose-invert max-w-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(block.text || "")}</ReactMarkdown></div></section>;
  if (block.type === "formula") return <section className="rounded-xl border p-4">{heading("Formula")}<p className="text-center font-serif text-xl">{String(block.text || "")}</p>{block.description && <p className="mt-2 text-center text-sm text-muted-foreground">{String(block.description)}</p>}</section>;
  if (block.type === "callout") return <aside className="rounded-xl border-l-4 border-warning bg-warning/10 p-4">{heading("Key idea")}<p className="text-sm leading-6">{String(block.text || "")}</p></aside>;
  if (block.type === "image") {
    const url = String(block.url || "");
    const validUrl = url.startsWith("https://") || url.startsWith("http://");
    return <figure className="rounded-xl border p-4">{heading("Image")}{validUrl ? <img src={url} alt={String(block.alt || "")} className="max-h-72 max-w-full rounded-lg object-contain"/> : <p className="text-sm text-muted-foreground">Image URL is missing or is not an HTTP(S) link.</p>}{block.caption && <figcaption className="mt-2 text-center text-sm text-muted-foreground">{String(block.caption)}</figcaption>}</figure>;
  }
  if (block.type === "question") {
    const options = Array.isArray(block.options) ? block.options : [];
    const correct = options.find((option: Record<string, any>) => option.id === block.answerKey);
    return <section className="space-y-3 rounded-xl border p-4">
      {heading("Assessment question")}
      <p className="font-semibold">{String(block.prompt || "Question prompt missing")}</p>
      <ol className="space-y-2">{options.map((option: Record<string, any>, optionIndex: number) => <li key={option.id || optionIndex} className={`rounded-lg border p-3 text-sm ${option.id === block.answerKey ? "border-success bg-success/10 font-semibold" : ""}`}>
        <span className="mr-2 font-bold">{String(option.id || optionIndex + 1)}.</span>{String(option.text || "")}{option.id === block.answerKey && <Badge className="ml-2" variant="outline">Correct answer</Badge>}
      </li>)}</ol>
      {block.hint && <p className="text-sm text-muted-foreground"><strong>Hint:</strong> {String(block.hint)}</p>}
      {block.explanation && <p className="text-sm leading-6"><strong>Explanation:</strong> {String(block.explanation)}</p>}
      {!correct && <p className="text-sm text-destructive">No valid answer key is selected.</p>}
    </section>;
  }
  if (block.type === "divider") return <hr className="border-border"/>;
  return <section className="rounded-xl border border-warning/40 bg-warning/5 p-4 text-sm">Unsupported block type: {String(block.type || "unknown")}</section>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<{ id?: string }>, { id })
    : children;
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label>{control}</div>;
}

const STATUS_TONE: Record<string, string> = {
  draft: "border-border bg-muted text-muted-foreground",
  in_review: "border-warning/40 bg-warning/10 text-foreground",
  approved: "border-primary/40 bg-primary/10 text-primary",
  published: "border-success/40 bg-success/10 text-success",
  archived: "border-border bg-background text-muted-foreground",
};
const STATUS_DOT: Record<string, string> = { draft: "bg-muted-foreground", in_review: "bg-warning", approved: "bg-primary", published: "bg-success", archived: "bg-border" };
function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_TONE[status] || STATUS_TONE.draft}`}><span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status] || STATUS_DOT.draft}`} aria-hidden="true" />{status.replace("_", " ")}</span>;
}

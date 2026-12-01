import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, ChevronDown, ChevronUp, Clock3, Crown, Loader2, LockKeyhole, RotateCcw, Sparkles, Star, Swords, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";

type Topic = { id: string; title: string; description: string; sequence_number: number; source_reference: string };
type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; content: Record<string, any>; version: number; estimated_minutes?: number | null };
type LessonProgress = { lesson_id: string; lesson_version: number; completed: boolean };
type QuestionAttempt = { lesson_id: string; lesson_version: number; block_index: number; is_correct: boolean };
type NodeState = "locked" | "available" | "active" | "completed" | "mastered" | "review";
type RoadNode = { key: string; kind: "lesson" | "challenge"; lesson: Lesson; topic: Topic; state: NodeState; questionCount: number };
type TopicSection = { topic: Topic; nodes: RoadNode[]; mastered: boolean; needsReview: boolean; lessonCount: number; answeredCount: number; accuracy: number };

const NODE_STEP = 116;
const ROAD_WIDTH = 320;
const ROAD_CENTER = ROAD_WIDTH / 2;
const ROAD_SWING = 76;
const questionIndexes = (lesson: Lesson) => lesson.content?.schemaVersion === 2 && Array.isArray(lesson.content.blocks)
  ? lesson.content.blocks.map((block: any, index: number) => (block.type === "question" ? index : -1)).filter((index: number) => index >= 0) : [];
const stateLabel: Record<NodeState, string> = { locked: "Locked", available: "Ready to learn", active: "Up next", completed: "Completed", mastered: "Mastered", review: "Review recommended" };
const stateStyle: Record<NodeState, string> = {
  locked: "bg-muted text-muted-foreground border-border shadow-[0_5px_0_hsl(var(--border))]",
  available: "bg-card text-primary border-primary/70 shadow-[0_5px_0_hsl(var(--primary)/0.24)] hover:border-primary hover:shadow-[0_7px_0_hsl(var(--primary)/0.28)]",
  active: "bg-primary text-primary-foreground border-primary shadow-[0_5px_0_hsl(var(--primary)/0.35)] ring-8 ring-primary/10",
  completed: "bg-primary text-primary-foreground border-primary shadow-[0_5px_0_hsl(var(--primary)/0.3)]",
  mastered: "bg-accent text-accent-foreground border-accent shadow-[0_5px_0_hsl(var(--accent)/0.35)]",
  review: "bg-destructive text-destructive-foreground border-destructive shadow-[0_5px_0_hsl(var(--destructive)/0.25)]",
};
function nodeX(index: number) { return ROAD_CENTER + Math.sin(index * 0.92) * ROAD_SWING; }
function roadPath(count: number) {
  if (count < 2) return "";
  return Array.from({ length: count - 1 }, (_, index) => {
    const x1 = nodeX(index); const x2 = nodeX(index + 1); const y1 = 54 + index * NODE_STEP; const y2 = 54 + (index + 1) * NODE_STEP; const curve = NODE_STEP * 0.48;
    return index === 0 ? `M ${x1} ${y1} C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}` : `C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}`;
  }).join(" ");
}
function NodeIcon({ node }: { node: RoadNode }) {
  const Icon = node.state === "locked" ? LockKeyhole : node.kind === "challenge" ? (node.state === "mastered" ? Crown : Swords) : node.state === "mastered" ? Star : node.state === "completed" ? Check : node.state === "review" ? RotateCcw : BookOpen;
  return <Icon className={node.kind === "challenge" ? "h-8 w-8" : "h-7 w-7"} strokeWidth={2.5} aria-hidden="true" />;
}

export default function LearnJourneyRoad({ topics }: { topics: Topic[] }) {
  const { user } = useUser(); const navigate = useNavigate(); const reduceMotion = useReducedMotion();
  const [lessons, setLessons] = useState<Lesson[]>([]); const [progressRows, setProgressRows] = useState<LessonProgress[]>([]); const [attemptRows, setAttemptRows] = useState<QuestionAttempt[]>([]);
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState(false); const [reloadKey, setReloadKey] = useState(0); const [openKey, setOpenKey] = useState<string | null>(null); const [openTopic, setOpenTopic] = useState<string | null>(topics[0]?.id || null);
  useEffect(() => {
    setOpenTopic((current) => topics.some((topic) => topic.id === current) ? current : topics[0]?.id || null);
    setOpenKey(null);
  }, [topics]);
  useEffect(() => {
    if (!user?.id || !topics.length) { setLessons([]); setProgressRows([]); setAttemptRows([]); setLoadError(false); setLoading(false); return; }
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      const client = db as any;
      try {
        const lessonResponse = await client.from("learn_published_lessons").select("id,topic_id,title,sequence_number,content,version,estimated_minutes").in("topic_id", topics.map((topic) => topic.id)).order("sequence_number", { ascending: true });
        if (lessonResponse.error) throw lessonResponse.error;
        const published = (lessonResponse.data || []) as Lesson[];
        const ids = published.map((lesson) => lesson.id);
        let nextProgress: LessonProgress[] = [];
        let nextAttempts: QuestionAttempt[] = [];
        if (ids.length) {
          const [progress, attempts] = await Promise.all([
            client.from("learn_student_lesson_progress").select("lesson_id,lesson_version,completed").eq("user_id", user.id).in("lesson_id", ids),
            client.from("learn_student_lesson_attempts").select("lesson_id,lesson_version,block_index,is_correct").eq("user_id", user.id).in("lesson_id", ids),
          ]);
          if (progress.error) throw progress.error;
          if (attempts.error) throw attempts.error;
          nextProgress = (progress.data || []) as LessonProgress[];
          nextAttempts = (attempts.data || []) as QuestionAttempt[];
        }
        if (!active) return;
        setLessons(published);
        setProgressRows(nextProgress);
        setAttemptRows(nextAttempts);
      } catch (error) {
        if (!active) return;
        console.error("Learn roadmap load failed:", error);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [topics, user?.id, reloadKey]);

  const { sections, totals, nextNode } = useMemo(() => {
    const completedKeys = new Set(progressRows.filter((row) => row.completed).map((row) => `${row.lesson_id}:${row.lesson_version}`));
    const answered = new Map<string, boolean>(); attemptRows.forEach((row) => { const key = `${row.lesson_id}:${row.lesson_version}:${row.block_index}`; answered.set(key, Boolean(answered.get(key) || row.is_correct)); });
    let assigned = false; let total = 0; let completed = 0; let recommendation: RoadNode | null = null;
    const result: TopicSection[] = topics.slice().sort((a, b) => a.sequence_number - b.sequence_number).map((topic) => {
      const topicLessons = lessons.filter((lesson) => lesson.topic_id === topic.id).sort((a, b) => a.sequence_number - b.sequence_number);
      const questionKeys = topicLessons.flatMap((lesson) => questionIndexes(lesson).map((index) => `${lesson.id}:${lesson.version}:${index}`));
      const answeredCount = questionKeys.filter((key) => answered.has(key)).length; const correctCount = questionKeys.filter((key) => answered.get(key) === true).length; const accuracy = answeredCount ? correctCount / answeredCount : 0;
      const challengeCompleted = questionKeys.length > 0 && answeredCount >= questionKeys.length;
      const challengeQuestionCount = questionKeys.length;
      const lessonsDone = topicLessons.length > 0 && topicLessons.every((lesson) => completedKeys.has(`${lesson.id}:${lesson.version}`)); const mastered = lessonsDone && answeredCount >= 5 && accuracy >= 0.8; const needsReview = lessonsDone && answeredCount >= 5 && accuracy < 0.6;
      const nodes: RoadNode[] = topicLessons.map((lesson) => {
        total++; const isDone = completedKeys.has(`${lesson.id}:${lesson.version}`); if (isDone) completed++;
        const state: NodeState = isDone ? mastered ? "mastered" : needsReview ? "review" : "completed" : !assigned ? "active" : "available";
        if (!isDone && !assigned) assigned = true;
        const node = { key: lesson.id, kind: "lesson" as const, lesson, topic, state, questionCount: questionIndexes(lesson).length }; if (!recommendation && (state === "active" || state === "review")) recommendation = node; return node;
      });
      const challengeLesson = topicLessons.find((lesson) => questionIndexes(lesson).length);
      if (challengeLesson && challengeQuestionCount > 0) nodes.push({ key: `${topic.id}:challenge`, kind: "challenge", lesson: challengeLesson, topic, state: mastered ? "mastered" : needsReview ? "review" : challengeCompleted ? "completed" : lessonsDone ? "available" : "locked", questionCount: challengeQuestionCount });
      return { topic, nodes, mastered, needsReview, lessonCount: topicLessons.length, answeredCount, accuracy };
    });
    return { sections: result, totals: { total, completed }, nextNode: recommendation };
  }, [attemptRows, lessons, progressRows, topics]);

  if (loading) return <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-5 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Building your learning road…</div>;
  if (loadError) return <Card><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">Your learning road could not be loaded. Your saved progress has not been changed.</p><Button variant="outline" onClick={() => setReloadKey((value) => value + 1)}>Try again</Button></CardContent></Card>;
  if (!topics.length) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Topics will appear here when they are published.</CardContent></Card>;
  const percent = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0; const openNode = (node: RoadNode) => navigate(node.kind === "challenge" ? `/learn/lesson/${node.lesson.id}?mode=challenge&topicId=${node.topic.id}` : `/learn/lesson/${node.lesson.id}`); const nextLabel = nextNode?.state === "review" ? "Review topic" : nextNode?.state === "active" ? "Continue learning" : "Start learning";

  return <section className="learn-journey space-y-5" aria-label="Your learning road">
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      <Card className="overflow-hidden border-primary/15 bg-gradient-to-br from-primary/[0.12] via-card to-card shadow-sm"><CardContent className="p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-[11px] font-extrabold uppercase tracking-[.16em] text-primary">Your subject roadmap</p><h3 className="mt-1 text-xl font-extrabold tracking-tight">Keep building your understanding</h3><p className="mt-1 text-sm leading-5 text-muted-foreground">Follow the road one focused lesson at a time.</p></div><div className="relative h-16 w-16 shrink-0" aria-label={`${percent}% of lessons completed`}><svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90" aria-hidden="true"><circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="3.5"/><motion.circle cx="18" cy="18" r="15.5" fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="97.4" initial={reduceMotion ? false : { strokeDashoffset: 97.4 }} animate={{ strokeDashoffset: 97.4 - (percent / 100) * 97.4 }} transition={{ duration: reduceMotion ? 0 : .75, ease: "easeOut" }}/></svg><span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold tabular-nums">{percent}%</span></div></div><div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-muted-foreground"><span className="inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4 text-primary" />{totals.completed} of {totals.total} lessons complete</span><span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4 text-primary" />{sections.filter((section) => section.mastered).length} topics mastered</span></div>{nextNode && <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-primary/15 bg-background/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-primary">Recommended next</p><p className="mt-1 truncate font-bold">{nextNode.lesson.title}</p><p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{nextNode.lesson.estimated_minutes || "Short"} {nextNode.lesson.estimated_minutes ? "min" : "lesson"} · {nextNode.state === "review" ? "review recommended" : "keeps your road moving"}</p></div><Button className="min-h-11 shrink-0 font-bold" onClick={() => openNode(nextNode)}>{nextLabel}</Button></div>}</CardContent></Card>
      <Card className="border-border bg-card"><CardContent className="p-5"><div className="flex items-center justify-between gap-3"><div><p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-muted-foreground">Road legend</p><p className="mt-1 font-bold">Learn what each state means</p></div><Sparkles className="h-5 w-5 text-primary" /></div><div className="mt-4 space-y-2.5 text-xs font-medium text-muted-foreground"><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-primary" />Completed / current</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full border-2 border-primary bg-card" />Available</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-destructive" />Review recommended</span><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-accent" />Mastered / challenge</span></div></CardContent></Card>
    </div>
    <div className="space-y-4">{sections.map((section) => { const lessonNodes = section.nodes.filter((node) => node.kind === "lesson"); const doneCount = lessonNodes.filter((node) => ["completed", "mastered", "review"].includes(node.state)).length; const expanded = openTopic === section.topic.id; const pathHeight = Math.max(104, (section.nodes.length - 1) * NODE_STEP + 108); const d = roadPath(section.nodes.length); const pathProgress = section.nodes.length > 1 ? Math.min(1, doneCount / Math.max(1, lessonNodes.length)) : 0; return <article key={section.topic.id} className={`relative rounded-3xl border border-border bg-card shadow-sm ${expanded ? "z-20" : "z-0"}`}><button type="button" onClick={() => setOpenTopic(expanded ? null : section.topic.id)} aria-expanded={expanded} className={`w-full rounded-t-3xl p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 ${section.mastered ? "bg-accent/75 text-accent-foreground" : "bg-primary text-primary-foreground"}`}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.16em] opacity-80">Topic {section.topic.sequence_number}{section.mastered ? " · Mastered" : section.needsReview ? " · Review recommended" : ""}</p><h3 className="mt-1 text-lg font-extrabold leading-tight sm:text-xl">{section.topic.title}</h3>{section.topic.description && <p className="mt-1.5 max-w-2xl text-sm leading-5 opacity-85">{section.topic.description}</p>}</div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/15">{expanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}</span></div><div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold"><span>{doneCount}/{section.lessonCount} lessons</span>{section.answeredCount > 0 && <span>{Math.round(section.accuracy * 100)}% practice accuracy</span>}{section.mastered && <span className="inline-flex items-center gap-1"><Crown className="h-3.5 w-3.5" />Mastered</span>}</div></button><AnimatePresence initial={false}>{expanded && <motion.div initial={reduceMotion ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduceMotion ? undefined : { height: 0, opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .25 }}>{section.lessonCount === 0 ? <div className="p-6 text-center text-sm text-muted-foreground">Lessons will appear here when they are published.</div> : <div className="learn-road-canvas relative mx-auto w-full max-w-[420px] px-3 py-5 sm:px-6" style={{ height: pathHeight + 44 }}><svg className="pointer-events-none absolute inset-x-0 top-0 h-full w-full overflow-visible" viewBox={`0 0 ${ROAD_WIDTH} ${pathHeight}`} preserveAspectRatio="none" aria-hidden="true"><path d={d} fill="none" stroke="hsl(var(--muted))" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/><path d={d} fill="none" stroke="hsl(var(--primary) / .18)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><motion.path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${pathProgress} 1`} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : .65 }} /></svg><ol className="relative m-0 h-full list-none p-0" aria-label={`Lessons in ${section.topic.title}`}>{section.nodes.map((node, index) => { const x = nodeX(index); const y = 54 + index * NODE_STEP; const isOpen = openKey === node.key; const canOpen = node.state !== "locked"; return <li key={node.key} className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${(x / ROAD_WIDTH) * 100}%`, top: y }}><div className="mb-2 min-h-5">{node.state === "active" && <span className="rounded-full border border-primary/30 bg-card px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.14em] text-primary shadow-sm">Up next</span>}</div><motion.button type="button" aria-label={`${node.kind === "challenge" ? "Topic challenge" : node.lesson.title} — ${stateLabel[node.state]}`} aria-expanded={isOpen} onClick={() => setOpenKey(isOpen ? null : node.key)} whileHover={reduceMotion || !canOpen ? undefined : { y: -3, scale: 1.04 }} whileTap={reduceMotion || !canOpen ? undefined : { y: 2, scale: .97 }} className={`relative grid place-items-center rounded-full border-[4px] transition-[box-shadow,background-color,border-color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card ${node.kind === "challenge" ? "h-[76px] w-[76px]" : "h-[66px] w-[66px]"} ${stateStyle[node.state]} ${node.state === "active" && !reduceMotion ? "learn-node-active" : ""}`}><NodeIcon node={node} />{node.state === "mastered" && <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full border-2 border-card bg-accent text-accent-foreground"><Crown className="h-3 w-3" /></span>}</motion.button><AnimatePresence>{isOpen && <motion.div role="group" aria-label={node.kind === "challenge" ? "Topic challenge details" : `${node.lesson.title} details`} initial={reduceMotion ? false : { opacity: 0, y: -5, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: .97 }} transition={{ duration: reduceMotion ? 0 : .16 }} className={`absolute top-full z-30 mt-3 w-[min(17rem,calc(100vw-5rem))] rounded-2xl border border-border bg-popover p-4 text-left text-popover-foreground shadow-xl ${x < ROAD_WIDTH * 0.42 ? "left-0" : x > ROAD_WIDTH * 0.58 ? "right-0" : "left-1/2 -translate-x-1/2"}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-muted-foreground">{stateLabel[node.state]}</p><p className="mt-1 font-bold leading-snug">{node.kind === "challenge" ? `${section.topic.title} · Topic challenge` : node.lesson.title}</p></div><button type="button" aria-label="Close details" onClick={() => setOpenKey(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-4 w-4" /></button></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{node.kind === "challenge" ? `${node.questionCount} questions across this topic · complete the challenge to demonstrate topic mastery` : `${node.lesson.estimated_minutes ? `${node.lesson.estimated_minutes} min` : "Short lesson"}${node.questionCount ? ` · ${node.questionCount} practice question${node.questionCount === 1 ? "" : "s"}` : ""}`}</p>{node.state === "locked" ? <p className="mt-3 flex items-center gap-2 rounded-xl bg-muted p-3 text-xs font-medium text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" />Complete the lessons in this topic to unlock its challenge.</p> : <Button className="mt-3 min-h-11 w-full font-bold" onClick={() => openNode(node)}>{node.state === "active" || node.state === "available" ? "Start learning" : node.state === "review" ? "Review topic" : node.kind === "challenge" ? "Practice challenge" : "Revisit lesson"}</Button>}</motion.div>}</AnimatePresence></li>; })}</ol></div>}</motion.div>}</AnimatePresence></article>; })}</div>
  </section>;
}

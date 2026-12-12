import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, ChevronDown, ChevronUp, Clock3, Crown, Loader2, LockKeyhole, RotateCcw, Navigation, Star, Swords, Target, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from "@/components/ui/sheet";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";

type Topic = { id: string; title: string; description: string; sequence_number: number; source_reference: string };
type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; content: Record<string, any>; version: number; estimated_minutes?: number | null };
type LessonProgress = { lesson_id: string; lesson_version: number; completed: boolean };
type QuestionAttempt = { lesson_id: string; lesson_version: number; block_index: number; is_correct: boolean; attempt_context: "lesson" | "challenge" };
type TopicProgress = { topic_id: string; lessons_completed: boolean; challenge_completed: boolean };
type NodeState = "locked" | "available" | "active" | "completed" | "mastered" | "review";
type RoadNode = { key: string; kind: "lesson" | "challenge"; lesson: Lesson; topic: Topic; state: NodeState; questionCount: number };
type TopicSection = { topic: Topic; nodes: RoadNode[]; mastered: boolean; needsReview: boolean; lessonCount: number; completedLessons: number; totalQuestions: number; answeredCount: number; correctCount: number; accuracy: number };

const NODE_STEP = 136;
const ROAD_WIDTH = 520;
// Match the topic mastery evidence threshold: recommend review before mastery is reached.
const REVIEW_EVIDENCE_MIN_QUESTIONS = 5;
const REVIEW_ACCURACY_THRESHOLD = 0.8;
const ROAD_CENTER = ROAD_WIDTH / 2;
const ROAD_SWING = 126;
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
    const x1 = nodeX(index); const x2 = nodeX(index + 1); const y1 = 72 + index * NODE_STEP; const y2 = 72 + (index + 1) * NODE_STEP; const curve = NODE_STEP * 0.48;
    return index === 0 ? `M ${x1} ${y1} C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}` : `C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}`;
  }).join(" ");
}
function NodeIcon({ node }: { node: RoadNode }) {
  const Icon = node.state === "locked" ? LockKeyhole : node.kind === "challenge" ? (node.state === "mastered" ? Crown : Swords) : node.state === "mastered" ? Star : node.state === "completed" ? Check : node.state === "review" ? RotateCcw : BookOpen;
  return <Icon className={node.kind === "challenge" ? "h-8 w-8" : "h-7 w-7"} strokeWidth={2.5} aria-hidden="true" />;
}

export default function LearnJourneyRoad({ topics }: { topics: Topic[] }) {
  const mobile = useIsMobile();
  const { user } = useUser(); const navigate = useNavigate(); const reduceMotion = useReducedMotion();
  const [lessons, setLessons] = useState<Lesson[]>([]); const [progressRows, setProgressRows] = useState<LessonProgress[]>([]); const [attemptRows, setAttemptRows] = useState<QuestionAttempt[]>([]); const [topicProgressRows, setTopicProgressRows] = useState<TopicProgress[]>([]);
  const [loading, setLoading] = useState(true); const [loadError, setLoadError] = useState(false); const [reloadKey, setReloadKey] = useState(0); const [openKey, setOpenKey] = useState<string | null>(null); const [openTopic, setOpenTopic] = useState<string | null>(topics[0]?.id || null);
  useEffect(() => {
    setOpenTopic((current) => topics.some((topic) => topic.id === current) ? current : topics[0]?.id || null);
    setOpenKey(null);
  }, [topics]);
  useEffect(() => {
    if (!user?.id || !topics.length) { setLessons([]); setProgressRows([]); setAttemptRows([]); setTopicProgressRows([]); setLoadError(false); setLoading(false); return; }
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
          const [progress, attempts, topicProgress] = await Promise.all([
            client.from("learn_student_lesson_progress").select("lesson_id,lesson_version,completed").eq("user_id", user.id).in("lesson_id", ids),
            client.from("learn_student_lesson_attempts").select("lesson_id,lesson_version,block_index,is_correct,attempt_context").eq("user_id", user.id).in("lesson_id", ids),
            client.from("learn_student_topic_progress").select("topic_id,lessons_completed,challenge_completed").eq("user_id", user.id).in("topic_id", topics.map((topic) => topic.id)),
          ]);
          if (progress.error) throw progress.error;
          if (attempts.error) throw attempts.error;
          if (topicProgress.error) throw topicProgress.error;
          nextProgress = (progress.data || []) as LessonProgress[];
          nextAttempts = (attempts.data || []) as QuestionAttempt[];
          if (!active) return;
          setTopicProgressRows((topicProgress.data || []) as TopicProgress[]);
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
    const persistedTopicProgress = new Map(topicProgressRows.map((row) => [row.topic_id, row]));
    const completedKeys = new Set(progressRows.filter((row) => row.completed).map((row) => `${row.lesson_id}:${row.lesson_version}`));
    const answered = new Map<string, boolean>();
    const challengeAnswered = new Set<string>();
    attemptRows.forEach((row) => {
      const key = `${row.lesson_id}:${row.lesson_version}:${row.block_index}`;
      answered.set(key, Boolean(answered.get(key) || row.is_correct));
      if (row.attempt_context === "challenge") challengeAnswered.add(key);
    });
    let assigned = false; let total = 0; let completed = 0; let recommendation: RoadNode | null = null;
    const result: TopicSection[] = topics.slice().sort((a, b) => a.sequence_number - b.sequence_number).map((topic) => {
      const topicLessons = lessons.filter((lesson) => lesson.topic_id === topic.id).sort((a, b) => a.sequence_number - b.sequence_number);
      const questionKeys = topicLessons.flatMap((lesson) => questionIndexes(lesson).map((index) => `${lesson.id}:${lesson.version}:${index}`));
      const answeredCount = questionKeys.filter((key) => answered.has(key)).length; const correctCount = questionKeys.filter((key) => answered.get(key) === true).length; const accuracy = answeredCount ? correctCount / answeredCount : 0;
      const challengeAnsweredCount = questionKeys.filter((key) => challengeAnswered.has(key)).length;
      const challengeCompleted = questionKeys.length > 0 && challengeAnsweredCount >= questionKeys.length;
      const challengeQuestionCount = questionKeys.length;
      const completedLessons = topicLessons.filter((lesson) => completedKeys.has(`${lesson.id}:${lesson.version}`)).length;
      const lessonsDone = persistedTopicProgress.get(topic.id)?.lessons_completed ?? (topicLessons.length > 0 && topicLessons.every((lesson) => completedKeys.has(`${lesson.id}:${lesson.version}`))); const mastered = persistedTopicProgress.get(topic.id)?.challenge_completed ?? false; const needsReview = lessonsDone && !mastered && answeredCount >= REVIEW_EVIDENCE_MIN_QUESTIONS && accuracy < REVIEW_ACCURACY_THRESHOLD;
      const nodes: RoadNode[] = topicLessons.map((lesson) => {
        total++; const isDone = completedKeys.has(`${lesson.id}:${lesson.version}`); if (isDone) completed++;
        const state: NodeState = isDone ? mastered ? "mastered" : needsReview ? "review" : "completed" : !assigned ? "active" : "locked";
        if (!isDone && !assigned) assigned = true;
        const node = { key: lesson.id, kind: "lesson" as const, lesson, topic, state, questionCount: questionIndexes(lesson).length }; if (!recommendation && (state === "active" || state === "review")) recommendation = node; return node;
      });
      const challengeLesson = topicLessons.find((lesson) => questionIndexes(lesson).length);
      if (challengeLesson && challengeQuestionCount > 0) nodes.push({ key: `${topic.id}:challenge`, kind: "challenge", lesson: challengeLesson, topic, state: mastered ? "mastered" : needsReview ? "review" : challengeCompleted ? "completed" : lessonsDone ? "available" : "locked", questionCount: challengeQuestionCount });
      return { topic, nodes, mastered, needsReview, lessonCount: topicLessons.length, completedLessons, totalQuestions: questionKeys.length, answeredCount, correctCount, accuracy };
    });
    return { sections: result, totals: { total, completed }, nextNode: recommendation };
  }, [attemptRows, lessons, progressRows, topicProgressRows, topics]);

  if (loading) return <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-5 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Building your learning road…</div>;
  if (loadError) return <Card><CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-muted-foreground">Your learning road could not be loaded. Your saved progress has not been changed.</p><Button variant="outline" onClick={() => setReloadKey((value) => value + 1)}>Try again</Button></CardContent></Card>;
  if (!topics.length) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Topics will appear here when they are published.</CardContent></Card>;
  const percent = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0;
  const openNode = (node: RoadNode) => navigate(node.kind === "challenge" ? `/learn/lesson/${node.lesson.id}?mode=challenge&topicId=${node.topic.id}` : `/learn/lesson/${node.lesson.id}`);
  const jumpToTopic = (topicId: string) => {
    setOpenTopic(topicId);
    setOpenKey(null);
    requestAnimationFrame(() => document.getElementById(`learn-topic-${topicId}`)?.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth", block: "start" }));
  };
  const jumpToCurrent = () => { if (nextNode) jumpToTopic(nextNode.topic.id); };

  return <section className="learn-journey space-y-6" aria-label="Your learning road">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
      <div>
        <p className="text-xs font-bold uppercase text-primary">Your learning road</p>
        <h2 className="mt-1 text-xl font-extrabold">One lesson at a time</h2>
        <p className="mt-2 text-sm text-muted-foreground">{totals.completed} of {totals.total} lessons complete · {percent}%</p>
      </div>
      {nextNode && <Button variant="outline" onClick={jumpToCurrent}><Navigation />Jump to current</Button>}
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Unit lesson completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${percent}%` }} transition={{ duration: reduceMotion ? 0 : .4 }} />
      </div>
    </header>
    {nextNode && <section className="border-b border-border py-4 xl:hidden" aria-label="Recommended next lesson">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><BookOpen className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold uppercase tracking-wide text-primary">{nextNode.state === "review" ? "Recommended review" : "Up next"}</p>
          <h3 className="mt-1 font-extrabold leading-snug">{nextNode.lesson.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{nextNode.topic.title} · {nextNode.lesson.estimated_minutes ? `${nextNode.lesson.estimated_minutes} min` : "Short lesson"}</p>
          <Button className="mt-3 w-full sm:w-auto" onClick={() => openNode(nextNode)}>{nextNode.state === "review" ? <RotateCcw /> : <BookOpen />}{nextNode.state === "review" ? "Review topic" : "Continue learning"}</Button>
        </div>
      </div>
    </section>}
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-6">
        {sections.map((section) => {
          const lessonNodes = section.nodes.filter((node) => node.kind === "lesson");
          const doneCount = lessonNodes.filter((node) => ["completed", "mastered", "review"].includes(node.state)).length;
          const expanded = openTopic === section.topic.id;
          const pathHeight = Math.max(160, (section.nodes.length - 1) * NODE_STEP + 164);
          const d = roadPath(section.nodes.length);
          return <article key={section.topic.id} id={`learn-topic-${section.topic.id}`} className="learn-path-topic scroll-mt-28">
            <Button variant="ghost" onClick={() => setOpenTopic(expanded ? null : section.topic.id)} aria-expanded={expanded} aria-controls={`learn-topic-body-${section.topic.id}`} className={`h-auto w-full justify-between whitespace-normal rounded-lg p-4 text-left sm:p-5 ${section.mastered ? "bg-success/10 text-success hover:bg-success/15" : "bg-primary text-primary-foreground hover:bg-primary-hover"}`}>
              <span className="min-w-0">
                <span className="block text-xs font-bold uppercase opacity-80">Topic {section.topic.sequence_number} · {doneCount}/{section.lessonCount} lessons</span>
                <span className="mt-1 block text-lg font-extrabold leading-snug">{section.topic.title}</span>
                {section.mastered && <span className="mt-2 flex items-center gap-1 text-xs"><Crown />Mastered</span>}
              </span>
              {expanded ? <ChevronUp className="shrink-0" /> : <ChevronDown className="shrink-0" />}
            </Button>
            <AnimatePresence initial={false}>{expanded && <motion.div id={`learn-topic-body-${section.topic.id}`} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : .2 }}>
              {section.topic.description && <p className="px-4 pt-4 text-sm leading-6 text-muted-foreground">{section.topic.description}</p>}
              {section.lessonCount > 0 && <div className="mx-3 mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-border bg-card p-3 sm:mx-4 sm:gap-3 sm:p-4" aria-label={`Learning evidence for ${section.topic.title}`}>
                <div className="min-w-0"><p className="text-lg font-extrabold tabular-nums">{section.completedLessons}/{section.lessonCount}</p><p className="text-[11px] font-semibold leading-4 text-muted-foreground sm:text-xs">Lessons done</p></div>
                <div className="min-w-0"><p className="text-lg font-extrabold tabular-nums">{section.answeredCount}/{section.totalQuestions}</p><p className="text-[11px] font-semibold leading-4 text-muted-foreground sm:text-xs">Questions tried</p></div>
                <div className="min-w-0"><p className="text-lg font-extrabold tabular-nums">{section.answeredCount ? `${Math.round(section.accuracy * 100)}%` : "—"}</p><p className="text-[11px] font-semibold leading-4 text-muted-foreground sm:text-xs">Accuracy</p></div>
                <div className="col-span-3 space-y-1.5"><div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground"><span>Lesson completion</span><span className="tabular-nums">{Math.round((section.completedLessons / section.lessonCount) * 100)}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${(section.completedLessons / section.lessonCount) * 100}%` }} /></div><p className="text-xs leading-5 text-muted-foreground">{section.mastered ? "Mastery achieved: all lessons completed and the topic challenge passed the evidence threshold." : section.needsReview ? "Review recommended: revisit the topic and build toward 80% accuracy across at least 5 distinct questions." : "Completion and mastery are different. Finish the lessons, then demonstrate your understanding in the topic challenge."}</p></div>
              </div>}
              {!section.lessonCount ? <p className="py-8 text-center text-sm text-muted-foreground">Lessons will appear here when they are published.</p> :
                <div className="learn-road-canvas relative mx-auto w-full max-w-[520px] px-1" style={{ height: pathHeight }}>
                  <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${ROAD_WIDTH} ${pathHeight}`} preserveAspectRatio="none" aria-hidden="true">
                    <path d={d} fill="none" className="stroke-muted" strokeWidth="12" strokeLinecap="round" />
                    {section.nodes.slice(0, -1).map((node, index) => {
                      const next = section.nodes[index + 1];
                      const earned = ["completed", "mastered", "review"].includes(node.state) && next && ["completed", "mastered", "review"].includes(next.state);
                      const y = 72 + index * NODE_STEP;
                      return earned ? <motion.path key={node.key} d={`M ${nodeX(index)} ${y} C ${nodeX(index)} ${y + NODE_STEP * .48}, ${nodeX(index + 1)} ${y + NODE_STEP * .52}, ${nodeX(index + 1)} ${y + NODE_STEP}`} fill="none" className="stroke-primary" strokeWidth="7" strokeLinecap="round" initial={false} animate={{ opacity: 1 }} /> : null;
                    })}
                  </svg>
                  <ol className="relative m-0 h-full list-none p-0" aria-label={`Lessons in ${section.topic.title}`}>
                    {section.nodes.map((node, index) => {
                      const isOpen = openKey === node.key;
                      return <li key={node.key} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${nodeX(index) / ROAD_WIDTH * 100}%`, top: 72 + index * NODE_STEP }}>
                        {mobile ? <Sheet open={isOpen} onOpenChange={(open) => setOpenKey(open ? node.key : null)}><SheetTrigger asChild>
                          <Button variant="ghost" aria-label={`${node.kind === "challenge" ? "Topic challenge" : node.lesson.title} — ${stateLabel[node.state]}`} className={`learn-path-node relative grid ${node.kind === "challenge" ? "h-[84px] w-[84px]" : "h-[72px] w-[72px]"} place-items-center rounded-full border-4 p-0 ${stateStyle[node.state]} ${node.state === "active" && !reduceMotion ? "learn-node-active" : ""}`}>
                              <NodeIcon node={node} />
                              {node.state === "active" && <span className="absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-primary/30 bg-card px-2 py-1 text-[10px] font-extrabold uppercase text-primary">Start here</span>}
                            </Button>
                        </SheetTrigger><SheetContent side="bottom" className="learn-node-sheet">
                          <SheetHeader className="pr-12 text-left"><SheetTitle>{node.kind === "challenge" ? `${section.topic.title} · Topic challenge` : node.lesson.title}</SheetTitle><SheetDescription>{stateLabel[node.state]}</SheetDescription></SheetHeader>
                          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 />{node.kind === "challenge" ? `${node.questionCount} questions across this topic` : `${node.lesson.estimated_minutes || "Short"} ${node.lesson.estimated_minutes ? "min" : "lesson"} · ${node.questionCount} questions`}</p>
                          {section.topic.source_reference && <p className="text-xs text-muted-foreground">{section.topic.source_reference}</p>}
                          {node.state === "locked" ? <p className="flex gap-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" />{node.kind === "challenge" ? "Complete this topic's lessons to unlock the challenge." : "Complete the previous lesson in this unit to unlock this lesson."}</p> : <Button className="w-full font-bold" onClick={() => openNode(node)}>{node.kind === "challenge" ? "Start challenge" : ["completed", "mastered", "review"].includes(node.state) ? "Review lesson" : "Start lesson"}</Button>}
                        </SheetContent></Sheet> : <Popover open={isOpen} onOpenChange={(open) => setOpenKey(open ? node.key : null)}><PopoverTrigger asChild>
                          <Button variant="ghost" aria-label={`${node.kind === "challenge" ? "Topic challenge" : node.lesson.title} — ${stateLabel[node.state]}`} className={`learn-path-node relative grid ${node.kind === "challenge" ? "h-[84px] w-[84px]" : "h-[72px] w-[72px]"} place-items-center rounded-full border-4 p-0 ${stateStyle[node.state]} ${node.state === "active" && !reduceMotion ? "learn-node-active" : ""}`}>
                              <NodeIcon node={node} />
                              {node.state === "active" && <span className="absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-primary/30 bg-card px-2 py-1 text-[10px] font-extrabold uppercase text-primary">Start here</span>}
                            </Button>
                        </PopoverTrigger><PopoverContent role="group" aria-label={`${node.lesson.title} details`} side="bottom" sideOffset={14} collisionPadding={16} className="w-[min(17rem,calc(100vw-5rem))] rounded-lg border-2 p-4">
                          <div className="flex items-start justify-between gap-2">
                              <div><p className="text-xs font-bold text-primary">{stateLabel[node.state]}</p><h4 className="mt-1 font-extrabold leading-snug">{node.kind === "challenge" ? `${section.topic.title} · Topic challenge` : node.lesson.title}</h4></div>
                              <Button variant="ghost" size="icon" className="h-11 min-h-11 w-11 shrink-0" aria-label="Close details" onClick={() => setOpenKey(null)}><X /></Button>
                            </div>
                            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Clock3 />{node.kind === "challenge" ? `${node.questionCount} questions across this topic` : `${node.lesson.estimated_minutes || "Short"} ${node.lesson.estimated_minutes ? "min" : "lesson"} · ${node.questionCount} questions`}</p>
                            {section.topic.source_reference && <p className="mt-2 text-xs text-muted-foreground">{section.topic.source_reference}</p>}
                            {node.state === "locked" ? <p className="mt-4 flex gap-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" />{node.kind === "challenge" ? "Complete this topic's lessons to unlock the challenge." : "Complete the previous lesson in this unit to unlock this lesson."}</p> : <Button className="mt-4 w-full font-bold" onClick={() => openNode(node)}>{node.kind === "challenge" ? "Start challenge" : ["completed", "mastered", "review"].includes(node.state) ? "Review lesson" : "Start lesson"}</Button>}
                        </PopoverContent></Popover>}
                        <span title={node.kind === "challenge" ? "Topic challenge" : node.lesson.title} className="pointer-events-none absolute left-1/2 top-full mt-3 w-[min(10rem,42vw)] -translate-x-1/2 text-center text-xs font-semibold leading-4 text-muted-foreground line-clamp-2">{node.kind === "challenge" ? "Topic challenge" : node.lesson.title}</span>
                      </li>;
                    })}
                  </ol>
                </div>}
              {section.answeredCount > 0 && <p className="pb-4 text-center text-xs text-muted-foreground">{Math.round(section.accuracy * 100)}% topic practice accuracy</p>}
            </motion.div>}</AnimatePresence>
          </article>;
        })}
      </div>
      <aside className="space-y-6 xl:sticky xl:top-28">
        {nextNode && <section className="hidden space-y-3 border-b border-border pb-6 xl:block">
          <p className="text-xs font-bold uppercase text-primary">{nextNode.state === "review" ? "Recommended review" : "Up next"}</p>
          <h3 className="text-lg font-bold leading-snug">{nextNode.lesson.title}</h3>
          <p className="text-sm text-muted-foreground">{nextNode.topic.title}</p>
          <Button className="w-full" onClick={() => openNode(nextNode)}>{nextNode.state === "review" ? <RotateCcw /> : <BookOpen />}{nextNode.state === "review" ? "Review topic" : "Continue learning"}</Button>
        </section>}
        <section className="border-t border-border pt-5">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-muted-foreground">Road guide</h3>
          <ul className="mt-3 space-y-3 text-sm">
            <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full border-2 border-primary bg-primary text-primary-foreground"><BookOpen className="h-4 w-4" /></span><span><strong>Up next</strong><span className="block text-xs text-muted-foreground">Your recommended lesson</span></span></li>
            <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full border-2 border-primary bg-card text-primary"><Check className="h-4 w-4" /></span><span><strong>Completed</strong><span className="block text-xs text-muted-foreground">Finished and saved</span></span></li>
            <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full border-2 border-accent bg-accent text-accent-foreground"><Star className="h-4 w-4" /></span><span><strong>Mastered</strong><span className="block text-xs text-muted-foreground">Evidence threshold reached</span></span></li>
            <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full border-2 border-muted bg-muted text-muted-foreground"><LockKeyhole className="h-4 w-4" /></span><span><strong>Challenge locked</strong><span className="block text-xs text-muted-foreground">Finish the topic lessons first</span></span></li>
          </ul>
        </section>
        <nav aria-label="Unit topics" className="space-y-2">
          <h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">In this unit</h3>
          {sections.map((section) => <Button key={section.topic.id} variant="ghost" className={`h-auto w-full justify-start whitespace-normal p-3 text-left ${openTopic === section.topic.id ? "bg-primary/10 text-primary" : "text-muted-foreground"}`} onClick={() => jumpToTopic(section.topic.id)}>
            {section.mastered ? <Crown /> : <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-border text-xs">{section.topic.sequence_number}</span>}
            <span className="min-w-0">{section.topic.title}</span>
          </Button>)}
        </nav>
        <p className="flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground"><Target className="h-4 w-4" />{sections.filter((section) => section.mastered).length} topics mastered</p>
      </aside>
    </div>
  </section>;
}

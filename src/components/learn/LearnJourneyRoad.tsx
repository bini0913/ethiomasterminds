import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookOpen, Check, Crown, Loader2, LockKeyhole, RotateCcw, Star, Swords, X } from "lucide-react";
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

const NODE_STEP = 116;
const ROAD_WIDTH = 320;
const ROAD_CENTER = ROAD_WIDTH / 2;
const ROAD_SWING = 76;

const questionIndexes = (lesson: Lesson) =>
  lesson.content?.schemaVersion === 2 && Array.isArray(lesson.content.blocks)
    ? lesson.content.blocks.map((block: any, index: number) => (block.type === "question" ? index : -1)).filter((index: number) => index >= 0)
    : [];

const stateStyle: Record<NodeState, string> = {
  locked: "bg-muted text-muted-foreground border-border shadow-[0_5px_0_hsl(var(--border))]",
  available: "bg-card text-primary border-primary/70 shadow-[0_5px_0_hsl(var(--primary)/0.24)] hover:border-primary hover:shadow-[0_7px_0_hsl(var(--primary)/0.28)]",
  active: "bg-primary text-primary-foreground border-primary shadow-[0_5px_0_hsl(var(--primary)/0.35)] ring-8 ring-primary/10",
  completed: "bg-primary text-primary-foreground border-primary shadow-[0_5px_0_hsl(var(--primary)/0.3)]",
  mastered: "bg-accent text-accent-foreground border-accent shadow-[0_5px_0_hsl(var(--accent)/0.35)]",
  review: "bg-destructive text-destructive-foreground border-destructive shadow-[0_5px_0_hsl(var(--destructive)/0.25)]",
};
const stateLabel: Record<NodeState, string> = {
  locked: "Locked", available: "Ready to learn", active: "Suggested next", completed: "Completed", mastered: "Mastered", review: "Review recommended",
};

function nodeX(index: number) {
  return ROAD_CENTER + Math.sin(index * 0.92) * ROAD_SWING;
}

function roadPath(count: number) {
  if (count < 2) return "";
  return Array.from({ length: count - 1 }, (_, index) => {
    const x1 = nodeX(index);
    const x2 = nodeX(index + 1);
    const y1 = 54 + index * NODE_STEP;
    const y2 = 54 + (index + 1) * NODE_STEP;
    const curve = NODE_STEP * 0.48;
    return index === 0
      ? `M ${x1} ${y1} C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}`
      : `C ${x1} ${y1 + curve}, ${x2} ${y2 - curve}, ${x2} ${y2}`;
  }).join(" ");
}

export default function LearnJourneyRoad({ topics }: { topics: Topic[] }) {
  const { user } = useUser();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progressRows, setProgressRows] = useState<LessonProgress[]>([]);
  const [attemptRows, setAttemptRows] = useState<QuestionAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id || !topics.length) {
      setLessons([]); setProgressRows([]); setAttemptRows([]); setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      const client = db as any;
      const lessonResponse = await client.from("learn_published_lessons")
        .select("id,topic_id,title,sequence_number,content,version,estimated_minutes")
        .in("topic_id", topics.map((topic) => topic.id))
        .order("sequence_number", { ascending: true });
      if (!active) return;
      const published = (lessonResponse.data || []) as Lesson[];
      setLessons(published);
      const ids = published.map((lesson) => lesson.id);
      if (ids.length && !lessonResponse.error) {
        const [progress, attempts] = await Promise.all([
          client.from("learn_student_lesson_progress").select("lesson_id,lesson_version,completed").eq("user_id", user.id).in("lesson_id", ids),
          client.from("learn_student_lesson_attempts").select("lesson_id,lesson_version,block_index,is_correct").eq("user_id", user.id).in("lesson_id", ids),
        ]);
        if (!active) return;
        setProgressRows((progress.data || []) as LessonProgress[]);
        setAttemptRows((attempts.data || []) as QuestionAttempt[]);
      } else {
        setProgressRows([]); setAttemptRows([]);
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [topics, user?.id]);

  const { sections, totals } = useMemo(() => {
    const completedKeys = new Set(progressRows.filter((row) => row.completed).map((row) => `${row.lesson_id}:${row.lesson_version}`));
    const answered = new Map<string, boolean>();
    attemptRows.forEach((row) => {
      const key = `${row.lesson_id}:${row.lesson_version}:${row.block_index}`;
      answered.set(key, Boolean(answered.get(key) || row.is_correct));
    });
    let activeAssigned = false;
    let total = 0;
    let completed = 0;
    const ordered = topics.slice().sort((a, b) => a.sequence_number - b.sequence_number);
    const result = ordered.map((topic) => {
      const topicLessons = lessons.filter((lesson) => lesson.topic_id === topic.id).sort((a, b) => a.sequence_number - b.sequence_number);
      const questionKeys = topicLessons.flatMap((lesson) => questionIndexes(lesson).map((index) => `${lesson.id}:${lesson.version}:${index}`));
      const answeredCount = questionKeys.filter((key) => answered.has(key)).length;
      const correctCount = questionKeys.filter((key) => answered.get(key) === true).length;
      const accuracy = answeredCount ? correctCount / answeredCount : 0;
      const lessonsDone = topicLessons.length > 0 && topicLessons.every((lesson) => completedKeys.has(`${lesson.id}:${lesson.version}`));
      // Mastery is deliberately evidence-based: all lessons completed plus at least five
      // distinct published questions answered with 80% accuracy. Completion alone is not mastery.
      const mastered = lessonsDone && answeredCount >= 5 && accuracy >= 0.8;
      const needsReview = lessonsDone && answeredCount >= 5 && accuracy < 0.6;
      const challengeCompleted = questionKeys.length > 0 && answeredCount >= questionKeys.length;
      const nodes: RoadNode[] = topicLessons.map((lesson) => {
        total++;
        const isDone = completedKeys.has(`${lesson.id}:${lesson.version}`);
        if (isDone) completed++;
        let state: NodeState;
        if (isDone) state = mastered ? "mastered" : needsReview ? "review" : "completed";
        else if (!activeAssigned) { activeAssigned = true; state = "active"; }
        else state = "available";
        return { key: lesson.id, kind: "lesson", lesson, topic, state, questionCount: questionIndexes(lesson).length };
      });
      const challengeLesson = topicLessons.find((lesson) => questionIndexes(lesson).length);
      const challengeQuestionCount = topicLessons.reduce((count, lesson) => count + questionIndexes(lesson).length, 0);
      if (challengeLesson && challengeQuestionCount > 0) {
        nodes.push({
          key: `${topic.id}:challenge`,
          kind: "challenge",
          lesson: challengeLesson,
          topic,
          state: mastered ? "mastered" : needsReview ? "review" : challengeCompleted ? "completed" : lessonsDone ? "available" : "locked",
          questionCount: challengeQuestionCount,
        });
      }
      return { topic, nodes, mastered, needsReview, lessonCount: topicLessons.length, answeredCount, accuracy };
    });
    return { sections: result, totals: { total, completed } };
  }, [attemptRows, lessons, progressRows, topics]);

  if (loading) return <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-5 text-sm text-muted-foreground" role="status"><Loader2 className="h-4 w-4 animate-spin" />Building your learning road…</div>;
  if (!topics.length) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Topics will appear here when they are published.</CardContent></Card>;

  const percent = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0;
  const openNode = (node: RoadNode) => navigate(node.kind === "challenge"
    ? `/learn/lesson/${node.lesson.id}?mode=challenge&topicId=${node.topic.id}`
    : `/learn/lesson/${node.lesson.id}`);

  return <section className="learn-journey space-y-7" aria-label="Your learning road">
    <div className="learn-road-summary flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-muted-foreground">Your learning journey</p>
        <p className="mt-1 text-lg font-extrabold tracking-tight">{totals.completed} <span className="font-semibold text-muted-foreground">of {totals.total} lessons completed</span></p>
        <p className="mt-1 text-xs text-muted-foreground">Explore any available lesson. Your progress stays saved.</p>
      </div>
      <div className="relative h-14 w-14 shrink-0" aria-label={`${percent}% of lessons completed`}>
        <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90" role="img" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="3.5" />
          <motion.circle cx="18" cy="18" r="15.5" fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="97.4" initial={reduceMotion ? false : { strokeDashoffset: 97.4 }} animate={{ strokeDashoffset: 97.4 - (percent / 100) * 97.4 }} transition={{ duration: reduceMotion ? 0 : 0.8, ease: "easeOut" }} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold tabular-nums">{percent}%</span>
      </div>
    </div>

    {sections.map(({ topic, nodes, mastered, needsReview, lessonCount, answeredCount, accuracy }) => {
      const lessonNodes = nodes.filter((node) => node.kind === "lesson");
      const pathHeight = Math.max(104, (nodes.length - 1) * NODE_STEP + 108);
      const d = roadPath(nodes.length);
      const doneCount = lessonNodes.filter((node) => ["completed", "mastered", "review"].includes(node.state)).length;
      const pathProgress = nodes.length > 1 ? Math.min(1, doneCount / Math.max(1, lessonNodes.length)) : 0;
      return <article key={topic.id} className="learn-topic-journey overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
        <header className={`relative overflow-hidden p-4 sm:p-5 ${mastered ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground"}`}>
          <div className="absolute -right-8 -top-12 h-36 w-36 rounded-full border-[22px] border-current opacity-[.07]" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[.16em] opacity-80">Topic {topic.sequence_number}{mastered ? " · Mastered" : needsReview ? " · Review recommended" : ""}</p>
              <h3 className="mt-1 text-lg font-extrabold leading-tight sm:text-xl">{topic.title}</h3>
              {topic.description && <p className="mt-1.5 max-w-xl text-sm leading-5 opacity-85">{topic.description}</p>}
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15"><BookOpen className="h-5 w-5" /></span>
          </div>
          <div className="relative mt-4 flex items-center gap-3 text-xs font-semibold">
            <span>{doneCount}/{lessonCount} lessons</span>
            {answeredCount > 0 && <span>{Math.round(accuracy * 100)}% practice accuracy</span>}
            {mastered && <span className="inline-flex items-center gap-1"><Crown className="h-3.5 w-3.5" />Mastered</span>}
          </div>
        </header>

        {lessonCount === 0 ? (
          <div className="p-5 text-center text-sm text-muted-foreground">Lessons will appear here when they are published.</div>
        ) : (
          <div className="learn-road-canvas relative mx-auto w-full max-w-[420px] px-3 py-5 sm:px-6" style={{ height: pathHeight + 44 }}>
            <svg className="pointer-events-none absolute inset-x-0 top-0 h-full w-full overflow-visible" viewBox={`0 0 ${ROAD_WIDTH} ${pathHeight}`} preserveAspectRatio="none" aria-hidden="true">
              <path d={d} fill="none" stroke="hsl(var(--muted))" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
              <path d={d} fill="none" stroke="hsl(var(--primary) / .20)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              <motion.path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${pathProgress} 1`} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduceMotion ? 0 : 0.7 }} />
            </svg>
            <ol className="relative m-0 h-full list-none p-0" aria-label={`Lessons in ${topic.title}`}>
              {nodes.map((node, index) => {
                const x = nodeX(index);
                const y = 54 + index * NODE_STEP;
                const Icon = node.state === "locked" ? LockKeyhole : node.kind === "challenge" ? (node.state === "mastered" ? Crown : Swords) : node.state === "mastered" ? Star : node.state === "completed" ? Check : node.state === "review" ? RotateCcw : BookOpen;
                const isOpen = openKey === node.key;
                const canOpen = node.state !== "locked";
                return <li key={node.key} className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${(x / ROAD_WIDTH) * 100}%`, top: y }}>
                  {node.state === "active" && <span className="mb-2 rounded-full border border-primary/30 bg-card px-3 py-1 text-[10px] font-extrabold uppercase tracking-[.14em] text-primary shadow-sm">Up next</span>}
                  <motion.button
                    type="button"
                    aria-label={`${node.kind === "challenge" ? "Topic challenge" : node.lesson.title} — ${stateLabel[node.state]}`}
                    aria-expanded={isOpen}
                    aria-haspopup="dialog"
                    onClick={() => setOpenKey(isOpen ? null : node.key)}
                    whileHover={reduceMotion || !canOpen ? undefined : { y: -3, scale: 1.04 }}
                    whileTap={reduceMotion || !canOpen ? undefined : { y: 2, scale: .97 }}
                    className={`relative grid place-items-center rounded-full border-[4px] transition-[box-shadow,background-color,border-color] duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card ${node.kind === "challenge" ? "h-[76px] w-[76px]" : "h-[66px] w-[66px]"} ${stateStyle[node.state]} ${node.state === "active" && !reduceMotion ? "learn-node-active" : ""}`}
                  >
                    <Icon className={node.kind === "challenge" ? "h-8 w-8" : "h-7 w-7"} strokeWidth={2.5} />
                    {node.state === "mastered" && <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full border-2 border-card bg-accent text-accent-foreground"><Crown className="h-3 w-3" /></span>}
                  </motion.button>
                  <AnimatePresence>
                    {isOpen && <motion.div
                      role="dialog"
                      aria-label={node.kind === "challenge" ? "Topic challenge details" : `${node.lesson.title} details`}
                      initial={reduceMotion ? false : { opacity: 0, y: -5, scale: .97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: .97 }}
                      transition={{ duration: reduceMotion ? 0 : .16 }}
                      className="absolute left-1/2 top-full z-30 mt-3 w-[min(17rem,calc(100vw-3.5rem))] -translate-x-1/2 rounded-2xl border border-border bg-popover p-4 text-left text-popover-foreground shadow-xl"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-muted-foreground">{stateLabel[node.state]}</p><p className="mt-1 font-bold leading-snug">{node.kind === "challenge" ? `${topic.title} · Topic practice` : node.lesson.title}</p></div>
                        <button type="button" aria-label="Close details" onClick={() => setOpenKey(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="h-4 w-4" /></button>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">
                        {node.kind === "challenge" ? `${node.questionCount} questions across this topic` : `${node.lesson.estimated_minutes ? `${node.lesson.estimated_minutes} min` : "Short lesson"}${node.questionCount ? ` · ${node.questionCount} practice question${node.questionCount === 1 ? "" : "s"}` : ""}`}
                      </p>
                      {node.state === "locked"
                        ? <p className="mt-3 flex items-center gap-2 rounded-xl bg-muted p-3 text-xs font-medium text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" />Complete the topic lessons to unlock this practice.</p>
                        : <Button className="mt-3 min-h-11 w-full font-bold" onClick={() => openNode(node)}>{node.state === "active" || node.state === "available" ? "Start learning" : node.state === "review" ? "Review topic" : node.kind === "challenge" ? "Practice again" : "Revisit lesson"}</Button>}
                    </motion.div>}
                  </AnimatePresence>
                </li>;
              })}
            </ol>
          </div>
        )}
      </article>;
    })}
  </section>;
}

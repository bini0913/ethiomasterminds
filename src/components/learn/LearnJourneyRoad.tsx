import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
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

const questionIndexes = (lesson: Lesson) =>
  lesson.content?.schemaVersion === 2 && Array.isArray(lesson.content.blocks)
    ? lesson.content.blocks.map((b: any, i: number) => (b.type === "question" ? i : -1)).filter((i: number) => i >= 0)
    : [];

const stateStyle: Record<NodeState, string> = {
  locked: "bg-muted text-muted-foreground border-border shadow-[0_6px_0_hsl(var(--border))]",
  available: "bg-card text-primary border-primary shadow-[0_6px_0_hsl(var(--primary)/0.45)]",
  active: "bg-primary text-primary-foreground border-primary shadow-[0_6px_0_hsl(var(--primary)/0.55)] ring-8 ring-primary/15",
  completed: "bg-primary text-primary-foreground border-primary shadow-[0_6px_0_hsl(var(--primary)/0.55)]",
  mastered: "bg-accent text-accent-foreground border-accent shadow-[0_6px_0_hsl(var(--accent)/0.6)]",
  review: "bg-destructive text-destructive-foreground border-destructive shadow-[0_6px_0_hsl(var(--destructive)/0.5)]",
};
const stateLabel: Record<NodeState, string> = {
  locked: "Locked", available: "Ready", active: "Up next", completed: "Completed", mastered: "Mastered", review: "Review needed",
};

export default function LearnJourneyRoad({ topics }: { topics: Topic[] }) {
  const { user } = useUser();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progressRows, setProgressRows] = useState<LessonProgress[]>([]);
  const [attemptRows, setAttemptRows] = useState<QuestionAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [openKey, setOpenKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id || !topics.length) { setLessons([]); setProgressRows([]); setAttemptRows([]); setLoading(false); return; }
    let active = true;
    const load = async () => {
      setLoading(true);
      const client = db as any;
      const lessonResponse = await client.from("learn_published_lessons")
        .select("id,topic_id,title,sequence_number,content,version,estimated_minutes")
        .in("topic_id", topics.map((t) => t.id))
        .order("sequence_number", { ascending: true });
      if (!active) return;
      const published = (lessonResponse.data || []) as Lesson[];
      setLessons(published);
      const ids = published.map((l) => l.id);
      if (ids.length && !lessonResponse.error) {
        const [p, a] = await Promise.all([
          client.from("learn_student_lesson_progress").select("lesson_id,lesson_version,completed").eq("user_id", user.id).in("lesson_id", ids),
          client.from("learn_student_lesson_attempts").select("lesson_id,lesson_version,block_index,is_correct").eq("user_id", user.id).in("lesson_id", ids),
        ]);
        if (!active) return;
        setProgressRows((p.data || []) as LessonProgress[]);
        setAttemptRows((a.data || []) as QuestionAttempt[]);
      } else { setProgressRows([]); setAttemptRows([]); }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [topics, user?.id]);

  const { sections, totals } = useMemo(() => {
    const done = new Set(progressRows.filter((r) => r.completed).map((r) => `${r.lesson_id}:${r.lesson_version}`));
    const attempts = new Map<string, boolean>();
    attemptRows.forEach((r) => { const k = `${r.lesson_id}:${r.lesson_version}:${r.block_index}`; attempts.set(k, Boolean(attempts.get(k) || r.is_correct)); });
    let activeAssigned = false;
    let total = 0, completed = 0;
    const ordered = topics.slice().sort((a, b) => a.sequence_number - b.sequence_number);
    const result = ordered.map((topic) => {
      const tl = lessons.filter((l) => l.topic_id === topic.id).sort((a, b) => a.sequence_number - b.sequence_number);
      const qs = tl.flatMap((l) => questionIndexes(l).map((i: number) => `${l.id}:${l.version}:${i}`));
      const answered = qs.filter((k) => attempts.has(k)).length;
      const correct = qs.filter((k) => attempts.get(k) === true).length;
      const lessonsDone = tl.length > 0 && tl.every((l) => done.has(`${l.id}:${l.version}`));
      const challengePassed = qs.length === 0 || (answered === qs.length && correct / qs.length >= 0.7);
      const challengeFailed = qs.length > 0 && answered === qs.length && !challengePassed;
      const mastered = lessonsDone && challengePassed;
      const nodes: RoadNode[] = tl.map((lesson) => {
        total++;
        const isDone = done.has(`${lesson.id}:${lesson.version}`);
        let state: NodeState;
        if (isDone) { completed++; state = mastered ? "mastered" : challengeFailed ? "review" : "completed"; }
        else if (!activeAssigned) { activeAssigned = true; state = "active"; }
        else state = "locked";
        return { key: lesson.id, kind: "lesson", lesson, topic, state, questionCount: questionIndexes(lesson).length };
      });
      if (qs.length && tl.length) {
        const challengeLesson = tl.find((l) => questionIndexes(l).length) as Lesson;
        let state: NodeState;
        if (challengePassed) state = "mastered";
        else if (challengeFailed) state = "review";
        else if (lessonsDone && !activeAssigned) { activeAssigned = true; state = "active"; }
        else state = lessonsDone ? "available" : "locked";
        nodes.push({ key: `${topic.id}:challenge`, kind: "challenge", lesson: challengeLesson, topic, state, questionCount: qs.length });
      }
      return { topic, nodes, mastered, lessonCount: tl.length };
    });
    return { sections: result, totals: { total, completed } };
  }, [attemptRows, lessons, progressRows, topics]);

  if (loading) return <div className="flex items-center gap-2 py-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Building your learning road…</div>;
  if (!topics.length) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Topics will appear here when they are published.</CardContent></Card>;

  const pct = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0;
  let globalIndex = 0;

  const openNode = (node: RoadNode) => {
    if (node.kind === "challenge") navigate(`/learn/lesson/${node.lesson.id}?mode=challenge`);
    else navigate(`/learn/lesson/${node.lesson.id}`);
  };

  return <section className="space-y-6" aria-label="Your learning road">
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/40 p-4">
      <div><p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Your learning road</p><p className="mt-1 text-sm font-semibold">{totals.completed} of {totals.total} lessons complete</p></div>
      <div className="relative h-12 w-12 shrink-0">
        <svg viewBox="0 0 36 36" className="h-12 w-12 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="4" /><circle cx="18" cy="18" r="15.5" fill="none" className="stroke-primary" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} /></svg>
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums">{pct}%</span>
      </div>
    </div>

    {sections.map(({ topic, nodes, mastered, lessonCount }) => (
      <div key={topic.id} className="space-y-6">
        <div className={`rounded-2xl p-4 ${mastered ? "bg-accent text-accent-foreground" : "bg-primary text-primary-foreground"}`}>
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-80">Topic {topic.sequence_number}{mastered ? " · Mastered" : ""}</p>
          <h4 className="text-lg font-extrabold leading-tight">{topic.title}</h4>
          {topic.description && <p className="mt-1 line-clamp-2 text-sm opacity-90">{topic.description}</p>}
        </div>
        {lessonCount === 0 ? (
          <div className="mx-auto flex w-fit items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4" />Lessons coming soon</div>
        ) : (
          <ol className="relative mx-auto flex max-w-sm flex-col items-center gap-7 py-2">
            {nodes.map((node) => {
              const offset = Math.round(Math.sin(globalIndex * 0.95) * 72);
              globalIndex++;
              const Icon = node.state === "locked" ? LockKeyhole : node.kind === "challenge" ? (node.state === "mastered" ? Crown : Swords) : node.state === "mastered" ? Star : node.state === "completed" ? Check : node.state === "review" ? RotateCcw : BookOpen;
              const open = openKey === node.key;
              return <li key={node.key} className="relative flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
                {node.state === "active" && <span className="mb-2 animate-bounce rounded-xl border-2 border-primary bg-card px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-primary">Start</span>}
                <button
                  type="button"
                  aria-label={`${node.kind === "challenge" ? "Topic challenge" : node.lesson.title} — ${stateLabel[node.state]}`}
                  aria-expanded={open}
                  onClick={() => setOpenKey(open ? null : node.key)}
                  className={`flex items-center justify-center rounded-full border-4 transition-transform active:translate-y-1 active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring ${node.kind === "challenge" ? "h-20 w-20" : "h-16 w-16"} ${stateStyle[node.state]}`}
                >
                  <Icon className={node.kind === "challenge" ? "h-8 w-8" : "h-7 w-7"} strokeWidth={2.5} />
                </button>
                <AnimatePresence>
                  {open && <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.96 }} transition={{ duration: 0.16 }}
                    className="absolute top-full z-20 mt-3 w-64 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl"
                    style={{ transform: `translateX(${-offset / 2}px)` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div><p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{stateLabel[node.state]}</p><p className="mt-0.5 font-bold leading-snug">{node.kind === "challenge" ? `${topic.title} challenge` : node.lesson.title}</p></div>
                      <button type="button" aria-label="Close" onClick={() => setOpenKey(null)} className="rounded-full p-1 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {node.kind === "challenge" ? `${node.questionCount} questions · score 70% to master this topic` : `${node.lesson.estimated_minutes ? `${node.lesson.estimated_minutes} min` : "Short lesson"}${node.questionCount ? ` · ${node.questionCount} practice question${node.questionCount === 1 ? "" : "s"}` : ""}`}
                    </p>
                    {node.state === "locked"
                      ? <p className="mt-3 flex items-center gap-1.5 rounded-xl bg-muted p-2 text-xs font-medium text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5" />{node.kind === "challenge" ? "Finish every lesson in this topic first." : "Finish the lesson before this one to unlock."}</p>
                      : <Button className="mt-3 w-full font-bold" onClick={() => openNode(node)}>{node.state === "active" || node.state === "available" ? "Start" : node.state === "review" ? "Review" : "Practice again"}</Button>}
                  </motion.div>}
                </AnimatePresence>
              </li>;
            })}
          </ol>
        )}
      </div>
    ))}
  </section>;
}

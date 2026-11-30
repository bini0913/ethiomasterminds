import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, CheckCircle2, CircleHelp, Loader2, LockKeyhole, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";

type Topic = { id: string; title: string; description: string; sequence_number: number; source_reference: string };
type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; content: Record<string, any>; version: number };
type LessonProgress = { lesson_id: string; lesson_version: number; completed: boolean };
type QuestionAttempt = { lesson_id: string; lesson_version: number; block_index: number; is_correct: boolean };

export default function LearnJourneyRoad({ topics }: { topics: Topic[] }) {
  const { user } = useUser();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progressRows, setProgressRows] = useState<LessonProgress[]>([]);
  const [attemptRows, setAttemptRows] = useState<QuestionAttempt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id || !topics.length) {
      setLessons([]);
      setProgressRows([]);
      setAttemptRows([]);
      setLoading(false);
      return;
    }
    let active = true;
    const topicIds = topics.map((topic) => topic.id);
    const load = async () => {
      setLoading(true);
      const client = db as any;
      const lessonResponse = await client.from("learn_published_lessons")
        .select("id,topic_id,title,sequence_number,content,version")
        .in("topic_id", topicIds)
        .order("sequence_number", { ascending: true });
      if (!active) return;
      const publishedLessons = (lessonResponse.data || []) as Lesson[];
      setLessons(publishedLessons);
      const lessonIds = publishedLessons.map((lesson) => lesson.id);
      if (lessonIds.length && !lessonResponse.error) {
        const [progressResponse, attemptsResponse] = await Promise.all([
          client.from("learn_student_lesson_progress")
            .select("lesson_id,lesson_version,completed")
            .eq("user_id", user.id)
            .in("lesson_id", lessonIds),
          client.from("learn_student_lesson_attempts")
            .select("lesson_id,lesson_version,block_index,is_correct")
            .eq("user_id", user.id)
            .in("lesson_id", lessonIds),
        ]);
        if (!active) return;
        setProgressRows((progressResponse.data || []) as LessonProgress[]);
        setAttemptRows((attemptsResponse.data || []) as QuestionAttempt[]);
      } else {
        setProgressRows([]);
        setAttemptRows([]);
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [topics, user?.id]);

  const lessonsByTopic = useMemo(() => {
    const grouped = new Map<string, Lesson[]>();
    lessons.forEach((lesson) => grouped.set(lesson.topic_id, [...(grouped.get(lesson.topic_id) || []), lesson]));
    return grouped;
  }, [lessons]);

  const completedLessonKeys = useMemo(
    () => new Set(progressRows.filter((row) => row.completed).map((row) => `${row.lesson_id}:${row.lesson_version}`)),
    [progressRows],
  );

  // Recalculate against the currently published lesson versions. A new publication
  // cannot inherit completion from an older lesson version or stale topic summary.
  const completedTopics = useMemo(() => {
    const progress = new Map(progressRows.map((row) => [`${row.lesson_id}:${row.lesson_version}`, row.completed]));
    const attempts = new Map<string, boolean>();
    attemptRows.forEach((row) => {
      const key = `${row.lesson_id}:${row.lesson_version}:${row.block_index}`;
      attempts.set(key, Boolean(attempts.get(key) || row.is_correct));
    });
    return topics.filter((topic) => {
      const topicLessons = lessonsByTopic.get(topic.id) || [];
      if (!topicLessons.length) return false;
      const lessonsDone = topicLessons.every((lesson) => progress.get(`${lesson.id}:${lesson.version}`) === true);
      const questions = topicLessons.flatMap((lesson) =>
        lesson.content?.schemaVersion === 2 && Array.isArray(lesson.content.blocks)
          ? lesson.content.blocks.map((block: any, index: number) => block.type === "question" ? { lesson, index } : null).filter(Boolean) as Array<{ lesson: Lesson; index: number }>
          : []
      );
      const answered = questions.filter(({ lesson, index }) => attempts.has(`${lesson.id}:${lesson.version}:${index}`));
      const correct = questions.filter(({ lesson, index }) => attempts.get(`${lesson.id}:${lesson.version}:${index}`) === true);
      const challengeDone = questions.length === 0 || (answered.length === questions.length && correct.length / questions.length >= 0.7);
      return lessonsDone && challengeDone;
    }).map((topic) => topic.id);
  }, [attemptRows, lessonsByTopic, progressRows, topics]);

  if (loading) return <div className="flex items-center gap-2 py-5 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Building your learning road…</div>;
  if (!topics.length) return <Card><CardContent className="p-5 text-sm text-muted-foreground">Topics will appear here when they are published.</CardContent></Card>;

  return <section className="space-y-4">
    <div>
      <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /><h3 className="font-bold">Your learning road</h3></div>
      <p className="mt-1 text-sm text-muted-foreground">Choose your next lesson. Finish the topic and its questions to grow the completed road.</p>
    </div>
    <div className="relative space-y-5">
      <div aria-hidden="true" className="absolute bottom-8 left-[1.25rem] top-8 w-[3px] rounded-full bg-muted" />
      {topics.slice().sort((a, b) => a.sequence_number - b.sequence_number).map((topic, index) => {
        const topicLessons = lessonsByTopic.get(topic.id) || [];
        const complete = completedTopics.includes(topic.id);
        return <div key={topic.id} className="relative pl-12">
          <span aria-hidden="true" className={`absolute left-[1.1rem] top-0 h-full w-[6px] rounded-full ${complete ? "bg-primary" : "bg-transparent"}`} />
          <span aria-hidden="true" className={`absolute left-[.55rem] top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border-4 ${complete ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/30 bg-background text-muted-foreground"}`}>
            {complete ? <CheckCircle2 className="h-4 w-4" /> : <span className="text-[10px] font-bold">{index + 1}</span>}
          </span>
          <Card className={complete ? "border-primary/35 bg-primary/5" : "border-border"}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Topic {topic.sequence_number}</p><h4 className="text-base font-bold">{topic.title}</h4></div>
                <Badge variant={complete ? "default" : "outline"}>{complete ? "Completed" : topicLessons.length ? "Available" : "Coming soon"}</Badge>
              </div>
              {topic.description && <p className="text-sm text-muted-foreground">{topic.description}</p>}
              {topicLessons.length ? <div className="flex flex-wrap gap-2">
                {topicLessons.map((lesson) => <div key={lesson.id} className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => navigate(`/learn/lesson/${lesson.id}`)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/10"><BookOpen className="h-4 w-4" />{lesson.title}</button>
                  {lesson.content?.schemaVersion === 2 && lesson.content.blocks?.some((block: any) => block.type === "question") && <button type="button" disabled={!completedLessonKeys.has(`${lesson.id}:${lesson.version}`)} onClick={() => navigate(`/learn/lesson/${lesson.id}?mode=challenge`)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-800 enabled:hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-200">{completedLessonKeys.has(`${lesson.id}:${lesson.version}`) ? <CircleHelp className="h-4 w-4" /> : <LockKeyhole className="h-4 w-4" />}{completedLessonKeys.has(`${lesson.id}:${lesson.version}`) ? "Questions" : "Finish lesson first"}</button>}
                </div>)}
              </div> : <span className="inline-flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4" />No published lessons yet</span>}
              {topicLessons.length > 0 && <p className="text-xs text-muted-foreground">{topicLessons.length} published lesson{topicLessons.length === 1 ? "" : "s"} · {topicLessons.some((lesson) => lesson.content?.schemaVersion === 2 && lesson.content.blocks?.some((block: any) => block.type === "question")) ? "question challenge available" : "questions not published yet"}</p>}
            </CardContent>
          </Card>
        </div>;
      })}
    </div>
  </section>;
}

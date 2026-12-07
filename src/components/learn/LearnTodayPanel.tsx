import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Flame, Minus, Play, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";

const DEFAULT_DAILY_LESSON_GOAL = 3;
const MIN_DAILY_LESSON_GOAL = 1;
const MAX_DAILY_LESSON_GOAL = 10;

type Continue = { lessonId: string; title: string } | null;

export default function LearnTodayPanel() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [streak, setStreak] = useState(0);
  const [today, setToday] = useState(0);
  const [resume, setResume] = useState<Continue>(null);
  const [dailyGoal, setDailyGoal] = useState(DEFAULT_DAILY_LESSON_GOAL);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setDailyGoal(DEFAULT_DAILY_LESSON_GOAL);
    try {
      const savedGoal = Number(window.localStorage.getItem(`master-minds:learn-daily-goal:${user.id}`));
      if (Number.isInteger(savedGoal) && savedGoal >= MIN_DAILY_LESSON_GOAL && savedGoal <= MAX_DAILY_LESSON_GOAL) setDailyGoal(savedGoal);
    } catch { /* Keep the default when browser storage is unavailable. */ }
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const client = db as any;
    void Promise.all([
      client.from("user_streaks").select("current_streak").eq("user_id", user.id).maybeSingle(),
      client.from("learn_student_lesson_progress").select("lesson_id,lesson_version").eq("user_id", user.id).eq("completed", true).gte("completed_at", start.toISOString()).lt("completed_at", end.toISOString()),
      client.from("learn_student_lesson_progress").select("lesson_id,lesson_version,last_opened_at").eq("user_id", user.id).eq("completed", false).order("last_opened_at", { ascending: false }).limit(25),
    ]).then(async ([streakResult, todayResult, resumeResult]) => {
      if (!active) return;
      if (streakResult.error || todayResult.error || resumeResult.error) throw streakResult.error || todayResult.error || resumeResult.error;
      setStreak(Number(streakResult.data?.current_streak) || 0);
      const todayRows = (todayResult.data || []) as { lesson_id: string; lesson_version: number }[];
      const resumeRows = (resumeResult.data || []) as { lesson_id: string; lesson_version: number; last_opened_at: string }[];
      const lessonIds = [...new Set([...todayRows, ...resumeRows].map((row) => row.lesson_id))];
      if (!lessonIds.length) {
        setToday(0);
        setResume(null);
        return;
      }
      const { data: published, error: publishedError } = await client.from("learn_published_lessons")
        .select("id,title,version").in("id", lessonIds);
      if (publishedError) throw publishedError;
      if (!active) return;
      const currentLessons = new Map<string, { id: string; title: string; version: number }>((published || []).map((lesson: { id: string; title: string; version: number }) => [lesson.id, lesson]));
      const completedToday = new Set(todayRows
        .filter((row) => currentLessons.get(row.lesson_id)?.version === row.lesson_version)
        .map((row) => row.lesson_id));
      setToday(completedToday.size);
      const resumable = resumeRows.find((row) => currentLessons.get(row.lesson_id)?.version === row.lesson_version);
      const resumableLesson = resumable ? currentLessons.get(resumable.lesson_id) : null;
      setResume(resumableLesson ? { lessonId: resumableLesson.id, title: resumableLesson.title } : null);
    }).catch((error) => {
      console.error("Learn daily progress load failed:", error);
      if (active) {
        setToday(0);
        setResume(null);
      }
    });
    return () => { active = false; };
  }, [user?.id]);

  const updateDailyGoal = (nextGoal: number) => {
    const bounded = Math.max(MIN_DAILY_LESSON_GOAL, Math.min(MAX_DAILY_LESSON_GOAL, nextGoal));
    setDailyGoal(bounded);
    if (user?.id) {
      try { window.localStorage.setItem(`master-minds:learn-daily-goal:${user.id}`, String(bounded)); }
      catch { /* The control remains usable for this session if storage is unavailable. */ }
    }
  };

  const pct = Math.min(100, Math.round((today / dailyGoal) * 100));

  return <section className="learn-today-panel grid gap-3 md:grid-cols-2 xl:grid-cols-[.9fr_1.2fr_1.5fr]" aria-label="Your daily learning progress">
    <div className="flex min-h-[104px] items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${streak ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}><Flame className="h-6 w-6" /></span>
      <div><p className="text-2xl font-extrabold tabular-nums">{streak}</p><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Day streak</p></div>
    </div>

    <div className="min-h-[104px] rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Target className="h-4 w-4 text-primary" />Daily goal</span>
        <span className="text-xs font-bold tabular-nums">{Math.min(today, dailyGoal)}/{dailyGoal}</span>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Daily lesson goal" aria-valuenow={Math.min(today, dailyGoal)} aria-valuemin={0} aria-valuemax={dailyGoal}>
        <motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs leading-5 text-muted-foreground">{today >= dailyGoal ? "Daily goal reached — well done." : `${dailyGoal - today} more lesson${dailyGoal - today === 1 ? "" : "s"} to reach your goal`}</p>
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" size="icon" aria-label="Decrease daily lesson goal" disabled={dailyGoal <= MIN_DAILY_LESSON_GOAL} onClick={() => updateDailyGoal(dailyGoal - 1)} className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-35"><Minus className="h-3.5 w-3.5" /></Button>
          <Button variant="ghost" size="icon" aria-label="Increase daily lesson goal" disabled={dailyGoal >= MAX_DAILY_LESSON_GOAL} onClick={() => updateDailyGoal(dailyGoal + 1)} className="grid h-11 w-11 place-items-center rounded-full border border-border bg-background text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-35"><Plus className="h-3.5 w-3.5" /></Button>
        </div>
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">Personal goal · 1–10 lessons · saved on this device</p>
    </div>

    <div className="md:col-span-2 xl:col-span-1 flex min-h-[104px] items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-primary-foreground shadow-sm">
      <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide opacity-80">{resume ? "Continue learning" : "Start learning"}</p><p className="break-words font-extrabold leading-snug">{resume ? resume.title : "Pick a subject below"}</p></div>
      {resume && <Button variant="secondary" size="icon" className="h-12 w-12 shrink-0 rounded-full" aria-label="Continue lesson" onClick={() => navigate(`/learn/lesson/${resume.lessonId}`)}><Play className="h-5 w-5" /></Button>}
    </div>
  </section>;
}

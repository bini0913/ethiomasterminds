import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Flame, Play, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";

const DAILY_LESSON_GOAL = 3;

type Continue = { lessonId: string; title: string } | null;

export default function LearnTodayPanel() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [streak, setStreak] = useState(0);
  const [today, setToday] = useState(0);
  const [resume, setResume] = useState<Continue>(null);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const client = db as any;
    void Promise.all([
      client.from("user_streaks").select("current_streak").eq("user_id", user.id).maybeSingle(),
      client.from("learn_student_lesson_progress").select("lesson_id", { count: "exact", head: true }).eq("user_id", user.id).eq("completed", true).gte("completed_at", start.toISOString()),
      client.from("learn_student_lesson_progress").select("lesson_id,lesson_version").eq("user_id", user.id).eq("completed", false).order("last_opened_at", { ascending: false }).limit(1),
    ]).then(async ([s, t, r]) => {
      if (!active) return;
      setStreak(Number(s.data?.current_streak) || 0);
      setToday(t.count || 0);
      const row = r.data?.[0];
      if (row) {
        const { data } = await client.from("learn_published_lessons").select("id,title,version").eq("id", row.lesson_id).maybeSingle();
        if (active && data && data.version === row.lesson_version) setResume({ lessonId: data.id, title: data.title });
      }
    });
    return () => { active = false; };
  }, [user?.id]);

  const pct = Math.min(100, Math.round((today / DAILY_LESSON_GOAL) * 100));

  return <section className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr]">
    <div className="flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-4">
      <span className={`flex h-12 w-12 items-center justify-center rounded-full ${streak ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"}`}><Flame className="h-6 w-6" /></span>
      <div><p className="text-2xl font-extrabold tabular-nums">{streak}</p><p className="text-xs font-semibold uppercase text-muted-foreground">Day streak</p></div>
    </div>
    <div className="rounded-2xl border-2 border-border bg-card p-4">
      <div className="flex items-center justify-between text-xs font-semibold uppercase text-muted-foreground"><span className="flex items-center gap-1"><Target className="h-4 w-4 text-primary" />Daily goal</span><span className="tabular-nums">{Math.min(today, DAILY_LESSON_GOAL)}/{DAILY_LESSON_GOAL} lessons</span></div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted"><motion.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{today >= DAILY_LESSON_GOAL ? "Goal reached — great work today!" : `${DAILY_LESSON_GOAL - today} more to hit today's goal`}</p>
    </div>
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary p-4 text-primary-foreground">
      <div className="min-w-0"><p className="text-xs font-bold uppercase opacity-80">{resume ? "Continue learning" : "Start learning"}</p><p className="truncate font-extrabold">{resume ? resume.title : "Pick a subject below"}</p></div>
      {resume && <Button variant="secondary" size="icon" className="h-12 w-12 shrink-0 rounded-full" aria-label="Continue lesson" onClick={() => navigate(`/learn/lesson/${resume.lessonId}`)}><Play className="h-5 w-5" /></Button>}
    </div>
  </section>;
}

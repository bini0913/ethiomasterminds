import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, GraduationCap,
  LibraryBig, Loader2, Map, Sparkles, Target,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";
import { getAcademicProfile, normalizeSubject, resolveAcademicGrade } from "@/lib/academicProfile";
import { getUserTier } from "@/lib/getUserTier";

type PracticeRow = {
  subject: string;
  topic: string;
  accuracy_percentage: number | null;
  questions_attempted: number | null;
  correct_answers: number | null;
  last_practiced_at: string | null;
};

type SubjectSummary = {
  subject: string;
  topicsPracticed: number;
  questionsAttempted: number;
  correctAnswers: number;
  accuracy: number | null;
};

const formatSubject = (value: string) => value.trim().toLowerCase() === "math"
  ? "Mathematics"
  : value.trim().replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (value: string | null) => {
  if (!value) return "Practice date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Practice date unavailable"
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

export default function LearnPage() {
  const { user } = useUser();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjects, setSubjects] = useState<string[]>([]);
  const [practiceRows, setPracticeRows] = useState<PracticeRow[]>([]);
  const [grade, setGrade] = useState(9);
  const [curriculum, setCurriculum] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (getUserTier(user?.grade) !== "upper") {
      navigate("/academic", { replace: true });
      return;
    }
    if (!user?.id) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [profile, progressResponse] = await Promise.all([
          getAcademicProfile(user.id),
          db.from("upper_student_topic_progress")
            .select("subject,topic,accuracy_percentage,questions_attempted,correct_answers,last_practiced_at")
            .eq("user_id", user.id)
            .gt("questions_attempted", 0),
        ]);
        if (!active) return;
        if (!profile) {
          navigate("/academic/setup", { replace: true });
          return;
        }
        if (progressResponse.error) throw progressResponse.error;

        setGrade(resolveAcademicGrade(user.grade, profile.grade, 9));
        setCurriculum(profile.curriculum || null);
        setSubjects(Array.isArray(profile.subjects)
          ? profile.subjects.filter((subject): subject is string => typeof subject === "string" && subject.trim().length > 0).map((subject) => subject.trim())
          : []);
        setPracticeRows((progressResponse.data || []) as PracticeRow[]);
      } catch (error) {
        console.error("Learn data load failed:", error);
        if (active) setLoadError("Your learning information could not be loaded. Check your connection and try again.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => { active = false; };
  }, [user?.id, user?.grade, navigate]);

  const summaries = useMemo<SubjectSummary[]>(() => subjects.map((subject) => {
    const rows = practiceRows.filter((row) => normalizeSubject(row.subject) === normalizeSubject(subject));
    const questionsAttempted = rows.reduce((sum, row) => sum + Math.max(0, Number(row.questions_attempted) || 0), 0);
    const correctAnswers = rows.reduce((sum, row) => sum + Math.max(0, Number(row.correct_answers) || 0), 0);
    return {
      subject,
      topicsPracticed: rows.length,
      questionsAttempted,
      correctAnswers,
      accuracy: questionsAttempted ? Math.round((correctAnswers / questionsAttempted) * 100) : null,
    };
  }), [subjects, practiceRows]);

  const requestedSubject = searchParams.get("subject");
  const activeSummary = summaries.find((summary) => normalizeSubject(summary.subject) === normalizeSubject(requestedSubject || ""));
  const activeSubject = activeSummary?.subject || null;
  const activeTopics = useMemo(() => {
    if (!activeSubject) return [];
    return practiceRows
      .filter((row) => normalizeSubject(row.subject) === normalizeSubject(activeSubject))
      .sort((a, b) => {
        const aDate = a.last_practiced_at ? new Date(a.last_practiced_at).getTime() : 0;
        const bDate = b.last_practiced_at ? new Date(b.last_practiced_at).getTime() : 0;
        return aDate - bDate;
      });
  }, [activeSubject, practiceRows]);

  const openSubject = (subject: string) => setSearchParams({ subject });
  const backToSubjects = () => setSearchParams({});

  if (loading) {
    return <div className="flex min-h-[55vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin"/>Loading your learning space…</div>;
  }

  if (getUserTier(user?.grade) !== "upper") return null;

  if (loadError) {
    return <div className="mx-auto max-w-3xl space-y-4 py-10">
      <div className="flex items-center gap-2 text-primary"><GraduationCap className="h-6 w-6"/><span className="text-xs font-bold uppercase tracking-[0.16em]">Master Minds · Learn</span></div>
      <Card><CardContent className="space-y-3 p-6">
        <h1 className="text-xl font-bold">We couldn't load Learn yet.</h1>
        <p className="text-sm text-muted-foreground">{loadError}</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </CardContent></Card>
    </div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {activeSubject && <Button variant="ghost" size="icon" onClick={backToSubjects} aria-label="Back to subjects"><ArrowLeft className="h-5 w-5"/></Button>}
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Master Minds · Learn</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{activeSubject ? formatSubject(activeSubject) : "Your subjects"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Grade {grade}{curriculum ? ` · ${curriculum === "oromia" ? "Oromia" : curriculum === "addis_ababa" ? "Addis Ababa" : curriculum}` : ""} curriculum</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate("/academic/setup")}><GraduationCap className="mr-2 h-4 w-4"/>Edit subjects</Button>
      </header>

      {!activeSubject ? (
        <>
          <section className="rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl">
                <Badge variant="outline" className="mb-3 border-primary/25 bg-background/70 text-primary">Your learning space</Badge>
                <h2 className="text-xl font-bold sm:text-2xl">Choose a subject. Build understanding.</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Explore your subjects, follow your learning activity and see where you can strengthen your understanding.</p>
              </div>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BookOpen className="h-7 w-7"/></div>
            </div>
          </section>

          {subjects.length ? (
            <section className="space-y-3" aria-labelledby="learn-subjects-heading">
              <div className="flex items-end justify-between gap-3">
                <div><h2 id="learn-subjects-heading" className="text-lg font-bold">Your subjects</h2><p className="text-sm text-muted-foreground">Select a subject to open its learning journey.</p></div>
                <span className="text-xs font-semibold text-muted-foreground">{subjects.length} subjects</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {summaries.map((summary) => (
                  <button key={summary.subject} type="button" onClick={() => openSubject(summary.subject)} className="group min-h-[150px] rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <div className="flex items-start justify-between gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><BookOpen className="h-5 w-5"/></span><ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"/></div>
                    <h3 className="mt-4 font-bold">{formatSubject(summary.subject)}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{summary.topicsPracticed ? `${summary.topicsPracticed} practiced topics · ${summary.questionsAttempted} questions attempted` : "Ready when you are — no practice recorded yet."}</p>
                    {summary.accuracy !== null && <p className="mt-2 text-xs font-semibold text-primary">{summary.accuracy}% recorded accuracy</p>}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <Card><CardContent className="space-y-3 p-6">
              <h2 className="font-bold">No subjects selected yet</h2>
              <p className="text-sm text-muted-foreground">Choose the subjects you study to personalize your learning space.</p>
              <Button onClick={() => navigate("/academic/setup")}>Set up your subjects</Button>
            </CardContent></Card>
          )}
        </>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Topics practised</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.topicsPracticed || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Questions attempted</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.questionsAttempted || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Recorded accuracy</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.accuracy == null ? "—" : `${activeSummary.accuracy}%`}</p></CardContent></Card>
          </section>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-4">
              <div className="flex items-center gap-2"><Map className="h-5 w-5 text-primary"/><div><h2 className="font-bold">Your learning journey</h2><p className="text-xs text-muted-foreground">Recorded practice activity, ordered from earlier to more recent practice dates.</p></div></div>
              {activeTopics.length ? (
                <div className="relative space-y-3 pl-7 before:absolute before:bottom-6 before:left-3 before:top-6 before:w-px before:bg-border">
                  {activeTopics.map((topic, index) => (
                    <Card key={`${topic.topic}-${index}`} className="relative">
                      <span className="absolute -left-[1.85rem] top-5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary bg-background text-[10px] font-bold text-primary">{index + 1}</span>
                      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0"><h3 className="font-semibold">{topic.topic}</h3><p className="mt-1 text-xs text-muted-foreground">{Number(topic.questions_attempted) || 0} questions attempted · Last practiced {formatDate(topic.last_practiced_at)}</p></div>
                        <Badge variant="outline" className="w-fit">{Math.round(Number(topic.accuracy_percentage) || 0)}% recorded accuracy</Badge>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card><CardContent className="space-y-2 p-5"><h3 className="font-semibold">Your journey starts here</h3><p className="text-sm text-muted-foreground">No topic practice has been recorded for this subject yet. Start with a subject practice session.</p></CardContent></Card>
              )}
            </div>

            <aside className="space-y-3">
              <Card><CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary"/><h3 className="font-bold">Keep learning</h3></div>
                <p className="text-sm text-muted-foreground">Your current practice history is available now. Verified curriculum units, structured lessons, contextual AI help and unit challenges will appear as the Learn content system is added.</p>
                <Button className="w-full" onClick={() => navigate(`/quiz?subject=${encodeURIComponent(activeSubject)}`)}><Target className="mr-2 h-4 w-4"/>Practice this subject</Button>
                <Button variant="outline" className="w-full" onClick={() => navigate("/ai-tutor")}><BrainCircuit className="mr-2 h-4 w-4"/>Open AI Tutor</Button>
                <Button variant="outline" className="w-full" onClick={() => navigate("/library")}><LibraryBig className="mr-2 h-4 w-4"/>Open Library</Button>
              </CardContent></Card>
              <Card><CardContent className="space-y-2 p-4">
                <h3 className="font-bold">Curriculum journey</h3>
                <p className="text-sm text-muted-foreground">The map will use verified units and topics. We won't invent textbook chapters or treat quiz history as a syllabus.</p>
                <div className="flex items-center gap-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground"><Map className="h-4 w-4 shrink-0"/>Curriculum units not connected yet</div>
              </CardContent></Card>
            </aside>
          </section>
        </>
      )}
    </div>
  );
}

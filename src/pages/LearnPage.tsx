import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowUpRight, BookOpen, BrainCircuit, GraduationCap,
  LibraryBig, Loader2, Map, Sparkles, Target, CheckCircle2, Clock3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";
import { getAcademicProfile, normalizeSubject, resolveAcademicGrade } from "@/lib/academicProfile";
import { getUserTier } from "@/lib/getUserTier";
import LearnJourneyRoad from "@/components/learn/LearnJourneyRoad";
import LearnTodayPanel from "@/components/learn/LearnTodayPanel";

type PracticeRow = {
  subject: string;
  topic: string;
  accuracy_percentage: number | null;
  questions_attempted: number | null;
  correct_answers: number | null;
  last_practiced_at: string | null;
};

type LearnTopic = {
  id: string;
  title: string;
  description: string;
  sequence_number: number;
  source_reference: string;
};

type LearnUnit = {
  id: string;
  unit_code: string;
  subject: string;
  title: string;
  description: string;
  sequence_number: number;
  learning_objectives: string[];
  source_title: string;
  source_reference: string;
  source_url: string | null;
  source_verification: "pending" | "verified" | "rejected";
  topics: LearnTopic[];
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
  const [units, setUnits] = useState<LearnUnit[]>([]);
  const [grade, setGrade] = useState(9);
  const [curriculum, setCurriculum] = useState<string | null>(null);
  const [curriculumAvailable, setCurriculumAvailable] = useState(false);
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

        const resolvedGrade = resolveAcademicGrade(user.grade, profile.grade, 9);
        const profileSubjects = Array.isArray(profile.subjects)
          ? profile.subjects.filter((subject): subject is string => typeof subject === "string" && subject.trim().length > 0).map((subject) => subject.trim())
          : [];
        setGrade(resolvedGrade);
        setCurriculum(profile.curriculum || null);
        setSubjects(profileSubjects);
        setPracticeRows((progressResponse.data || []) as PracticeRow[]);

        if (profile.curriculum) {
          const curriculumCode = profile.curriculum.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
          const curriculumResponse = await db.from("learn_published_curricula")
            .select("id,name,code")
            .eq("code", curriculumCode)
            .maybeSingle();
          if (curriculumResponse.error) throw curriculumResponse.error;

          if (curriculumResponse.data) {
            const unitsResponse = await db.from("learn_published_units")
              .select("id,curriculum_id,grade_level,unit_code,subject,title,description,sequence_number,learning_objectives,source_title,source_reference,source_url,source_verification")
              .eq("curriculum_id", curriculumResponse.data.id)
              .eq("grade_level", resolvedGrade)
              .order("sequence_number", { ascending: true });
            if (unitsResponse.error) throw unitsResponse.error;
            const unitIds = (unitsResponse.data || []).map((unit: { id: string }) => unit.id);
            let publishedTopics: Array<LearnTopic & { unit_id: string }> = [];
            if (unitIds.length) {
              const topicsResponse = await db.from("learn_published_topics")
                .select("id,unit_id,title,description,sequence_number,source_reference")
                .in("unit_id", unitIds)
                .order("sequence_number", { ascending: true });
              if (topicsResponse.error) throw topicsResponse.error;
              publishedTopics = (topicsResponse.data || []) as Array<LearnTopic & { unit_id: string }>;
            }
            if (!active) return;
            setCurriculumAvailable(true);
            setUnits((unitsResponse.data || []).map((unit: Record<string, any>) => ({
              ...unit,
              topics: publishedTopics.filter((topic) => topic.unit_id === unit.id),
            })) as unknown as LearnUnit[]);
          } else {
            setCurriculumAvailable(false);
            setUnits([]);
          }
        } else {
          setCurriculumAvailable(false);
          setUnits([]);
        }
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
  const subjectUnits = useMemo(() => activeSubject
    ? units.filter((unit) => normalizeSubject(unit.subject) === normalizeSubject(activeSubject))
    : [], [activeSubject, units]);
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

  const selectedUnitId = searchParams.get("unit");
  const selectedUnit = subjectUnits.find((unit) => unit.id === selectedUnitId) || null;
  const openSubject = (subject: string) => setSearchParams({ subject });
  const backToSubjects = () => setSearchParams({});
  const openUnit = (unitId: string) => setSearchParams({ subject: activeSubject || "", unit: unitId });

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
    <div className="learn-home mx-auto max-w-6xl space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {(activeSubject || selectedUnit) && <Button variant="ghost" size="icon" onClick={selectedUnit ? () => setSearchParams({ subject: activeSubject || "" }) : backToSubjects} aria-label={selectedUnit ? "Back to units" : "Back to subjects"}><ArrowLeft className="h-5 w-5"/></Button>}
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Master Minds · Learn</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{selectedUnit ? selectedUnit.title : activeSubject ? formatSubject(activeSubject) : "Your subjects"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">Grade {grade}{curriculum ? ` · ${curriculum === "oromia" ? "Oromia" : curriculum === "addis_ababa" ? "Addis Ababa" : curriculum}` : ""} curriculum</p>
          </div>
        </div>
        <Button variant="outline" onClick={() => navigate("/academic/setup")}><GraduationCap className="mr-2 h-4 w-4"/>Edit subjects</Button>
      </header>

      {subjects.length > 1 && <nav aria-label="Learn subjects" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {subjects.map((subject) => {
          const isActive = normalizeSubject(subject) === normalizeSubject(activeSubject || "");
          return <button key={subject} type="button" onClick={() => openSubject(subject)} aria-current={isActive ? "page" : undefined} className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "border-primary bg-primary text-primary-foreground shadow-sm" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
            {formatSubject(subject)}
          </button>;
        })}
      </nav>}

      {!activeSubject ? (
        <>
          <LearnTodayPanel />
          <section className="learn-home-hero relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-card to-card p-5 shadow-sm sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-2xl">
                <Badge variant="outline" className="mb-3 border-primary/25 bg-background/70 text-primary">Your learning space</Badge>
                <h2 className="text-xl font-bold sm:text-2xl">Choose a subject. Build understanding.</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Verified curriculum units, structured lessons, and your recorded practice activity.</p>
              </div>
              <div className="learn-home-hero-icon flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BookOpen className="h-7 w-7"/></div>
            </div>
          </section>

          {subjects.length ? (
            <section className="space-y-3" aria-labelledby="learn-subjects-heading">
              <div className="flex items-end justify-between gap-3">
                <div><h2 id="learn-subjects-heading" className="text-lg font-bold">Your subjects</h2><p className="text-sm text-muted-foreground">Select a subject to open its curriculum and practice journey.</p></div>
                <span className="text-xs font-semibold text-muted-foreground">{subjects.length} subjects</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {summaries.map((summary) => (
                  <button key={summary.subject} type="button" onClick={() => openSubject(summary.subject)} className="learn-subject-card group min-h-[156px] rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <div className="flex items-start justify-between gap-3"><span className="relative flex h-12 w-12 items-center justify-center"><svg viewBox="0 0 36 36" className="absolute inset-0 h-12 w-12 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" className="stroke-muted" strokeWidth="3.5"/><circle cx="18" cy="18" r="15.5" fill="none" className="stroke-primary" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${((summary.accuracy || 0) / 100) * 97.4} 97.4`}/></svg><BookOpen className="h-5 w-5 text-primary"/></span><ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"/></div>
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
      ) : selectedUnit ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{selectedUnit.unit_code}</Badge>
            <Badge variant="secondary">Verified source</Badge>
          </div>
          <Card><CardContent className="space-y-5 p-5 sm:p-7">
            <div><h2 className="text-xl font-bold">Unit overview</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedUnit.description || "This unit has been added to the approved curriculum. Its detailed introduction will be provided with the reviewed lesson content."}</p></div>
            {selectedUnit.learning_objectives?.length > 0 && <div className="space-y-2"><h3 className="font-semibold">What you will learn</h3><ul className="space-y-2">{selectedUnit.learning_objectives.map((objective, index) => <li key={index} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary"/><span>{objective}</span></li>)}</ul></div>}
            <LearnJourneyRoad topics={selectedUnit.topics} />
            <div className="rounded-xl bg-muted/50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Textbook / source reference</p><p className="mt-1 text-sm font-medium">{selectedUnit.source_title}</p>{selectedUnit.source_reference && <p className="mt-1 text-sm text-muted-foreground">{selectedUnit.source_reference}</p>}{selectedUnit.source_url && <a className="mt-2 inline-block text-sm font-semibold text-primary underline underline-offset-4" href={selectedUnit.source_url} target="_blank" rel="noreferrer">Open source reference</a>}</div>
            <p className="text-sm text-muted-foreground">Opening a lesson records learning progress. This overview does not mark the unit as completed or mastered. Topic completion requires finishing its published lessons and answering its published questions; it does not automatically mean mastery.</p>
          </CardContent></Card>
        </section>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Topics practised</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.topicsPracticed || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Questions attempted</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.questionsAttempted || 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Recorded accuracy</p><p className="mt-1 text-2xl font-extrabold tabular-nums">{activeSummary?.accuracy == null ? "—" : `${activeSummary.accuracy}%`}</p></CardContent></Card>
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2"><Map className="h-5 w-5 text-primary"/><div><h2 className="font-bold">Curriculum units</h2><p className="text-xs text-muted-foreground">Published units for your selected curriculum and grade.</p></div></div>
            {subjectUnits.length ? <div className="grid gap-3 sm:grid-cols-2">{subjectUnits.map((unit) => <button key={unit.id} type="button" onClick={() => openUnit(unit.id)} className="learn-unit-card rounded-2xl border border-border bg-card p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="flex items-center justify-between gap-2"><Badge variant="outline">{unit.unit_code}</Badge><ArrowUpRight className="h-4 w-4 text-muted-foreground"/></div><h3 className="mt-3 font-bold">{unit.title}</h3><p className="mt-1 text-sm text-muted-foreground line-clamp-2">{unit.description || "Open the unit to review its objectives, topics and textbook reference."}</p><p className="mt-3 text-xs text-muted-foreground">{unit.topics?.length || 0} published topics</p></button>)}</div> : <Card><CardContent className="space-y-2 p-5"><h3 className="font-semibold">{curriculumAvailable ? "No published units for this subject yet" : "Curriculum content is being prepared"}</h3><p className="text-sm text-muted-foreground">{curriculumAvailable ? "This curriculum is connected, but no verified units for this subject and grade have been published yet." : "There is not yet a published curriculum for this profile. Units will appear only after their source has been checked and the content approved."}</p></CardContent></Card>}
          </section>

          <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="space-y-4">
              <div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-primary"/><div><h2 className="font-bold">Your practice history</h2><p className="text-xs text-muted-foreground">Recorded activity, ordered from earlier to more recent practice dates.</p></div></div>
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
              ) : <Card><CardContent className="space-y-2 p-5"><h3 className="font-semibold">Your practice journey starts here</h3><p className="text-sm text-muted-foreground">No topic practice has been recorded for this subject yet. Start with a subject practice session.</p></CardContent></Card>}
            </div>
            <aside className="space-y-3">
              <Card><CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary"/><h3 className="font-bold">Keep learning</h3></div>
                <p className="text-sm text-muted-foreground">Use the current practice tools while reviewed lessons and unit challenges are being prepared.</p>
                <Button className="w-full" onClick={() => navigate(`/quiz?subject=${encodeURIComponent(activeSubject)}`)}><Target className="mr-2 h-4 w-4"/>Practice this subject</Button>
                <Button variant="outline" className="w-full" onClick={() => navigate("/ai-tutor")}><BrainCircuit className="mr-2 h-4 w-4"/>Open AI Tutor</Button>
                <Button variant="outline" className="w-full" onClick={() => navigate("/library")}><LibraryBig className="mr-2 h-4 w-4"/>Open Library</Button>
              </CardContent></Card>
            </aside>
          </section>
        </>
      )}
    </div>
  );
}

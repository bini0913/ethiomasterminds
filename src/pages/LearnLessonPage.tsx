import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Lightbulb, Loader2, X, XCircle, Trophy, Target, Flame, ArrowLeft, BookOpen, Swords, Layers, ListChecks, Clock, Volume2, VolumeX, PlayCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { useUser } from "@/context/UserContext";
import { db } from "@/integrations/untypedClient";
import { getUserTier } from "@/lib/getUserTier";
import { getAcademicProfile, resolveAcademicGrade } from "@/lib/academicProfile";
import LessonReadingBlock from "@/components/learn/LessonReadingBlock";
import LearnLessonHelp from "@/components/learn/LearnLessonHelp";
import { isLearnSoundOn, playLearnSound, setLearnSoundOn } from "@/lib/learnSound";
type Lesson = { id: string; topic_id: string; title: string; sequence_number: number; learning_objectives: string[]; estimated_minutes: number | null; content: Record<string, any>; source_reference: string; version: number };
type Block = Record<string, any> & { type: string };
type ChallengeQuestion = { block: Block; index: number; lessonId: string; sourceReference: string };
type NextLesson = { id: string; title: string };
const getBlocks = (content: Record<string, any>): Block[] => content.schemaVersion === 2 && Array.isArray(content.blocks) ? content.blocks : content.schemaVersion === 1 && typeof content.body === "string" ? [{ type: "markdown", body: content.body }] : [];
export default function LearnLessonPage() {
  const { lessonId = "" } = useParams();
  const { user } = useUser();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const challengeMode = params.get("mode") === "challenge";
  const challengeTopicId = params.get("topicId") || "";
  const reduceMotion = useReducedMotion();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [challengeQuestions, setChallengeQuestions] = useState<ChallengeQuestion[]>([]);
  const [topicTitle, setTopicTitle] = useState("");
  const [unitTitle, setUnitTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const challengeStarted = params.get("started") === "1";
  const [lessonStarted, setLessonStarted] = useState(false);
  const [soundOn, setSoundOn] = useState(isLearnSoundOn());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [returnPath, setReturnPath] = useState("/learn");
  const [nextLesson, setNextLesson] = useState<NextLesson | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const [feedbackHeight, setFeedbackHeight] = useState(100);
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<Record<string,string>>({});
  const [done, setDone] = useState(false);
  const [wasAlreadyCompleted, setWasAlreadyCompleted] = useState(false);
  const [results, setResults] = useState<Record<string,{is_correct:boolean;correct_option:string;explanation:string}>>({});
  useEffect(() => {
    const tray = feedbackRef.current;
    if (!tray) return;
    const update = () => setFeedbackHeight(tray.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(tray);
    return () => observer.disconnect();
  }, [loading, done, challengeStarted, lessonStarted]);
  const routeKey = `${lessonId}:${challengeMode ? "challenge" : "lesson"}:${challengeTopicId}`;
  const previousRouteKey = useRef(routeKey);
  const loadGeneration = useRef(0);
  // Reset route-scoped player state before the browser can accept input on the
  // newly navigated route. A passive effect can run after the challenge intro
  // is painted, allowing a fast "Start challenge" click to be overwritten.
  useLayoutEffect(() => {
    if (previousRouteKey.current === routeKey) return;
    previousRouteKey.current = routeKey;
    setStep(0);
    setChoices({});
    setResults({});
    setDone(false);
    setWasAlreadyCompleted(false);
    setHintOpen(false);
    setLessonStarted(false);
  }, [routeKey]);
  const blocks = useMemo(() => lesson ? getBlocks(lesson.content) : [], [lesson]);
  const visible = useMemo(() => challengeTopicId
    ? challengeQuestions.map((question) => ({ ...question, key: `${question.lessonId}:${question.index}` }))
    : blocks.map((block,index)=>({block,index,lessonId:lesson?.id || "",sourceReference:lesson?.source_reference || "",key:String(index)})).filter(({block})=>!challengeMode || block.type==="question"),
  [blocks,challengeMode,challengeQuestions,challengeTopicId,lesson]);
  const load = useCallback(async () => {
    if (!user?.id || (!lessonId && !challengeTopicId)) return;
    const generation = ++loadGeneration.current;
    const isCurrentLoad = () => loadGeneration.current === generation;
    setLoading(true);
    setLoadError(null);
    setLesson(null);
    setNextLesson(null);
    try {
    const client = db as any;
    const profile = await getAcademicProfile(user.id);
    if (!isCurrentLoad()) return;
    if (!profile) { navigate("/academic/setup", { replace: true }); setLoading(false); return; }
    if (challengeTopicId) {
      const { data: topic } = await client.from("learn_published_topics").select("title,unit_id").eq("id",challengeTopicId).maybeSingle();
      if (!isCurrentLoad()) return;
      if (!topic?.unit_id) { toast.error("This topic is not available as published content."); navigate("/learn",{replace:true}); setLoading(false); return; }
      const { data: unit } = await client.from("learn_published_units").select("id,title,subject,grade_level,curriculum_id").eq("id",topic.unit_id).maybeSingle();
      if (!isCurrentLoad()) return;
      const studentGrade = resolveAcademicGrade(user.grade, profile.grade, 9);
      const curriculumCode = String(profile.curriculum || "").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
      const { data: curriculum } = await client.from("learn_published_curricula").select("id").eq("code",curriculumCode).maybeSingle();
      if (!isCurrentLoad()) return;
      if (!unit || Number(unit.grade_level) !== studentGrade || !curriculum || unit.curriculum_id !== curriculum.id) {
        toast.error("This topic does not belong to your selected grade and curriculum.");
        navigate("/learn",{replace:true}); setLoading(false); return;
      }
      const { error: challengeAccessError } = await client.rpc("learn_assert_topic_challenge_access", {
        p_topic_id: challengeTopicId,
      });
      if (!isCurrentLoad()) return;
      if (challengeAccessError) {
        toast.error("Complete every published lesson in this topic before starting its challenge.");
        navigate(`/learn?subject=${encodeURIComponent(unit.subject)}&unit=${unit.id}`, { replace: true });
        setLoading(false);
        return;
      }
      const { data: lessonRows, error: lessonsError } = await client.from("learn_published_lessons")
        .select("id,topic_id,title,sequence_number,learning_objectives,estimated_minutes,content,source_reference,version")
        .eq("topic_id",challengeTopicId)
        .order("sequence_number",{ascending:true});
      if (!isCurrentLoad()) return;
      if (lessonsError) throw lessonsError;
      const topicLessons = (lessonRows || []) as Lesson[];
      if (topicLessons.length) {
        // A topic challenge is available only after this topic's lessons AND
        // every earlier lesson in the unit have been completed.
        const { error: sequentialAccessError } = await client.rpc("learn_assert_student_lesson_access", {
          p_lesson_id: topicLessons[0].id,
        });
        if (!isCurrentLoad()) return;
        if (sequentialAccessError) {
          toast.error("Complete earlier lessons in this unit before starting this challenge.");
          navigate(`/learn?subject=${encodeURIComponent(unit.subject)}&unit=${unit.id}`, { replace: true });
          setLoading(false);
          return;
        }
      }
      const questionPool: ChallengeQuestion[] = topicLessons.flatMap((topicLesson) =>
        getBlocks(topicLesson.content)
          .map((block,index) => ({ block,index,lessonId:topicLesson.id,sourceReference:topicLesson.source_reference }))
          .filter((item) => item.block.type === "question")
      );
      if (!topicLessons.length || !questionPool.length) {
        toast.error("This topic does not have published challenge questions yet.");
        navigate("/learn",{replace:true}); setLoading(false); return;
      }
      setLesson(topicLessons[0]);
      setChallengeQuestions(questionPool);
      setTopicTitle(topic.title || "");
      setUnitTitle(unit.title || "");
      setReturnPath(`/learn?subject=${encodeURIComponent(unit.subject)}&unit=${unit.id}`);
      setStep(0);
      setLoading(false);
      return;
    }
    const { data, error } = await client.from("learn_published_lessons").select("id,topic_id,title,sequence_number,learning_objectives,estimated_minutes,content,source_reference,version").eq("id",lessonId).maybeSingle();
    if (!isCurrentLoad()) return;
    if (error || !data) { toast.error("This lesson is not available as published content."); navigate("/learn",{replace:true}); setLoading(false); return; }
    const { data: topic } = await client.from("learn_published_topics").select("title,unit_id").eq("id",data.topic_id).maybeSingle();
    if (!isCurrentLoad()) return;
    if (!topic?.unit_id) { toast.error("This lesson is not connected to a published topic."); navigate("/learn",{replace:true}); setLoading(false); return; }
    const { data: unit } = await client.from("learn_published_units").select("id,title,subject,grade_level,curriculum_id").eq("id",topic.unit_id).maybeSingle();
    if (!isCurrentLoad()) return;
    const studentGrade = resolveAcademicGrade(user.grade, profile.grade, 9);
    const curriculumCode = String(profile.curriculum || "").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
    const { data: curriculum } = await client.from("learn_published_curricula").select("id").eq("code",curriculumCode).maybeSingle();
    if (!isCurrentLoad()) return;
    if (!unit || Number(unit.grade_level) !== studentGrade || !curriculum || unit.curriculum_id !== curriculum.id) {
      toast.error("This lesson does not belong to your selected grade and curriculum.");
      navigate("/learn",{replace:true}); setLoading(false); return;
    }
    const { error: sequentialAccessError } = await client.rpc("learn_assert_student_lesson_access", {
      p_lesson_id: lessonId,
    });
    if (!isCurrentLoad()) return;
    if (sequentialAccessError) {
      toast.error("Complete earlier lessons in this unit before opening this lesson.");
      navigate(`/learn?subject=${encodeURIComponent(unit.subject)}&unit=${unit.id}`, { replace: true });
      setLoading(false);
      return;
    }
    setLesson(data as Lesson);
    setTopicTitle(topic.title || "");
    setUnitTitle(unit.title || "");
    setReturnPath(`/learn?subject=${encodeURIComponent(unit.subject)}&unit=${unit.id}`);
    // Find the next published lesson in this unit, across topic boundaries.
    // This is optional navigation data: a lookup failure must never block the lesson.
    try {
      const { data: unitTopics, error: topicsError } = await client.from("learn_published_topics")
        .select("id,sequence_number").eq("unit_id", topic.unit_id).order("sequence_number", { ascending: true });
      if (topicsError) throw topicsError;
      const orderedTopics = (unitTopics || []) as { id: string; sequence_number: number }[];
      const topicOrder = new Map(orderedTopics.map((row, index) => [row.id, index]));
      const topicIds = orderedTopics.map((row) => row.id);
      if (topicIds.length) {
        const { data: unitLessons, error: unitLessonsError } = await client.from("learn_published_lessons")
          .select("id,topic_id,title,sequence_number").in("topic_id", topicIds);
        if (!isCurrentLoad()) return;
        if (unitLessonsError) throw unitLessonsError;
        const orderedLessons = ((unitLessons || []) as (NextLesson & { topic_id: string; sequence_number: number })[])
          .sort((a, b) => (topicOrder.get(a.topic_id) ?? Number.MAX_SAFE_INTEGER) - (topicOrder.get(b.topic_id) ?? Number.MAX_SAFE_INTEGER)
            || a.sequence_number - b.sequence_number);
        const currentIndex = orderedLessons.findIndex((row) => row.id === lessonId);
        const following = currentIndex >= 0 ? orderedLessons[currentIndex + 1] : undefined;
        setNextLesson(following ? { id: following.id, title: following.title } : null);
      }
    } catch {
      setNextLesson(null);
    }
    const { data: progress, error: progressError } = await client.from("learn_student_lesson_progress").select("current_block,completed,lesson_version").eq("user_id",user.id).eq("lesson_id",lessonId);
    if (!isCurrentLoad()) return;
    if (progressError) throw progressError;
    const saved=(progress||[]).find((row:any)=>row.lesson_version===data.version);
    setWasAlreadyCompleted(Boolean(saved?.completed));
    const lastBlock = Math.max(0, getBlocks(data.content).length - 1);
    setStep(challengeMode || saved?.completed ? 0 : saved ? Math.min(lastBlock, Math.max(0, Number(saved.current_block) + 1)) : 0);
    setLoading(false);
    } catch (error) {
      if (!isCurrentLoad()) return;
      setLoadError("This lesson could not be loaded. Your saved progress has not been changed.");
      setLoading(false);
    }
  },[challengeMode,challengeTopicId,lessonId,navigate,user?.grade,user?.id]);
  useEffect(()=>{void load();},[load]);
  const saveProgress=async(position:number,completed=false)=>{
    if(!lesson)return;
    const {error}=await (db as any).rpc("learn_save_lesson_progress",{p_lesson_id:lesson.id,p_lesson_version:lesson.version,p_current_block:position,p_completed:completed});
    if(error)throw error;
  };
  const checkAnswer=async(question:{lessonId:string;index:number;key:string})=>{
    if(!choices[question.key] || busyRef.current)return;
    busyRef.current = true;
    setSaving(true);
    try {
      const rpcName = challengeMode ? "learn_submit_topic_challenge_answer" : "learn_submit_lesson_answer";
      const rpcArgs = challengeMode
        ? { p_topic_id: challengeTopicId, p_lesson_id: question.lessonId, p_block_index: question.index, p_selected_option: choices[question.key] }
        : { p_lesson_id: question.lessonId, p_block_index: question.index, p_selected_option: choices[question.key] };
      const {data,error}=await (db as any).rpc(rpcName,rpcArgs);
      if(error) throw error;
      if (!data || typeof data.is_correct !== "boolean") throw new Error("Could not check your answer.");
      setResults((current)=>({...current,[question.key]:data}));
      playLearnSound(data.is_correct?"correct":"wrong");
    } catch(error) { toast.error(error instanceof Error ? error.message : "Could not check your answer. Try again."); }
    finally { busyRef.current = false; setSaving(false); }
  };
  const move=async(next:number)=>{
    if(next<0||next>=visible.length||busyRef.current)return;
    busyRef.current = true;
    setSaving(true);
    try {
      if(!challengeMode)await saveProgress(visible[step].index);
      setStep(next);
      setHintOpen(false);
      window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
      requestAnimationFrame(() => contentRef.current?.focus());
    } catch { toast.error("Progress could not be saved. Check your connection."); }
    finally { busyRef.current = false; setSaving(false); }
  };
  const finish=async()=>{
    if(!lesson||!blocks.length||busyRef.current)return;
    busyRef.current = true;
    setSaving(true);
    try{
      if(blocks.length===1) await saveProgress(0,false);
      await saveProgress(blocks.length-1,true);
      // XP is claimed through a server-verified, idempotent RPC. The server
      // checks current publication and saved completion; the browser supplies no XP amount.
      try {
        const { data: rewardData, error: rewardError } = await (db as any).rpc("learn_claim_lesson_xp", {
          p_lesson_id: lesson.id,
        });
        if (rewardError) {
          console.warn("Learn lesson XP claim failed:", rewardError);
        } else if (Number(rewardData?.xp_awarded) > 0) {
          toast.success(`You earned ${Number(rewardData.xp_awarded)} XP!`);
        }
      } catch (rewardError) {
        // A reward service issue must never undo a successfully saved lesson.
        console.warn("Learn lesson XP claim failed:", rewardError);
      }
      if (!wasAlreadyCompleted && user?.id) {
        try {
          const { error: streakError } = await (db as any).rpc("update_user_streak", { p_user_id: user.id });
          if (streakError) console.warn("Learn completion streak update failed:", streakError);
        } catch (streakError) {
          // Lesson completion is already saved; a secondary streak failure must not undo it.
          console.warn("Learn completion streak update failed:", streakError);
        }
      }
      setWasAlreadyCompleted(true);
      setDone(true);
      playLearnSound("complete");
    }catch{toast.error("Could not save lesson completion.");}finally{busyRef.current = false;setSaving(false);}
  };
  if(getUserTier(user?.grade)!=="upper")return null;
  if(loading)return <div className="flex min-h-[55vh] items-center justify-center gap-3 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin"/>Loading lesson…</div>;
  if(loadError)return <div className="mx-auto max-w-xl space-y-4 px-5 py-16"><BookOpen className="h-10 w-10 text-primary"/><h1 className="text-2xl font-bold">Lesson unavailable</h1><p className="text-muted-foreground">{loadError}</p><div className="flex gap-3"><Button onClick={()=>void load()}>Try again</Button><Button variant="outline" onClick={()=>navigate(returnPath)}>Back to Learn</Button></div></div>;
  if(!lesson)return null;
  if(visible.length===0)return <div className="mx-auto flex min-h-[70svh] max-w-lg flex-col items-center justify-center gap-4 px-5 py-12 text-center"><BookOpen className="h-12 w-12 text-muted-foreground"/><h1 className="text-2xl font-extrabold">{challengeMode?"Challenge unavailable":"Lesson content coming soon"}</h1><p className="max-w-md text-sm leading-6 text-muted-foreground">{challengeMode?"There are no published questions available for this challenge yet.":"This lesson has been published without any readable content. Please return to the learning road and try another lesson."}</p><Button onClick={()=>navigate(returnPath)}> <ArrowLeft /> Back to learning road</Button></div>;
  const active=visible[step];
  const progress=visible.length?Math.round(((done?visible.length:step)/visible.length)*100):0;
  const isQuestion=active?.block.type==="question";
  const result=active?results[active.key]:undefined;
  const questionResults=visible.filter(v=>v.block.type==="question").map(v=>results[v.key]).filter(Boolean);
  const correctCount=questionResults.filter(r=>r?.is_correct).length;
  const letters=["A","B","C","D","E","F"];
  const resetQuestion=(key:string)=>{setResults(c=>{const n={...c};delete n[key];return n;});setChoices(c=>{const n={...c};delete n[key];return n;});};
  const goNext=()=>{ if(saving || busyRef.current) return; if(step<visible.length-1) void move(step+1); else if(challengeMode) setDone(true); else void finish(); };
  const renderBlock=({block,index,key}:{block:Block;index:number;key:string})=>{
    if(block.type==="question"){
      const r=results[key];
      return <div className="space-y-5">
        <p className="text-xs font-extrabold uppercase tracking-wider text-primary">{challengeMode?"Challenge question":"Practice question"}</p>
        <h2 className="text-2xl font-extrabold leading-snug">{block.prompt}</h2>
        <div className="grid gap-3" role="radiogroup" aria-label="Answer choices">{(block.options||[]).map((option:any,i:number)=>{
          const selected=choices[key]===option.id;
          const isRight=r&&option.id===r.correct_option;
          const isWrong=r&&selected&&!r.is_correct;
          const tone=isRight?"border-success bg-success/10":isWrong?"border-destructive bg-destructive/10 shadow-[0_4px_0_hsl(var(--destructive)/0.5)]":selected?"border-primary bg-primary/5 shadow-[0_4px_0_hsl(var(--primary)/0.45)]":"border-border bg-card shadow-[0_4px_0_hsl(var(--border))]";
          const badge=isRight?"bg-success text-success-foreground border-success":isWrong?"bg-destructive text-destructive-foreground border-destructive":selected?"bg-primary text-primary-foreground border-primary":"bg-background text-muted-foreground border-border";
          return <Button variant="ghost" key={option.id} role="radio" aria-checked={selected} disabled={Boolean(r)||saving} onKeyDown={(event)=>{if (!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight"].includes(event.key) || r || saving) return; event.preventDefault(); const options=block.options||[]; const next=(i+(["ArrowDown","ArrowRight"].includes(event.key)?1:-1)+options.length)%options.length; setChoices(c=>({...c,[key]:options[next].id})); const radios=event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]'); radios?.[next]?.focus();}} onClick={()=>setChoices(c=>({...c,[key]:option.id}))} className={`learn-answer-choice h-auto min-h-14 justify-start whitespace-normal items-center gap-4 rounded-2xl border-2 p-3 text-left text-base font-semibold transition-all active:translate-y-1 active:shadow-none disabled:cursor-default ${tone}`}>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-extrabold ${badge}`}>{letters[i]||i+1}</span>
            <span className="min-w-0 break-words">{option.text}</span>
          </Button>;})}
        </div>
        {block.hint&&!r&&<div><Button variant="ghost" onClick={()=>setHintOpen(!hintOpen)} aria-expanded={hintOpen}><Lightbulb />{hintOpen?"Hide hint":"Show hint"}</Button>{hintOpen&&<p className="mt-2 border-l-2 border-primary pl-4 text-sm leading-6 text-muted-foreground">{block.hint}</p>}</div>}
      </div>;
    }
    return <LessonReadingBlock block={block} />;
  };
  if(challengeMode&&!challengeStarted&&!done){
    const lessonsCovered=new Set(visible.map(v=>v.lessonId)).size;
    return <div className="learn-boss-intro mx-auto flex min-h-[80vh] max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <Button variant="ghost" className="self-start" onClick={()=>navigate(returnPath)}><ArrowLeft />Back to road</Button>
      <motion.div initial={reduceMotion?false:{scale:0.6,opacity:0}} animate={{scale:1,opacity:1}} transition={reduceMotion?{duration:0}:{type:"spring",stiffness:200,damping:16}} className="mx-auto grid h-24 w-24 place-items-center rounded-3xl bg-accent text-accent-foreground shadow-[0_8px_0_hsl(var(--accent)/0.45)]"><Swords className="h-12 w-12"/></motion.div>
      <div className="text-center"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent">Boss Challenge</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight">{topicTitle||"Topic challenge"}</h1>{unitTitle&&<p className="mt-1 text-sm text-muted-foreground">{unitTitle}</p>}</div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4 text-center"><ListChecks className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{visible.length}</p><p className="text-xs font-semibold text-muted-foreground">Questions</p></div>
        <div className="rounded-2xl border border-border bg-card p-4 text-center"><Layers className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{lessonsCovered}</p><p className="text-xs font-semibold text-muted-foreground">Lessons covered</p></div>
      </div>
      <ul className="space-y-2 rounded-2xl bg-muted/50 p-4 text-sm leading-6 text-muted-foreground">
        <li>• Each question is checked once — there is no retry inside the challenge.</li>
        <li>• Your answers count toward this topic's Boss Challenge and mastery evidence.</li>
        <li>• You can leave at any time; answers already checked stay recorded.</li>
      </ul>
      <Button size="lg" className="w-full font-extrabold uppercase tracking-wide" disabled={!visible.length} onClick={()=>{
        setStep(0);
        setChoices({});
        setResults({});
        setDone(false);
        const nextParams = new URLSearchParams(params);
        nextParams.set("started", "1");
        setParams(nextParams, { replace: true });
      }}><Swords />Start challenge</Button>
    </div>;
  }
  if(!challengeMode&&!lessonStarted&&!done&&step===0){
    const practiceCount=visible.filter(v=>v.block.type==="question").length;
    return <div className="learn-lesson-intro mx-auto flex min-h-[80svh] max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <Button variant="ghost" className="self-start" onClick={()=>navigate(returnPath)}><ArrowLeft />Back to road</Button>
      <motion.div initial={reduceMotion?false:{scale:0.6,opacity:0}} animate={{scale:1,opacity:1}} transition={reduceMotion?{duration:0}:{type:"spring",stiffness:200,damping:16}} className="mx-auto grid h-24 w-24 place-items-center rounded-3xl bg-primary text-primary-foreground shadow-[0_8px_0_hsl(var(--primary)/0.45)]"><BookOpen className="h-12 w-12"/></motion.div>
      <div className="text-center"><p className="text-xs font-extrabold uppercase tracking-[.18em] text-primary">Lesson {lesson.sequence_number}{topicTitle? ` · ${topicTitle}`:""}</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight">{lesson.title}</h1>{unitTitle&&<p className="mt-1 text-sm text-muted-foreground">{unitTitle}</p>}</div>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-border bg-card p-3 text-center"><Clock className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-xl font-extrabold tabular-nums">{lesson.estimated_minutes?`${lesson.estimated_minutes}m`:"—"}</p><p className="text-xs font-semibold text-muted-foreground">Time</p></div>
        <div className="rounded-2xl border border-border bg-card p-3 text-center"><Layers className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-xl font-extrabold tabular-nums">{visible.length}</p><p className="text-xs font-semibold text-muted-foreground">Cards</p></div>
        <div className="rounded-2xl border border-border bg-card p-3 text-center"><ListChecks className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-xl font-extrabold tabular-nums">{practiceCount}</p><p className="text-xs font-semibold text-muted-foreground">Questions</p></div>
      </div>
      {lesson.learning_objectives?.length>0&&<div className="rounded-2xl bg-muted/50 p-4 text-sm"><p className="font-bold">What you will learn</p><ul className="mt-2 list-disc space-y-1 pl-5 leading-6">{lesson.learning_objectives.map((item,i)=><li key={i}>{item}</li>)}</ul></div>}
      {lesson.source_reference&&<p className="text-center text-xs text-muted-foreground">Textbook: {lesson.source_reference}</p>}
      <Button size="lg" className="w-full font-extrabold uppercase tracking-wide" disabled={!visible.length} onClick={()=>{setLessonStarted(true);requestAnimationFrame(()=>contentRef.current?.focus());}}><PlayCircle />Start lesson</Button>
    </div>;
  }
  if(done){
    const total=questionResults.length;
    const acc=total?Math.round((correctCount/total)*100):null;
    return <div className="learn-lesson-completion mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center gap-6 px-4 py-8 text-center">
      <motion.div initial={reduceMotion ? false : {scale:0.4,rotate:-12,opacity:0}} animate={{scale:1,rotate:0,opacity:1}} transition={reduceMotion ? {duration:0} : {type:"spring",stiffness:220,damping:14}} className="flex h-28 w-28 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_0_hsl(var(--primary)/0.5)]"><Trophy className="h-14 w-14"/></motion.div>
      <motion.div initial={reduceMotion ? false : {y:12,opacity:0}} animate={{y:0,opacity:1}} transition={reduceMotion ? {duration:0} : {delay:0.2}}>
        <h1 className="text-3xl font-extrabold">{challengeMode?"Boss Challenge finished":"Lesson complete!"}</h1>
        <p className="mt-2 leading-6 text-muted-foreground">{challengeMode?"Your topic status is calculated from completed lessons and evidence across the published topic questions.":`${lesson.title} is complete. Your learning road has been updated.`}</p>
      </motion.div>
      <motion.div initial={reduceMotion ? false : {y:12,opacity:0}} animate={{y:0,opacity:1}} transition={reduceMotion ? {duration:0} : {delay:0.35}} className="grid w-full grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-primary/30 p-4"><Target className="mx-auto h-5 w-5 text-primary"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{acc===null?"—":`${acc}%`}</p><p className="text-xs font-semibold uppercase text-muted-foreground">Accuracy</p></div>
        <div className="rounded-2xl border-2 border-accent/40 p-4"><Flame className="mx-auto h-5 w-5 text-accent"/><p className="mt-1 text-2xl font-extrabold tabular-nums">{correctCount}/{total}</p><p className="text-xs font-semibold uppercase text-muted-foreground">Correct</p></div>
      </motion.div>
      <p className="rounded-2xl bg-muted/50 p-4 text-left text-sm leading-6 text-muted-foreground">{challengeMode?"Topic mastery is shown on your learning road. It needs every lesson complete and strong accuracy across the topic's questions.":"Completing a lesson is not the same as mastering the topic. Mastery appears on your road once every lesson is complete and your answers across the topic are strong."}</p>
      {nextLesson && !challengeMode && <Button size="lg" className="w-full font-extrabold" onClick={() => navigate(`/learn/lesson/${nextLesson.id}`)}>Next lesson: {nextLesson.title}</Button>}
      <Button size="lg" variant={nextLesson && !challengeMode ? "outline" : "default"} className="w-full font-extrabold uppercase tracking-wide" onClick={()=>navigate(returnPath)}>Back to learning road</Button>
    </div>;
  }
  return <div className="learn-lesson-shell mx-auto flex min-h-[100svh] max-w-3xl flex-col px-4 sm:px-6" style={{ paddingBottom: feedbackHeight + 24 }}>
    <header className="learn-lesson-header sticky top-0 z-20 -mx-3 flex items-center gap-3 border-b border-border/70 bg-background/90 px-3 py-3 backdrop-blur-xl sm:-mx-4 sm:px-4">
      <Button variant="ghost" size="icon" aria-label="Close lesson" onClick={()=>setExitOpen(true)}><X /></Button>
      <div className="h-4 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Lesson progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className="h-full rounded-full bg-primary" animate={{width:`${progress}%`}} transition={reduceMotion?{duration:0}:{type:"spring",stiffness:120,damping:20}}/>
      </div>
      <span className="w-10 text-right text-xs font-bold tabular-nums text-muted-foreground">{step+1}/{visible.length||1}</span>
      <LearnLessonHelp lessonTitle={lesson.title} topic={topicTitle} text={String(active?.block.prompt || active?.block.text || active?.block.body || "")} hint={!challengeMode ? active?.block.hint : undefined} explanation={result?.explanation} returnPath={`/learn/lesson/${lesson.id}`} challenge={challengeMode} />
      <Button variant="ghost" size="icon" aria-pressed={soundOn} aria-label={soundOn?"Turn sound off":"Turn sound on"} title={soundOn?"Sound on":"Sound off"} onClick={()=>{const next=!soundOn;setSoundOn(next);setLearnSoundOn(next);}}>{soundOn?<Volume2 />:<VolumeX />}</Button>
    </header>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">{challengeMode?<><span className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 font-extrabold uppercase tracking-wide text-accent-foreground"><Swords className="h-3.5 w-3.5"/>Boss Challenge</span><span>{topicTitle}</span></>:<span>{`${unitTitle?unitTitle+" · ":""}${lesson.title}`}</span>}</div>
    
    <div ref={contentRef} tabIndex={-1} className="learn-lesson-content mt-6 flex-1 py-6 outline-none sm:mt-8 sm:py-8">
      <AnimatePresence mode="wait">
        {active?<motion.div key={step} initial={reduceMotion ? false : {opacity:0,x:40}} animate={{opacity:1,x:0}} exit={reduceMotion ? undefined : {opacity:0,x:-40}} transition={reduceMotion ? {duration:0} : {duration:0.22}}>{renderBlock(active)}</motion.div>
        :<p className="py-10 text-center text-muted-foreground">No {challengeMode?"published questions":"lesson content"} are available in this lesson yet.</p>}
      </AnimatePresence>
      {active?.sourceReference&&<p className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">Source: {active.sourceReference}</p>}
    </div>
    <div ref={feedbackRef} className={`learn-lesson-feedback fixed inset-x-0 bottom-0 z-30 border-t border-border/80 shadow-[0_-12px_32px_hsl(var(--foreground)/.08)] transition-colors ${result?(result.is_correct?"border-success/30 bg-background":"border-destructive/30 bg-background"):"border-border bg-background"} backdrop-blur`}>
      <div className="mx-auto max-w-2xl px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <AnimatePresence>
          {result&&<motion.div initial={reduceMotion ? false : {y:30,opacity:0}} animate={{y:0,opacity:1}} exit={reduceMotion ? undefined : {y:30,opacity:0}} role="status" aria-live="polite" className="mb-3 flex max-h-[30dvh] gap-3 overflow-y-auto">
            {result.is_correct?<CheckCircle2 className="h-8 w-8 shrink-0 text-success"/>:<XCircle className="h-8 w-8 shrink-0 text-destructive"/>}
            <div className="min-w-0"><p className={`text-lg font-extrabold ${result.is_correct?"text-success":"text-destructive"}`}>{result.is_correct?"Excellent!":"Not quite"}</p>
              {!result.is_correct&&(()=>{const t=(active?.block?.options||[]).find((o:any)=>o.id===result.correct_option)?.text;return t?<p className="text-sm font-semibold">Correct answer: {t}</p>:null;})()}
              {result.explanation&&<p className="mt-1 text-sm leading-6">{result.explanation}</p>}</div>
          </motion.div>}
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-3">
          {result&&!result.is_correct&&!challengeMode&&<Button variant="outline" size="lg" className="flex-1 font-extrabold uppercase" onClick={()=>resetQuestion(active?.key || "")}>Try again</Button>}
          {step>0&&!result&&<Button variant="ghost" size="icon" aria-label="Previous card" disabled={saving} onClick={()=>void move(step-1)}><ArrowLeft /></Button>}
          {isQuestion&&!result
            ?<Button size="lg" className="flex-1 font-extrabold uppercase tracking-wide" disabled={!active||!choices[active.key]||saving} onClick={()=>{if(active)void checkAnswer(active);}}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:"Check"}</Button>
            :<Button size="lg" variant={result?(result.is_correct?"success":"destructive"):"default"} className="flex-1 font-extrabold uppercase tracking-wide" disabled={saving||!active} onClick={goNext}>{saving?<Loader2 className="h-4 w-4 animate-spin"/>:step<visible.length-1?"Continue":challengeMode?"See results":"Finish lesson"}</Button>}
        </div>
      </div>
    </div>
    <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Leave this lesson?</AlertDialogTitle><AlertDialogDescription>Your last successfully saved position stays on your learning road. You can return to it later.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep learning</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={()=>navigate(returnPath)}>Leave lesson</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
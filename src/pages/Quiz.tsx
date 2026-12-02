import { db } from "@/integrations/untypedClient";
import React, { useEffect, useMemo, useState } from "react";
import { safeStorage } from "@/lib/safeStorage";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useQuiz, Quiz as QuizType, Question } from "@/context/QuizContext";
import QuizView from "@/components/quiz/QuizView";
import { useUser } from "@/context/UserContext";
import { useTier } from "@/context/TierContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Book,
  Calculator,
  Atom,
  BookOpen,
  Brain,
  Zap,
  Play,
  Clock3,
  SlidersHorizontal,
  ArrowRight,
  Sparkles,
  RotateCw,
} from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { difficultyFromLevel, normalizeDifficulty } from "@/lib/quizDifficulty";
import { normalizeSubject } from "@/lib/academicProfile";

const parseProfileGrade = (value: string | undefined, fallback: number) => {
  const match = String(value ?? "").match(/\d{1,2}/);
  const parsed = match ? Number(match[0]) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
};

const Quiz: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { quizzes, loading, loadError, fetchQuizzes } = useQuiz();
  const { user } = useUser();
  const tier = useTier();
  const upperStudent = tier === "upper";
  const [activeQuiz, setActiveQuiz] = useState<QuizType | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const defaultQuizGrade = tier === "upper" ? 9 : 5;
  const quizGradeMin = tier === "upper" ? 9 : tier === "middle" ? 5 : 5;
  const quizGradeMax = tier === "upper" ? 12 : tier === "middle" ? 8 : 12;
  const [selectedGrade, setSelectedGrade] = useState<string>(
    String(defaultQuizGrade),
  );
  const [difficulty, setDifficulty] = useState<
    "easy" | "medium" | "hard" | "extreme"
  >("easy");
  const [activeTab, setActiveTab] = useState<string>("browse");
  const [numQuestions, setNumQuestions] = useState<number>(10);
  const [topicFilter, setTopicFilter] = useState<string>("");
  const [questionTypeFilter, setQuestionTypeFilter] = useState<string>("");
  const [askedQuestions, setAskedQuestions] = useState<Set<string>>(new Set());
  const [attemptedQuestionIds, setAttemptedQuestionIds] = useState<Set<string>>(
    new Set(),
  );
  const [completedQuizIds, setCompletedQuizIds] = useState<Set<string>>(
    new Set(),
  );
  const [allowXPForActiveQuiz, setAllowXPForActiveQuiz] = useState(true);
  const [performanceOffset, setPerformanceOffset] = useState(0);

  useEffect(() => {
    const preferredGrade = parseProfileGrade(user?.grade, defaultQuizGrade);
    const boundedGrade = Number.isNaN(preferredGrade)
      ? defaultQuizGrade
      : Math.min(quizGradeMax, Math.max(quizGradeMin, preferredGrade));
    setSelectedGrade(boundedGrade.toString());
  }, [user?.grade, defaultQuizGrade, quizGradeMin, quizGradeMax]);

  useEffect(() => {
    const base = difficultyFromLevel(user?.level || 1).toLowerCase() as
      | "easy"
      | "medium"
      | "hard"
      | "extreme";
    setDifficulty(base);
  }, [user?.level]);

  const studentGrade = useMemo(() => {
    const preferredGrade = parseProfileGrade(user?.grade, defaultQuizGrade);
    return Number.isNaN(preferredGrade)
      ? defaultQuizGrade
      : Math.min(quizGradeMax, Math.max(quizGradeMin, preferredGrade));
  }, [user?.grade, defaultQuizGrade, quizGradeMin, quizGradeMax]);

  const selectedGradeNumber = useMemo(() => {
    const parsed = parseInt(selectedGrade, 10);
    return Number.isNaN(parsed)
      ? studentGrade
      : Math.min(quizGradeMax, Math.max(quizGradeMin, parsed));
  }, [selectedGrade, studentGrade, quizGradeMin, quizGradeMax]);

  const adaptiveDifficulty = useMemo<
    "easy" | "medium" | "hard" | "extreme"
  >(() => {
    const level = user?.level || 1;
    if (level <= 5) return "easy";
    if (level <= 10) return "medium";
    if (level <= 20) return "hard";
    return "extreme";
  }, [user?.level]);

  useEffect(() => {
    setDifficulty(adaptiveDifficulty);
  }, [adaptiveDifficulty]);

  const normalizeCategory = (value: string) => value.toLowerCase().trim();
  const rotateOptionsForBalance = (
    question: Question,
    quizIndexSeed: number,
    questionIndex: number,
  ): Question => {
    if (question.type !== "Multiple Choice") return question;

    const options = question.options.slice(0, 4);
    if (options.length < 2) return question;

    const shift = (quizIndexSeed + questionIndex) % options.length;
    if (shift === 0) return question;

    const rotatedOptions = options.map(
      (_, idx) => options[(idx + shift) % options.length],
    );
    return {
      ...question,
      options: rotatedOptions,
    };
  };

  const categories = useMemo(
    () => [
      ...new Set(
        quizzes
          .filter((quiz) => quiz.gradeLevel === selectedGradeNumber)
          .map((quiz) => quiz.category),
      ),
    ],
    [quizzes, selectedGradeNumber],
  );

  useEffect(() => {
    const requestedGrade = searchParams.get("grade");
    const requestedSubject = searchParams.get("subject");
    const requestedTopic = searchParams.get("topic") || "";
    const requestedType = searchParams.get("questionType") || "";
    const requestedDifficulty = searchParams.get("difficulty")?.toLowerCase();
    const requestedCount = Number(searchParams.get("count"));
    if (requestedGrade && !Number.isNaN(Number(requestedGrade)))
      setSelectedGrade(requestedGrade);
    if (requestedSubject) {
      const match = categories.find(
        (category) =>
          normalizeSubject(category) === normalizeSubject(requestedSubject),
      );
      if (match) setSelectedCategory(match);
    }
    if (requestedTopic) setTopicFilter(requestedTopic);
    if (requestedType) setQuestionTypeFilter(requestedType);
    if (
      ["easy", "medium", "hard", "extreme"].includes(requestedDifficulty || "")
    )
      setDifficulty(requestedDifficulty as typeof difficulty);
    if ([5, 10, 15, 20].includes(requestedCount))
      setNumQuestions(requestedCount);
    if (
      requestedSubject ||
      requestedTopic ||
      requestedType ||
      requestedDifficulty ||
      requestedCount
    )
      setActiveTab("random");
  }, [categories, searchParams]);

  // Topic Coverage can deep-link into regular Quizzes with a subject preselected.
  useEffect(() => {
    const requestedSubject = searchParams.get("subject");
    if (!requestedSubject || !categories.length) return;
    const match = categories.find(
      (category) =>
        normalizeSubject(category) === normalizeSubject(requestedSubject),
    );
    if (match) setSelectedCategory(match);
  }, [searchParams, categories]);

  // Create 10 practice sets per grade+subject with 10 questions each.
  const generatedPracticeQuizzes = useMemo(() => {
    const grade = selectedGradeNumber;
    if (Number.isNaN(grade)) return [];

    const quizzesByCategory = new Map<string, QuizType[]>();
    quizzes
      .filter((quiz) => quiz.gradeLevel === grade)
      .forEach((quiz) => {
        if (!quizzesByCategory.has(quiz.category))
          quizzesByCategory.set(quiz.category, []);
        quizzesByCategory.get(quiz.category)!.push(quiz);
      });

    const buildSet = (
      subjectQuizzes: QuizType[],
      category: string,
      questionCount: number,
      index: number,
    ): QuizType | null => {
      // Keep every practice set inside one real database quiz. The secure
      // submission RPC grades by quiz_id, so mixing questions from several
      // source quizzes would make client and server grade different sets.
      const sourceQuiz =
        subjectQuizzes[index % Math.max(subjectQuizzes.length, 1)];
      if (!sourceQuiz) return null;

      const matchingQuestions = sourceQuiz.questions.filter((question) => {
        const topicMatches =
          !topicFilter ||
          question.topic === topicFilter ||
          question.topic === "General";
        const typeMatches =
          !questionTypeFilter ||
          question.type.toLowerCase() ===
            questionTypeFilter
              .toLowerCase()
              .replace("fill in the blank", "fill in the blank");
        return topicMatches && typeMatches;
      });
      if (matchingQuestions.length < questionCount) return null;
      const selectedQuestions = matchingQuestions
        .slice(0, questionCount)
        .map((question, pickIndex) =>
          rotateOptionsForBalance(question, index, pickIndex),
        );

      const sourceQuizId = sourceQuiz.id;
      const setNumber = index + 1;

      return {
        id: `practice-g${grade}-${category.toLowerCase().replace(/\s+/g, "-")}-${questionCount}-${setNumber}`,
        sourceQuizId,
        title: `${category} Grade ${grade} Practice ${setNumber}`,
        description: `${questionCount} grade-level questions for Grade ${grade} ${category}`,
        questions: selectedQuestions,
        subject: sourceQuiz.subject || category,
        grade,
        difficulty: sourceQuiz.difficulty,
        timeLimit: questionCount * 30,
        createdBy: sourceQuizId,
        createdAt: new Date(),
        topics: sourceQuiz.topics || ["General"],
        category,
        gradeLevel: grade,
      };
    };

    const practiceSets: QuizType[] = [];
    const categoriesToBuild = selectedCategory
      ? [selectedCategory]
      : categories;

    categoriesToBuild.forEach((category) => {
      const subjectQuizzes = quizzesByCategory.get(category) || [];
      for (let i = 0; i < 10; i++) {
        const questionCount = numQuestions;
        const practiceSet = buildSet(
          subjectQuizzes,
          category,
          questionCount,
          i,
        );
        if (practiceSet) practiceSets.push(practiceSet);
      }
    });

    return practiceSets;
  }, [
    categories,
    quizzes,
    selectedCategory,
    selectedGradeNumber,
    topicFilter,
    questionTypeFilter,
    numQuestions,
  ]);

  const filteredQuizzes = generatedPracticeQuizzes;

  useEffect(() => {
    if (!user?.id) return;

    let cancelled = false;
    const storageKey = `completed-practice-quizzes:${user.id}`;
    let storedIds: string[] = [];
    try {
      const raw = safeStorage.getItem(storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed))
        storedIds = parsed.filter(
          (value): value is string => typeof value === "string",
        );
    } catch (error) {
      console.warn("Could not read saved quiz completion cache:", error);
    }

    const loadCompletedFromDatabase = async () => {
      try {
        const [resultsRes, attemptsRes] = await Promise.all([
          db.from("quiz_results").select("quiz_id").eq("student_id", user.id),
          db
            .from("question_attempts")
            .select("question_id")
            .eq("user_id", user.id),
        ]);
        if (resultsRes.error) throw resultsRes.error;
        if (attemptsRes.error) throw attemptsRes.error;
        if (cancelled) return;
        const dbIds = (resultsRes.data || [])
          .map((entry) => entry.quiz_id)
          .filter(Boolean);
        setCompletedQuizIds(new Set([...storedIds, ...dbIds]));
        setAttemptedQuestionIds(
          new Set((attemptsRes.data || []).map((entry) => entry.question_id)),
        );
      } catch (error) {
        if (!cancelled) {
          console.error("Could not load saved quiz progress:", error);
          setCompletedQuizIds(new Set(storedIds));
        }
      }
    };

    void loadCompletedFromDatabase();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !selectedCategory) return;

    const loadDifficultyOffset = async () => {
      const { data } = await db
        .from("quiz_results")
        .select("correct_answers,total_questions")
        .eq("student_id", user.id)
        .order("completed_at", { ascending: false })
        .limit(5);

      if (!data?.length) {
        setPerformanceOffset(0);
        return;
      }

      const totalCorrect = data.reduce(
        (sum, row) => sum + row.correct_answers,
        0,
      );
      const totalQuestions = data.reduce(
        (sum, row) => sum + row.total_questions,
        0,
      );
      const avgAccuracy =
        totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

      if (avgAccuracy >= 80) setPerformanceOffset(1);
      else if (avgAccuracy < 50) setPerformanceOffset(-1);
      else setPerformanceOffset(0);
    };

    loadDifficultyOffset();
  }, [selectedCategory, user?.id]);

  const handleStartQuiz = (quiz: QuizType) => {
    const isCompletedQuiz =
      completedQuizIds.has(quiz.id) ||
      (quiz.sourceQuizId && completedQuizIds.has(quiz.sourceQuizId));
    if (isCompletedQuiz) {
      toast.info(
        "You already completed this quiz set before. You can retake it for more practice.",
      );
    }

    const seenQuestionIds = new Set([
      ...attemptedQuestionIds,
      ...askedQuestions,
    ]);
    const freshQuestions = quiz.questions.filter(
      (q) => !seenQuestionIds.has(q.id),
    );
    const repeatedQuestions = quiz.questions.filter((q) =>
      seenQuestionIds.has(q.id),
    );
    const nextQuestions =
      freshQuestions.length > 0 ? freshQuestions : repeatedQuestions;

    if (nextQuestions.length === 0) {
      toast.error("No questions available for this quiz yet.");
      return;
    }

    const modifiedQuiz = {
      ...quiz,
      questions: nextQuestions,
    };
    setAllowXPForActiveQuiz(!isCompletedQuiz && repeatedQuestions.length === 0);
    setActiveQuiz(modifiedQuiz);
  };

  const handleCreateRandomQuiz = (requestedCategory?: string) => {
    const category = requestedCategory || selectedCategory;
    if (!category) {
      toast.error("Please select a subject first");
      return;
    }

    const difficultyMap: Record<typeof difficulty, QuizType["difficulty"]> = {
      easy: "Easy",
      medium: "Medium",
      hard: "Hard",
      extreme: "Extreme",
    };
    const targetDifficulty = difficultyMap[difficulty];

    const matchingQuizzes = quizzes.filter((quiz) => {
      const sameGrade = quiz.gradeLevel === selectedGradeNumber;
      const sameSubject =
        normalizeCategory(quiz.category) === normalizeCategory(category);
      const difficultyMatch =
        normalizeDifficulty(quiz.difficulty) ===
        normalizeDifficulty(targetDifficulty);
      return sameGrade && sameSubject && difficultyMatch;
    });

    if (matchingQuizzes.length === 0) {
      toast.error("No quiz available");
      return;
    }

    // Quick quizzes also use one real source quiz so secure server grading
    // matches exactly the questions shown to the student.
    const sourceQuiz =
      matchingQuizzes[Math.floor(Math.random() * matchingQuizzes.length)];
    const filteredQuestions = sourceQuiz.questions.filter((question) => {
      const topicMatches =
        !topicFilter ||
        question.topic === topicFilter ||
        question.topic === "General";
      const typeMatches =
        !questionTypeFilter ||
        question.type.toLowerCase() === questionTypeFilter.toLowerCase();
      return topicMatches && typeMatches;
    });
    const freshQuestions = filteredQuestions.filter(
      (question) => !attemptedQuestionIds.has(question.id),
    );
    const candidateQuestions =
      freshQuestions.length >= numQuestions
        ? freshQuestions
        : sourceQuiz.questions;
    const shuffledQuestions = [...candidateQuestions].sort(
      () => Math.random() - 0.5,
    );
    const selectedQuestions = shuffledQuestions
      .slice(0, numQuestions)
      .map((question, index) =>
        rotateOptionsForBalance(question, selectedGradeNumber, index),
      );

    if (selectedQuestions.length < numQuestions) {
      toast.error(
        `This ${category} quiz has only ${selectedQuestions.length} matching questions available.`,
      );
      return;
    }

    const randomQuiz: QuizType = {
      id: `quick-${category.toLowerCase().replace(/\s+/g, "-")}-g${selectedGradeNumber}-${Date.now()}`,
      sourceQuizId: sourceQuiz.id,
      title: `Adaptive ${category} Quiz - Grade ${selectedGradeNumber}`,
      description: `${numQuestions} curriculum-aligned ${targetDifficulty.toLowerCase()} questions based on your level`,
      questions: selectedQuestions,
      subject: sourceQuiz.subject || category,
      grade: selectedGradeNumber,
      difficulty: sourceQuiz.difficulty,
      timeLimit: numQuestions * 30,
      createdBy: sourceQuiz.id,
      createdAt: new Date(),
      topics: sourceQuiz.topics || ["General"],
      category,
      gradeLevel: selectedGradeNumber,
    };

    setAllowXPForActiveQuiz(true);
    setActiveQuiz(randomQuiz);
    toast.success(
      `Created an adaptive ${adaptiveDifficulty} ${category} quiz with ${selectedQuestions.length} new questions`,
    );
  };

  const handleQuizComplete = (
    score: number,
    completedQuestionIds: string[],
  ) => {
    const newAskedQuestions = new Set(askedQuestions);
    completedQuestionIds.forEach((id) => newAskedQuestions.add(id));
    setAskedQuestions(newAskedQuestions);
    setAttemptedQuestionIds((prev) => {
      const next = new Set(prev);
      completedQuestionIds.forEach((id) => next.add(id));
      return next;
    });
    if (activeQuiz && user?.id) {
      const nextCompleted = new Set(completedQuizIds);
      nextCompleted.add(activeQuiz.id);
      if (activeQuiz.sourceQuizId) nextCompleted.add(activeQuiz.sourceQuizId);
      setCompletedQuizIds(nextCompleted);
      safeStorage.setItem(
        `completed-practice-quizzes:${user.id}`,
        JSON.stringify(Array.from(nextCompleted)),
      );
    }
  };

  const handleExitQuiz = () => {
    setActiveQuiz(null);
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case "math":
        return <Calculator className="h-5 w-5" />;
      case "science":
        return <Atom className="h-5 w-5" />;
      case "english":
        return <BookOpen className="h-5 w-5" />;
      case "general knowledge":
        return <Brain className="h-5 w-5" />;
      default:
        return <Book className="h-5 w-5" />;
    }
  };

  const getXPPerCorrectAnswer = (
    difficulty: "Easy" | "Medium" | "Hard" | "Extreme",
  ) => {
    switch (difficulty) {
      case "Easy":
        return 2;
      case "Medium":
        return 4;
      case "Hard":
        return 6;
      case "Extreme":
        return 8;
      default:
        return 4;
    }
  };

  if (activeQuiz) {
    return (
      <QuizView
        quiz={activeQuiz}
        onComplete={handleQuizComplete}
        onExit={handleExitQuiz}
        allowXP={allowXPForActiveQuiz}
      />
    );
  }

  const featuredQuiz = filteredQuizzes[0];
  const totalAvailableQuestions = filteredQuizzes.reduce(
    (sum, quiz) => sum + quiz.questions.length,
    0,
  );
  const subjectTone = (category: string) => {
    const key = category.toLowerCase();
    if (key.includes("math")) return "bg-[#eaf5f0] text-[#176b5a]";
    if (key.includes("science")) return "bg-[#eef0fb] text-[#4e4c9a]";
    if (key.includes("english")) return "bg-[#fff0e8] text-[#b75b32]";
    return "bg-muted text-primary";
  };
  return (
    <div
      className={
        upperStudent
          ? "tier-upper min-h-screen bg-background text-foreground"
          : "tier-middle min-h-screen bg-background text-foreground"
      }
    >
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pb-12 lg:px-8 lg:pt-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                Quick practice
              </p>
              <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
                Ready for a quick win?
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                Choose a recommended quiz or build a focused session around what
                you want to improve.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground sm:self-auto">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              Grade {selectedGradeNumber} practice
            </div>
          </div>
          {loadError && (
            <div
              role="alert"
              className="mb-6 flex flex-col gap-3 rounded-2xl border border-destructive/25 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-destructive">
                  We couldn’t load the approved quiz bank.
                </p>
                <p className="mt-1 text-muted-foreground">
                  Your setup is safe. Try reconnecting before starting a new
                  session.
                </p>
              </div>
              <Button variant="outline" onClick={() => void fetchQuizzes()}>
                <RotateCw className="mr-2 h-4 w-4" />
                Retry
              </Button>
            </div>
          )}
          <section aria-labelledby="recommended-heading" className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <p
                id="recommended-heading"
                className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground"
              >
                Recommended for you
              </p>
              <span className="text-xs text-muted-foreground">
                {totalAvailableQuestions} questions available
              </span>
            </div>
            <Card className="overflow-hidden border-primary/15 bg-card shadow-[0_12px_30px_hsl(var(--foreground)/.06)]">
              <div className="grid gap-0 lg:grid-cols-[1fr_auto]">
                <CardContent className="p-6 sm:p-8">
                  {loading ? (
                    <div className="space-y-3">
                      <div className="h-3 w-32 animate-pulse rounded bg-muted" />
                      <div className="h-8 max-w-md animate-pulse rounded bg-muted" />
                      <div className="h-4 max-w-sm animate-pulse rounded bg-muted" />
                    </div>
                  ) : featuredQuiz ? (
                    <>
                      <div className="mb-5 flex items-start justify-between gap-4">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${subjectTone(featuredQuiz.category)}`}
                        >
                          {getCategoryIcon(featuredQuiz.category)}
                        </div>
                        <Badge
                          variant="outline"
                          className="rounded-full border-primary/20 bg-primary/5 text-primary"
                        >
                          {featuredQuiz.difficulty}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-muted-foreground">
                        Based on your available curriculum ·{" "}
                        {featuredQuiz.category}
                      </p>
                      <h2 className="mt-2 max-w-xl text-2xl font-bold sm:text-3xl">
                        {featuredQuiz.title}
                      </h2>
                      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                        {featuredQuiz.description ||
                          `A focused Grade ${selectedGradeNumber} check-in to build confidence.`}
                      </p>
                      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 className="h-4 w-4 text-primary" />
                          {Math.max(
                            1,
                            Math.round(
                              (featuredQuiz.questions.length * 30) / 60,
                            ),
                          )}{" "}
                          min
                        </span>
                        <span>{featuredQuiz.questions.length} questions</span>
                        <span className="text-primary">
                          +
                          {featuredQuiz.questions.length *
                            getXPPerCorrectAnswer(featuredQuiz.difficulty)}{" "}
                          XP
                        </span>
                      </div>
                    </>
                  ) : (
                    <div>
                      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                        <BookOpen className="h-6 w-6" />
                      </div>
                      <h2 className="text-xl font-bold">
                        Your next practice set is waiting
                      </h2>
                      <p className="mt-2 text-sm text-muted-foreground">
                        No approved quizzes match Grade {selectedGradeNumber}{" "}
                        yet. Try another grade or check back soon.
                      </p>
                    </div>
                  )}
                </CardContent>
                <div className="flex items-end bg-primary/[.04] p-6 sm:p-8 lg:min-w-[220px] lg:items-center">
                  <Button
                    className="h-12 w-full rounded-xl px-6 font-bold sm:w-auto lg:w-full"
                    disabled={!featuredQuiz || loading}
                    onClick={() =>
                      featuredQuiz && handleStartQuiz(featuredQuiz)
                    }
                  >
                    <Play className="mr-2 h-4 w-4" />
                    Start quiz
                  </Button>
                </div>
              </div>
            </Card>
          </section>
          <section aria-labelledby="subjects-heading" className="mb-8">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
                  Explore by subject
                </p>
                <h2 id="subjects-heading" className="mt-1 text-xl font-bold">
                  Pick a lane
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {categories.length} subjects
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(category);
                    setActiveTab("random");
                  }}
                  className={`group rounded-2xl border border-border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_8px_20px_hsl(var(--foreground)/.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selectedCategory === category ? "border-primary/50 ring-1 ring-primary/20" : ""}`}
                >
                  <div
                    className={`mb-5 flex h-10 w-10 items-center justify-center rounded-xl ${subjectTone(category)}`}
                  >
                    {getCategoryIcon(category)}
                  </div>
                  <p className="font-semibold">{category}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {quizzes
                      .filter(
                        (quiz) =>
                          quiz.category === category &&
                          quiz.gradeLevel === selectedGradeNumber,
                      )
                      .reduce(
                        (sum, quiz) => sum + quiz.questions.length,
                        0,
                      )}{" "}
                    questions
                  </p>
                  <ArrowRight className="mt-4 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </button>
              ))}
              {!loading && categories.length === 0 && (
                <div className="col-span-full rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  Subjects will appear here when approved quizzes are available.
                </div>
              )}
            </div>
          </section>
          <section className="rounded-3xl border border-border bg-card p-5 sm:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  Quick practice
                </p>
                <h2 className="mt-2 text-xl font-bold">
                  Build your own session
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                  Choose a subject, difficulty, and question count when you want
                  something more specific.
                </p>
              </div>
              <Button
                variant="outline"
                className="h-11 shrink-0 rounded-xl"
                onClick={() =>
                  setActiveTab(activeTab === "random" ? "browse" : "random")
                }
              >
                <SlidersHorizontal className="mr-2 h-4 w-4" />
                {activeTab === "random" ? "Hide options" : "Customize quiz"}
              </Button>
            </div>
            {activeTab === "random" && (
              <div className="mt-6 border-t border-border pt-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-2 text-sm font-semibold">
                    Subject
                    <Select
                      value={selectedCategory || ""}
                      onValueChange={(value) =>
                        setSelectedCategory(value || null)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose subject" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="space-y-2 text-sm font-semibold">
                    Grade
                    <Select
                      value={selectedGrade}
                      onValueChange={setSelectedGrade}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from(
                          { length: quizGradeMax - quizGradeMin + 1 },
                          (_, index) => quizGradeMin + index,
                        ).map((grade) => (
                          <SelectItem key={grade} value={String(grade)}>
                            Grade {grade}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="space-y-2 text-sm font-semibold">
                    Difficulty
                    <Select
                      value={difficulty}
                      onValueChange={(value) =>
                        setDifficulty(value as typeof difficulty)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                        <SelectItem value="extreme">Extreme</SelectItem>
                      </SelectContent>
                    </Select>
                  </label>
                  <label className="space-y-2 text-sm font-semibold">
                    Questions
                    <Select
                      value={String(numQuestions)}
                      onValueChange={(value) => setNumQuestions(Number(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[5, 10, 15, 20].map((count) => (
                          <SelectItem key={count} value={String(count)}>
                            {count} questions
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                </div>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    Adaptive difficulty is currently set to{" "}
                    <span className="font-semibold text-foreground">
                      {adaptiveDifficulty}
                    </span>{" "}
                    from your level {user?.level || 1}.
                  </p>
                  <Button
                    className="h-11 rounded-xl"
                    disabled={!selectedCategory || loading}
                    onClick={() => handleCreateRandomQuiz()}
                  >
                    <Zap className="mr-2 h-4 w-4" />
                    Generate &amp; start
                  </Button>
                </div>
              </div>
            )}
          </section>
        </motion.div>
      </main>
    </div>
  );
};

export default Quiz;

import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Filter, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useQuiz } from "@/context/QuizContext";
import { useUser } from "@/context/UserContext";
import { getUserTier } from "@/lib/getUserTier";

const QuizFilter: React.FC = () => {
  const navigate = useNavigate();
  const { quizzes, loading: quizzesLoading, setQuizFilters } = useQuiz();
  const { user } = useUser();
  const upperStudent = getUserTier(user?.grade) === "upper";
  const [grade, setGrade] = useState<string>(
    upperStudent
      ? String(Number((user?.grade || "").match(/\d+/)?.[0] || 9))
      : "",
  );
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [questionType, setQuestionType] = useState("");
  const [questionCount, setQuestionCount] = useState("10");
  const grades = useMemo(
    () =>
      upperStudent
        ? ["9", "10", "11", "12"]
        : ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
    [upperStudent],
  );
  const availableQuizzes = useMemo(
    () =>
      quizzes.filter((quiz) => {
        const value = Number(quiz.gradeLevel);
        return (
          Number.isFinite(value) &&
          value >= Number(grades[0]) &&
          value <= Number(grades[grades.length - 1])
        );
      }),
    [quizzes, grades],
  );
  const subjects = useMemo(
    () =>
      [
        ...new Set(
          availableQuizzes.map((quiz) => quiz.category).filter(Boolean),
        ),
      ].sort(),
    [availableQuizzes],
  );
  const topicOptions = useMemo(() => {
    const values = new Set<string>();
    availableQuizzes
      .filter((quiz) => !subject || quiz.category === subject)
      .forEach((quiz) =>
        quiz.questions.forEach((question) => {
          if (question.topic && question.topic !== "General")
            values.add(question.topic);
        }),
      );
    return [...values].sort();
  }, [availableQuizzes, subject]);
  const difficulties = useMemo(
    () =>
      [
        ...new Set(
          availableQuizzes.map((quiz) => quiz.difficulty).filter(Boolean),
        ),
      ].map((value) => String(value)),
    [availableQuizzes],
  );
  const questionTypes = useMemo(
    () =>
      [
        ...new Set(
          availableQuizzes
            .flatMap((quiz) => quiz.questions.map((question) => question.type))
            .filter(Boolean),
        ),
      ].sort(),
    [availableQuizzes],
  );
  const activeFilters = [
    { label: "Grade", value: grade },
    { label: "Subject", value: subject },
    { label: "Topic", value: topic },
    { label: "Difficulty", value: difficulty },
    { label: "Type", value: questionType },
  ].filter((filter) => filter.value);
  const resetFilters = () => {
    setGrade(
      upperStudent
        ? String(Number((user?.grade || "").match(/\d+/)?.[0] || 9))
        : "",
    );
    setSubject("");
    setTopic("");
    setDifficulty("");
    setQuestionType("");
    setQuestionCount("10");
  };
  const applyFilters = () => {
    const filters = { grade, subject, topic, difficulty, questionType };
    setQuizFilters(filters);
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    params.set("count", questionCount);
    navigate(`/quiz?${params.toString()}`);
  };
  const fieldClass = "mt-2 w-full rounded-xl";
  return (
    <div
      className={
        upperStudent
          ? "tier-upper min-h-screen bg-background text-foreground"
          : "tier-middle min-h-screen bg-background text-foreground"
      }
    >
      <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-6 sm:px-6 sm:pb-12 lg:pt-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className="mb-8 flex items-start gap-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Back to Practice"
              onClick={() => navigate("/quiz")}
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                Quick practice
              </p>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Build your own session
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                Choose only the filters that matter. We’ll keep the question
                bank grounded in approved curriculum content.
              </p>
            </div>
          </div>
          <Card className="overflow-hidden rounded-3xl border-border bg-card shadow-[0_12px_30px_hsl(var(--foreground)/.05)]">
            <div className="border-b border-border bg-primary/[.04] p-5 sm:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Filter className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                    Practice setup
                  </p>
                  <h2 className="text-lg font-bold">
                    What do you want to work on?
                  </h2>
                </div>
              </div>
            </div>
            <CardContent className="space-y-7 p-5 sm:p-7">
              {quizzesLoading && (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">
                  Loading approved question-bank options…
                </div>
              )}
              {!quizzesLoading && subjects.length === 0 && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-muted-foreground">
                  There are no approved quizzes in this grade range yet. You can
                  reset the setup or return to Practice.
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="practice-grade">Grade level</Label>
                  <Select value={grade} onValueChange={setGrade}>
                    <SelectTrigger id="practice-grade" className={fieldClass}>
                      <SelectValue placeholder="Choose a grade" />
                    </SelectTrigger>
                    <SelectContent>
                      {grades.map((value) => (
                        <SelectItem key={value} value={value}>
                          Grade {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="practice-subject">Subject</Label>
                  <Select
                    value={subject}
                    onValueChange={(value) => {
                      setSubject(value);
                      setTopic("");
                    }}
                  >
                    <SelectTrigger id="practice-subject" className={fieldClass}>
                      <SelectValue placeholder="Choose a subject" />
                    </SelectTrigger>
                    <SelectContent>
                      {subjects.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="practice-topic">
                    Topic{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Select
                    value={topic}
                    onValueChange={setTopic}
                    disabled={!subject}
                  >
                    <SelectTrigger id="practice-topic" className={fieldClass}>
                      <SelectValue
                        placeholder={
                          subject ? "Choose a topic" : "Choose a subject first"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {topicOptions.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="practice-difficulty">
                    Difficulty{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Select value={difficulty} onValueChange={setDifficulty}>
                    <SelectTrigger
                      id="practice-difficulty"
                      className={fieldClass}
                    >
                      <SelectValue placeholder="Any difficulty" />
                    </SelectTrigger>
                    <SelectContent>
                      {difficulties.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="practice-type">
                    Question type{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Select value={questionType} onValueChange={setQuestionType}>
                    <SelectTrigger id="practice-type" className={fieldClass}>
                      <SelectValue placeholder="Any question type" />
                    </SelectTrigger>
                    <SelectContent>
                      {questionTypes.map((value) => (
                        <SelectItem key={value} value={value}>
                          {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="practice-count">Question count</Label>
                  <Select
                    value={questionCount}
                    onValueChange={setQuestionCount}
                  >
                    <SelectTrigger id="practice-count" className={fieldClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 10, 15, 20].map((value) => (
                        <SelectItem key={value} value={String(value)}>
                          {value} questions
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="rounded-2xl border border-border bg-muted/35 p-4">
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">Your session</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {questionCount} questions
                      {grade ? ` · Grade ${grade}` : ""}
                      {subject ? ` · ${subject}` : " · Any subject"}
                      {difficulty ? ` · ${difficulty}` : ""}
                    </p>
                  </div>
                </div>
                {activeFilters.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activeFilters.map((filter) => (
                      <Badge
                        key={filter.label}
                        variant="outline"
                        className="rounded-full bg-card"
                      >
                        {filter.label}: {filter.value}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button
                  variant="ghost"
                  className="rounded-xl"
                  onClick={resetFilters}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Reset
                </Button>
                <Button
                  className="h-12 rounded-xl px-6 font-bold"
                  onClick={applyFilters}
                >
                  <Check className="mr-2 h-4 w-4" />
                  Start with these filters
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
};
export default QuizFilter;

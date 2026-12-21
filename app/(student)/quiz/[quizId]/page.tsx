"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RotateCcw, Trophy, XCircle } from "lucide-react";
import { getCourseById, getQuiz, submitQuiz } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { PublicQuiz, QuizResult } from "@/lib/types";
import { Button, Card, LinkButton, Skeleton } from "@/components/ui";
import { ProgressBar } from "@/components/ProgressBar";
import { EmptyState } from "@/components/EmptyState";

function QuestionBlock({
  q,
  n,
  answer,
  onAnswer,
}: {
  q: PublicQuiz["questions"][number];
  n: number;
  answer: number | undefined;
  onAnswer: (i: number) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-4 font-serif text-lg font-semibold leading-snug text-brand-900">
        <span className="me-2 text-gold-600">{n}.</span>
        {q.text}
      </legend>
      <div className="space-y-2.5">
        {q.options.map((opt, i) => {
          const checked = answer === i;
          return (
            <label
              key={i}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500",
                checked ? "border-brand-600 bg-brand-50 font-medium text-brand-900" : "border-line bg-white hover:border-brand-300",
              )}
            >
              <input type="radio" name={q.id} checked={checked} onChange={() => onAnswer(i)} className="sr-only" />
              <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                checked ? "border-brand-700 bg-brand-700 text-white" : "border-stone-300 text-muted")}>
                {String.fromCharCode(65 + i)}
              </span>
              <span dir="auto">{opt}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function QuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const quizQ = useQuery(() => getQuiz(quizId), [quizId]);
  const quiz = quizQ.data;
  const courseQ = useQuery(async () => (quiz ? getCourseById(quiz.courseId) : null), [quiz?.courseId]);
  const [mode, setMode] = useState<"single" | "all">("single");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);

  if (quizQ.loading)
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-2 w-full" />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
      </div>
    );
  if (!quiz) return <EmptyState title={t("common.notFound")} action={<LinkButton href="/courses" variant="outline">{t("common.back")}</LinkButton>} />;

  const total = quiz.questions.length;
  const answered = answers.filter((a) => a !== undefined).length;
  const course = courseQ.data;
  const backHref = course ? `/courses/${course.slug}` : "/courses";
  const setAnswer = (qi: number, i: number) => {
    setError("");
    setAnswers((a) => { const n = [...a]; n[qi] = i; return n; });
  };

  async function submit() {
    if (answered < total) {
      setError(t("quiz.unanswered"));
      if (mode === "single") setStep(quiz!.questions.findIndex((_, i) => answers[i] === undefined));
      return;
    }
    setBusy(true);
    try {
      setResult(await submitQuiz(user!.id, quiz!.id, answers as number[]));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setBusy(false);
    }
  }

  function retake() {
    setResult(null);
    setAnswers([]);
    setStep(0);
  }

  // ------------------------------------------------------------- result
  if (result) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className={cn("overflow-hidden text-center", result.passed ? "border-brand-200" : "border-red-200")}>
          <div className={cn("px-6 py-8", result.passed ? "aimms-pattern text-white" : "bg-red-50")}>
            {result.passed ? <Trophy className="mx-auto h-12 w-12 text-gold-400" aria-hidden /> : <XCircle className="mx-auto h-12 w-12 text-red-700" aria-hidden />}
            <h1 className={cn("mt-3 font-serif text-2xl font-semibold", !result.passed && "text-red-900")}>
              {result.passed ? t("quiz.passed") : t("quiz.failed")}
            </h1>
            <p className={cn("mt-1 text-sm", result.passed ? "text-brand-100/85" : "text-red-800")}>
              {result.passed ? t("quiz.passedDesc") : t("quiz.failedDesc")}
            </p>
          </div>
          <div className="flex items-center justify-center gap-8 p-6">
            <div>
              <p className="text-xs text-muted">{t("quiz.score")}</p>
              <p className="font-serif text-4xl font-semibold text-brand-900">{result.score}/{result.total}</p>
            </div>
            <div className="h-12 w-px bg-line" />
            <div>
              <p className="text-xs text-muted">%</p>
              <p className={cn("font-serif text-4xl font-semibold", result.passed ? "text-brand-700" : "text-red-700")}>{result.percent}%</p>
              <p className="text-xs text-muted">{t("quiz.passMark")}: <span>{quiz.passPercent}%</span></p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 border-t border-line p-4">
            <Button variant="outline" onClick={retake}><RotateCcw className="h-4 w-4" aria-hidden />{t("quiz.retake")}</Button>
            <LinkButton href={backHref}>{t("quiz.backToCourse")}</LinkButton>
          </div>
        </Card>

        <section aria-labelledby="review-h" className="space-y-3">
          <h2 id="review-h" className="font-serif text-xl font-semibold text-brand-900">{t("quiz.review")}</h2>
          {quiz.questions.map((q, qi) => {
            const mine = result.answers[qi];
            const { correctIndex, explanation } = result.review[qi];
            const ok = mine === correctIndex;
            return (
              <Card key={q.id} className="p-4 sm:p-5">
                <div className="flex gap-3">
                  {ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-label="Correct" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" aria-label="Incorrect" />}
                  <div className="min-w-0 space-y-2">
                    <p className="font-medium text-ink"><span>{qi + 1}.</span> {q.text}</p>
                    {!ok && (
                      <p className="text-sm text-red-800"><span className="font-medium">{t("quiz.yourAnswer")}:</span> {q.options[mine]}</p>
                    )}
                    <p className="text-sm text-brand-700"><span className="font-medium">{t("quiz.correctAnswer")}:</span> {q.options[correctIndex]}</p>
                    {explanation && <p className="rounded-lg bg-paper px-3 py-2 text-sm text-muted">{explanation}</p>}
                  </div>
                </div>
              </Card>
            );
          })}
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------- taking
  const q = quiz.questions[step];
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {course?.title ?? t("common.back")}
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">{t("lesson.quiz")}</p>
          <h1 className="font-serif text-2xl font-semibold text-brand-900">{quiz.title}</h1>
          <p className="text-sm text-muted">{t("quiz.passMark")}: <span>{quiz.passPercent}%</span> · <span>{total}</span> MCQs</p>
        </div>
        <div role="group" aria-label="Display mode" className="inline-flex self-start rounded-lg border border-line bg-white p-1 text-xs">
          {(["single", "all"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m}
              className={cn("rounded-md px-2.5 py-1.5 font-medium", mode === m ? "bg-brand-800 text-white" : "text-muted hover:text-ink")}>
              {m === "single" ? t("quiz.oneAtATime") : t("quiz.allOnPage")}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex justify-between text-xs text-muted">
          <span>{t("quiz.question")} <span>{mode === "single" ? step + 1 : answered}</span> {t("quiz.of")} <span>{total}</span></span>
        </div>
        <ProgressBar value={(answered / total) * 100} size="sm" label={t("common.progress")} />
      </div>

      {mode === "single" ? (
        <Card className="p-5 sm:p-6">
          <QuestionBlock q={q} n={step + 1} answer={answers[step]} onAnswer={(i) => setAnswer(step, i)} />
          <div className="mt-6 flex items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStep((s) => s - 1)} disabled={step === 0}>
              <ArrowLeft className="h-4 w-4" aria-hidden />{t("quiz.prev")}
            </Button>
            {step < total - 1 ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={answers[step] === undefined}>
                {t("quiz.next")}<ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button variant="gold" onClick={submit} disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {busy ? t("quiz.submitting") : t("quiz.submit")}
              </Button>
            )}
          </div>
          <div className="mt-5 flex justify-center gap-1.5" aria-hidden>
            {quiz.questions.map((_, i) => (
              <button key={i} tabIndex={-1} onClick={() => setStep(i)}
                className={cn("h-2 w-2 rounded-full", i === step ? "bg-brand-700 w-5" : answers[i] !== undefined ? "bg-brand-300" : "bg-stone-300")} />
            ))}
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {quiz.questions.map((qq, qi) => (
            <Card key={qq.id} className="p-5 sm:p-6">
              <QuestionBlock q={qq} n={qi + 1} answer={answers[qi]} onAnswer={(i) => setAnswer(qi, i)} />
            </Card>
          ))}
          <Button variant="gold" size="lg" className="w-full" onClick={submit} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {busy ? t("quiz.submitting") : t("quiz.submit")}
          </Button>
        </div>
      )}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}

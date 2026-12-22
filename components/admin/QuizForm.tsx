"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { createQuiz, getQuizForEdit, updateQuiz, type QuestionInput } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button, Card, Field, Input, Skeleton, Textarea } from "../ui";

const blankQuestion = (): QuestionInput => ({ text: "", options: ["", ""], correctIndex: 0, explanation: "" });

type QErrors = { text?: string; options?: string };

/** Create or edit a quiz: title, pass mark and multiple-choice questions with one correct option each. */
export function QuizForm({ courseId, quizId, onDone }: { courseId: string; quizId?: string; onDone: () => void }) {
  const { t } = useI18n();
  const [loaded, setLoaded] = useState(!quizId);
  const [title, setTitle] = useState("");
  const [pass, setPass] = useState("60");
  const [qs, setQs] = useState<QuestionInput[]>(() => [blankQuestion()]);
  const [errors, setErrors] = useState<{ title?: string; pass?: string; questions?: string; q: QErrors[] }>({ q: [] });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!quizId) return;
    let alive = true;
    getQuizForEdit(quizId).then((z) => {
      if (!alive) return;
      if (z) {
        setTitle(z.title);
        setPass(String(z.passPercent));
        setQs(z.questions.map((q) => ({ text: q.text, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation ?? "" })));
      }
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [quizId]);

  const editQ = (i: number, patch: Partial<QuestionInput>) => {
    setQs((all) => all.map((q, j) => (j === i ? { ...q, ...patch } : q)));
    setErrors((e) => ({ ...e, questions: undefined, q: e.q.map((x, j) => (j === i ? {} : x)) }));
  };
  const moveQ = (i: number, d: -1 | 1) =>
    setQs((all) => {
      const next = [...all];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  const removeQ = (i: number) => (setQs((all) => all.filter((_, j) => j !== i)), setErrors((e) => ({ ...e, q: e.q.filter((_, j) => j !== i) })));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const passN = Number(pass);
    const e: typeof errors = { q: [] };
    if (!title.trim()) e.title = t("common.required");
    if (!Number.isInteger(passN) || passN < 1 || passN > 100) e.pass = t("qz.fPassInvalid");
    if (!qs.length) e.questions = t("qz.needQuestion");
    let bad = !!(e.title || e.pass || e.questions);
    e.q = qs.map((q) => {
      const qe: QErrors = {};
      if (!q.text.trim()) qe.text = t("common.required");
      if (q.options.length < 2 || q.options.some((o) => !o.trim())) qe.options = t("qz.optionsInvalid");
      if (qe.text || qe.options) bad = true;
      return qe;
    });
    setErrors(e);
    if (bad) return;
    const input = {
      title: title.trim(),
      passPercent: passN,
      questions: qs.map((q) => ({ text: q.text.trim(), options: q.options.map((o) => o.trim()), correctIndex: q.correctIndex, explanation: q.explanation?.trim() || undefined })),
    };
    setBusy(true);
    try {
      if (quizId) await updateQuiz(quizId, input);
      else await createQuiz(courseId, input);
      toast.success(t(quizId ? "qz.updated" : "qz.created"));
      onDone();
    } catch {
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  if (!loaded)
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <Field label={t("qz.fTitle")} error={errors.title} required>
          {({ id, describedBy, invalid }) => (
            <Input id={id} value={title} onChange={(e) => (setTitle(e.target.value), setErrors((x) => ({ ...x, title: undefined })))} aria-describedby={describedBy} invalid={invalid} />
          )}
        </Field>
        <Field label={t("qz.fPass")} error={errors.pass} required>
          {({ id, describedBy, invalid }) => (
            <Input id={id} type="number" inputMode="numeric" min={1} max={100} value={pass} onChange={(e) => (setPass(e.target.value), setErrors((x) => ({ ...x, pass: undefined })))} aria-describedby={describedBy} invalid={invalid} />
          )}
        </Field>
      </div>

      {quizId && <p className="rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-700">{t("qz.editWarning")}</p>}

      <ol className="space-y-4">
        {qs.map((q, i) => {
          const qe = errors.q[i] ?? {};
          const label = `${t("qz.question")} ${i + 1}`;
          return (
            <li key={i}>
              <Card className="p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-brand-900">{label}</h3>
                  <div className="flex items-center">
                    <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => moveQ(i, -1)} aria-label={`${t("common.moveUp")}: ${label}`}><ArrowUp className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" disabled={i === qs.length - 1} onClick={() => moveQ(i, 1)} aria-label={`${t("common.moveDown")}: ${label}`}><ArrowDown className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" disabled={qs.length === 1} className="text-red-700 hover:bg-red-50" onClick={() => removeQ(i)} aria-label={`${t("qz.removeQuestion")}: ${label}`}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <div className="space-y-3">
                  <Field label={t("qz.fText")} error={qe.text} required>
                    {({ id, describedBy, invalid }) => (
                      <Textarea id={id} rows={2} className="min-h-0" value={q.text} onChange={(e) => editQ(i, { text: e.target.value })} aria-describedby={describedBy} invalid={invalid} />
                    )}
                  </Field>
                  <fieldset>
                    <legend className="mb-1.5 text-sm font-medium text-ink">
                      {t("qz.options")}<span className="ms-0.5 text-red-700" aria-hidden>*</span>
                    </legend>
                    <div className="space-y-2">
                      {q.options.map((o, oi) => (
                        <div key={oi} className="flex items-center gap-2">
                          <label className={cn("flex w-[5.25rem] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium", q.correctIndex === oi ? "bg-brand-50 text-brand-800" : "text-muted")}>
                            <input type="radio" name={`correct-${i}`} checked={q.correctIndex === oi} onChange={() => editQ(i, { correctIndex: oi })}
                              aria-label={`${t("qz.markCorrect")}: ${t("qz.option")} ${oi + 1}`} className="accent-brand-700" />
                            {q.correctIndex === oi ? t("qz.correct") : String.fromCharCode(65 + oi)}
                          </label>
                          <Input value={o} invalid={!!qe.options && !o.trim()} aria-label={`${label}, ${t("qz.option")} ${oi + 1}`}
                            onChange={(e) => editQ(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
                          <Button variant="ghost" size="icon" disabled={q.options.length <= 2} aria-label={`${t("qz.removeOption")} ${oi + 1}`}
                            onClick={() => editQ(i, {
                              options: q.options.filter((_, k) => k !== oi),
                              correctIndex: q.correctIndex === oi ? 0 : q.correctIndex > oi ? q.correctIndex - 1 : q.correctIndex,
                            })}>
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    {qe.options && <p className="mt-1 text-sm text-red-700" role="alert">{qe.options}</p>}
                    {q.options.length < 6 && (
                      <Button variant="ghost" size="sm" className="mt-1 text-brand-700" onClick={() => editQ(i, { options: [...q.options, ""] })}>
                        <Plus className="h-3.5 w-3.5" aria-hidden />{t("qz.addOption")}
                      </Button>
                    )}
                  </fieldset>
                  <Field label={t("qz.fExplanation")} hint={t("qz.fExplanationHint")}>
                    {({ id, describedBy }) => (
                      <Input id={id} value={q.explanation ?? ""} onChange={(e) => editQ(i, { explanation: e.target.value })} aria-describedby={describedBy} />
                    )}
                  </Field>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
      {errors.questions && <p className="text-sm text-red-700" role="alert">{errors.questions}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
        <Button variant="secondary" onClick={() => setQs((all) => [...all, blankQuestion()])} disabled={qs.length >= 100}>
          <Plus className="h-4 w-4" aria-hidden />{t("qz.addQuestion")}
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </form>
  );
}

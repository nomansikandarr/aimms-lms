"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { addLesson, getQuizzes, updateLesson, type LessonInput } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { Lesson, LessonType } from "@/lib/types";
import { parseYouTubeId } from "@/lib/utils";
import { Button, Field, Input, Select, Textarea } from "../ui";

export function LessonForm({
  courseId,
  moduleId,
  lesson,
  onDone,
}: {
  courseId: string;
  moduleId: string;
  lesson?: Lesson;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const quizzes = useQuery(getQuizzes, []);
  const [v, setV] = useState({
    title: lesson?.title ?? "",
    type: (lesson?.type ?? "video") as LessonType,
    youtube: lesson?.youtubeId ?? "",
    pdfUrl: lesson?.pdfUrl ?? "",
    quizId: lesson?.quizId ?? "",
    description: lesson?.description ?? "",
    duration: String(lesson?.durationMinutes ?? 15),
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof v, string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v, val: string) => {
    setV((p) => ({ ...p, [k]: val }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const ytId = parseYouTubeId(v.youtube);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!v.title.trim()) e.title = t("common.required");
    const mins = Number(v.duration);
    if (!Number.isInteger(mins) || mins < 1 || mins > 600) e.duration = t("b.lDurationInvalid");
    if (v.type === "video") {
      if (!v.youtube.trim()) e.youtube = t("common.required");
      else if (!ytId) e.youtube = t("b.lVideoInvalid");
    }
    if (v.type === "pdf" && !v.pdfUrl.trim()) e.pdfUrl = t("common.required");
    if (v.pdfUrl.trim() && !/^(https?:\/\/|\/)\S+$/.test(v.pdfUrl.trim())) e.pdfUrl = t("ac.urlInvalid");
    if (v.type === "quiz" && !v.quizId) e.quizId = t("b.selectQuiz");
    setErrors(e);
    if (Object.keys(e).length) return;

    const input: LessonInput = {
      title: v.title.trim(),
      type: v.type,
      description: v.description.trim(),
      durationMinutes: mins,
      youtubeId: v.type === "video" ? ytId! : undefined,
      pdfUrl: v.type !== "quiz" && v.pdfUrl.trim() ? v.pdfUrl.trim() : undefined,
      quizId: v.type === "quiz" ? v.quizId : undefined,
    };
    setBusy(true);
    try {
      if (lesson) await updateLesson(courseId, lesson.id, input);
      else await addLesson(courseId, moduleId, input);
      toast.success(lesson ? t("b.lessonUpdated") : t("b.lessonAdded"));
      onDone();
    } catch {
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("b.lTitle")} error={errors.title} required>
        {({ id, describedBy, invalid }) => (
          <Input id={id} value={v.title} onChange={(e) => set("title", e.target.value)} aria-describedby={describedBy} invalid={invalid} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("b.lType")} required>
          {({ id }) => (
            <Select id={id} value={v.type} onChange={(e) => set("type", e.target.value)}>
              <option value="video">{t("lesson.video")}</option>
              <option value="pdf">{t("lesson.pdf")} (PDF)</option>
              <option value="quiz">{t("lesson.quiz")}</option>
            </Select>
          )}
        </Field>
        <Field label={t("b.lDuration")} error={errors.duration} required>
          {({ id, describedBy, invalid }) => (
            <Input id={id} type="number" min={1} max={600} inputMode="numeric" value={v.duration} onChange={(e) => set("duration", e.target.value)} aria-describedby={describedBy} invalid={invalid} />
          )}
        </Field>
      </div>

      {v.type === "video" && (
        <Field label={t("b.lVideo")} error={errors.youtube} hint={t("b.lVideoHint")} required>
          {({ id, describedBy, invalid }) => (
            <div className="space-y-2">
              <Input id={id} value={v.youtube} onChange={(e) => set("youtube", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="https://youtu.be/…" />
              {ytId && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`} alt="" className="h-20 rounded-md border border-line" />
              )}
            </div>
          )}
        </Field>
      )}
      {v.type === "quiz" && (
        <Field label={t("b.lQuiz")} error={errors.quizId} required
          hint={quizzes.data && !quizzes.data.some((q) => q.courseId === courseId) ? t("b.noQuizzes") : undefined}>
          {({ id, describedBy, invalid }) => (
            <Select id={id} value={v.quizId} onChange={(e) => set("quizId", e.target.value)} aria-describedby={describedBy} invalid={invalid}>
              <option value="">{t("b.selectQuiz")}</option>
              {quizzes.data?.filter((q) => q.courseId === courseId).map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
            </Select>
          )}
        </Field>
      )}
      {v.type !== "quiz" && (
        <Field label={t("b.lPdf")} error={errors.pdfUrl} hint={t("b.lPdfHint")} required={v.type === "pdf"}>
          {({ id, describedBy, invalid }) => (
            <Input id={id} value={v.pdfUrl} onChange={(e) => set("pdfUrl", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="https://…/handout.pdf" />
          )}
        </Field>
      )}
      <Field label={t("b.lDesc")}>
        {({ id }) => <Textarea id={id} value={v.description} onChange={(e) => set("description", e.target.value)} rows={3} />}
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : lesson ? t("common.save") : t("b.addLesson")}
        </Button>
      </div>
    </form>
  );
}

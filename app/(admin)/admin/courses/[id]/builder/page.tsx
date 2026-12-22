"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowLeft, ArrowUp, Check, HelpCircle, Layers, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  addModule, ApiError, deleteLesson, deleteModule, deleteQuiz, getCourseById, getCourseQuizzes, getCourses, moveLesson, moveModule, renameModule,
} from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import type { Lesson, Module, QuizSummary } from "@/lib/types";
import { minutesLabel } from "@/lib/utils";
import { Badge, Button, Card, Dialog, Input, LinkButton, PageHeader, Skeleton } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";
import { lessonIcon } from "@/components/LessonRow";
import { LessonForm } from "@/components/admin/LessonForm";
import { CourseForm } from "@/components/admin/CourseForm";
import { QuizForm } from "@/components/admin/QuizForm";

/** The course's quizzes: create, edit and delete them; lessons then pick one. */
function QuizzesCard({ courseId, data, loading }: { courseId: string; data?: QuizSummary[]; loading: boolean }) {
  const { t } = useI18n();
  const [dlg, setDlg] = useState<{ quizId?: string } | null>(null);

  async function remove(id: string) {
    if (!window.confirm(t("qz.confirmDelete"))) return;
    try {
      await deleteQuiz(id);
      toast.success(t("qz.deleted"));
    } catch (e) {
      toast.error(e instanceof ApiError && e.message === "quiz_in_use" ? t("qz.inUseError") : t("common.error"));
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-paper/60 px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-brand-900">{t("qz.title")}</h2>
          <p className="text-xs text-muted">{t("qz.subtitle")}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setDlg({})}><Plus className="h-4 w-4" aria-hidden />{t("qz.add")}</Button>
      </div>
      <ul className="divide-y divide-line">
        {loading && <li className="p-4"><Skeleton className="h-8 w-full" /></li>}
        {data?.length === 0 && <li className="px-4 py-5 text-center text-sm text-muted">{t("qz.none")}</li>}
        {data?.map((z) => (
          <li key={z.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gold-50 text-gold-700"><HelpCircle className="h-4 w-4" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{z.title}</p>
              <p className="text-xs text-muted">
                {z.questionCount} {t("qz.questions")} · {z.passPercent}% {t("qz.passMark")} · {t(z.lessonCount ? "qz.inUse" : "qz.unused")}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setDlg({ quizId: z.id })} aria-label={`${t("qz.edit")}: ${z.title}`}><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="text-red-700 hover:bg-red-50" onClick={() => remove(z.id)} aria-label={`${t("qz.delete")}: ${z.title}`}><Trash2 className="h-4 w-4" /></Button>
          </li>
        ))}
      </ul>
      <Dialog open={!!dlg} onClose={() => setDlg(null)} title={dlg?.quizId ? t("qz.edit") : t("qz.add")} size="lg">
        {dlg && <QuizForm courseId={courseId} quizId={dlg.quizId} onDone={() => setDlg(null)} />}
      </Dialog>
    </Card>
  );
}

function ModuleTitle({ courseId, m }: { courseId: string; m: Module }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(m.title);
  const [err, setErr] = useState("");
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!val.trim()) return setErr(t("common.required"));
    await renameModule(courseId, m.id, val.trim());
    setEditing(false);
  }
  if (!editing)
    return (
      <div className="flex min-w-0 items-center gap-2">
        <h3 className="truncate font-semibold text-brand-900">{m.title}</h3>
        <button onClick={() => (setVal(m.title), setEditing(true))} className="rounded p-1 text-muted hover:bg-brand-50 hover:text-brand-800" aria-label={`${t("common.rename")} ${m.title}`}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  return (
    <form onSubmit={save} className="flex min-w-0 flex-1 items-start gap-1.5">
      <div className="flex-1">
        <Input value={val} onChange={(e) => (setVal(e.target.value), setErr(""))} aria-label={t("b.moduleName")} invalid={!!err} className="h-9" autoFocus
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)} />
        {err && <p className="mt-1 text-xs text-red-700" role="alert">{err}</p>}
      </div>
      <Button type="submit" size="icon" aria-label={t("common.save")}><Check className="h-4 w-4" /></Button>
      <Button size="icon" variant="ghost" onClick={() => setEditing(false)} aria-label={t("common.cancel")}><X className="h-4 w-4" /></Button>
    </form>
  );
}

export default function CourseBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { data: course, loading } = useQuery(() => getCourseById(id), [id]);
  const summaries = useQuery(getCourses, []);
  const quizzes = useQuery(() => getCourseQuizzes(id), [id]);
  const [newModule, setNewModule] = useState("");
  const [modErr, setModErr] = useState("");
  const [lessonDlg, setLessonDlg] = useState<{ moduleId: string; lesson?: Lesson } | null>(null);
  const [editCourse, setEditCourse] = useState(false);

  if (loading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-xl" />)}
      </div>
    );
  if (!course) return <EmptyState title={t("common.notFound")} action={<LinkButton href="/admin/courses" variant="outline">{t("common.back")}</LinkButton>} />;

  async function onAddModule(e: React.FormEvent) {
    e.preventDefault();
    if (!newModule.trim()) return setModErr(t("common.required"));
    await addModule(course!.id, newModule.trim());
    setNewModule("");
    toast.success(t("b.moduleAdded"));
  }

  const lessonCount = course.modules.reduce((s, m) => s + m.lessons.length, 0);
  const summary = summaries.data?.find((s) => s.id === course.id);

  return (
    <>
      <PageHeader
        back={
          <Link href="/admin/courses" className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden /> {t("ac.title")}
          </Link>
        }
        title={course.title}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone={course.status === "published" ? "green" : "gray"}>{t(course.status === "published" ? "common.published" : "common.draft")}</Badge>
            {t("b.title")} · <span>{course.modules.length}</span> {t("common.modules")} · <span>{lessonCount}</span> {t("common.lessons")}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setEditCourse(true)} disabled={!summary}><Pencil className="h-4 w-4" aria-hidden />{t("common.edit")}</Button>
          </>
        }
      />

      <div className="space-y-4">
        {course.modules.length === 0 && <EmptyState icon={Layers} title={t("b.noModules")} description={t("b.noModulesDesc")} />}

        {course.modules.map((m, mi) => (
          <Card key={m.id} className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line bg-paper/60 px-4 py-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-800 text-sm font-semibold text-white">{mi + 1}</span>
              <div className="min-w-0 flex-1"><ModuleTitle courseId={course.id} m={m} /></div>
              <div className="flex shrink-0 items-center">
                <Button variant="ghost" size="icon" disabled={mi === 0} onClick={() => moveModule(course.id, m.id, -1)} aria-label={`${t("common.moveUp")}: ${m.title}`}><ArrowUp className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" disabled={mi === course.modules.length - 1} onClick={() => moveModule(course.id, m.id, 1)} aria-label={`${t("common.moveDown")}: ${m.title}`}><ArrowDown className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="text-red-700 hover:bg-red-50" aria-label={`${t("common.delete")}: ${m.title}`}
                  onClick={async () => { if (window.confirm(t("b.confirmDeleteModule"))) { await deleteModule(course.id, m.id); toast.success(t("b.deleted")); } }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <ul className="divide-y divide-line">
              {m.lessons.length === 0 && <li className="px-4 py-5 text-center text-sm text-muted">{t("b.noLessons")}</li>}
              {m.lessons.map((l, li) => {
                const Icon = lessonIcon[l.type];
                return (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="w-5 shrink-0 text-center text-xs text-muted">{li + 1}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700"><Icon className="h-4 w-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{l.title}</p>
                      <p className="text-xs text-muted">
                        {t(`lesson.${l.type}`)} · <span>{minutesLabel(l.durationMinutes)}</span>
                        {l.youtubeId && <span className="ms-1.5 font-mono">▶ {l.youtubeId}</span>}
                        {l.quizId && <span className="ms-1.5">· {quizzes.data?.find((z) => z.id === l.quizId)?.title ?? "…"}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center">
                      <Button variant="ghost" size="icon" disabled={li === 0} onClick={() => moveLesson(course.id, m.id, l.id, -1)} aria-label={`${t("common.moveUp")}: ${l.title}`}><ArrowUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" disabled={li === m.lessons.length - 1} onClick={() => moveLesson(course.id, m.id, l.id, 1)} aria-label={`${t("common.moveDown")}: ${l.title}`}><ArrowDown className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => setLessonDlg({ moduleId: m.id, lesson: l })} aria-label={`${t("common.edit")}: ${l.title}`}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="text-red-700 hover:bg-red-50" aria-label={`${t("common.delete")}: ${l.title}`}
                        onClick={async () => { if (window.confirm(t("b.confirmDeleteLesson"))) { await deleteLesson(course.id, m.id, l.id); toast.success(t("b.deleted")); } }}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-line p-3">
              <Button variant="secondary" size="sm" onClick={() => setLessonDlg({ moduleId: m.id })}><Plus className="h-4 w-4" aria-hidden />{t("b.addLesson")}</Button>
            </div>
          </Card>
        ))}

        <Card className="border-dashed p-4">
          <form onSubmit={onAddModule} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex-1">
              <label htmlFor="new-module" className="sr-only">{t("b.moduleName")}</label>
              <Input id="new-module" value={newModule} onChange={(e) => (setNewModule(e.target.value), setModErr(""))} placeholder={t("b.moduleName")} invalid={!!modErr} aria-describedby={modErr ? "new-module-err" : undefined} />
              {modErr && <p id="new-module-err" className="mt-1 text-sm text-red-700" role="alert">{modErr}</p>}
            </div>
            <Button type="submit"><Plus className="h-4 w-4" aria-hidden />{t("b.addModule")}</Button>
          </form>
        </Card>

        <QuizzesCard courseId={course.id} data={quizzes.data} loading={quizzes.loading} />
      </div>

      <Dialog open={!!lessonDlg} onClose={() => setLessonDlg(null)} title={lessonDlg?.lesson ? t("b.editLesson") : t("b.addLesson")}
        description={course.modules.find((m) => m.id === lessonDlg?.moduleId)?.title} size="lg">
        {lessonDlg && <LessonForm courseId={course.id} moduleId={lessonDlg.moduleId} lesson={lessonDlg.lesson} onDone={() => setLessonDlg(null)} />}
      </Dialog>
      <Dialog open={editCourse} onClose={() => setEditCourse(false)} title={t("ac.editTitle")} size="lg">
        {editCourse && summary && <CourseForm course={summary} onDone={() => setEditCourse(false)} />}
      </Dialog>
    </>
  );
}

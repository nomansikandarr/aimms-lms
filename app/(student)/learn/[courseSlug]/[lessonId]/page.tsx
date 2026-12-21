"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  ExternalLink,
  FileText,
  HelpCircle,
  Loader2,
  Lock,
} from "lucide-react";
import { setLastLesson, setLessonComplete } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCourseProgress } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { cn, flattenLessons } from "@/lib/utils";
import type { Course } from "@/lib/types";
import { Badge, Button, Card, LinkButton, Skeleton, buttonClass } from "@/components/ui";
import { ProgressBar } from "@/components/ProgressBar";
import { LessonRow, lessonIcon } from "@/components/LessonRow";
import { EmptyState } from "@/components/EmptyState";

function Outline({ course, completed, currentId }: { course: Course; completed: Set<string>; currentId: string }) {
  const lessons = flattenLessons(course);
  const indexOf = new Map(lessons.map((l, i) => [l.id, i + 1]));
  return (
    <div className="space-y-4">
      {course.modules.map((m, mi) => (
        <div key={m.id}>
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">
            <span>{mi + 1}.</span> {m.title}
          </p>
          <div className="space-y-0.5">
            {m.lessons.map((l) => (
              <LessonRow key={l.id} lesson={l} compact index={indexOf.get(l.id)} href={`/learn/${course.slug}/${l.id}`} completed={completed.has(l.id)} active={l.id === currentId} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function LessonPlayerPage() {
  const { courseSlug, lessonId } = useParams<{ courseSlug: string; lessonId: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const { loading, course, enrollment, completed } = useCourseProgress(courseSlug, user!.id);
  const [saving, setSaving] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (course && enrollment) setLastLesson(user!.id, course.id, lessonId);
  }, [course, enrollment, lessonId, user]);

  if (loading)
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Skeleton className="aspect-video w-full rounded-xl" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
        <Skeleton className="hidden h-96 rounded-xl lg:block" />
      </div>
    );

  const lessons = course ? flattenLessons(course) : [];
  const idx = lessons.findIndex((l) => l.id === lessonId);
  const lesson = lessons[idx];

  if (!course || !enrollment || !lesson)
    return (
      <EmptyState
        icon={Lock}
        title={course && !enrollment ? t("course.notEnrolled") : t("common.notFound")}
        action={<LinkButton href="/courses" variant="outline">{t("common.back")}</LinkButton>}
      />
    );

  const prev = lessons[idx - 1];
  const next = lessons[idx + 1];
  const isDone = completed.has(lesson.id);
  const moduleTitle = course.modules.find((m) => m.id === lesson.moduleId)?.title;
  const TypeIcon = lessonIcon[lesson.type];

  async function toggleComplete() {
    setSaving(true);
    try {
      const res = await setLessonComplete(user!.id, course!.id, lesson.id, !isDone);
      if (!isDone) toast.success(`${t("lesson.completed")}: ${lesson.title}`);
      if (res.certificate)
        toast.success(`${t("lesson.courseDone")} ${res.certificate.number}`, {
          duration: 8000,
          action: { label: t("certs.view"), onClick: () => router.push(`/certificates/${res.certificate!.id}`) },
        });
    } catch {
      toast.error(t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Link href={`/courses/${course.slug}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> <span className="truncate">{course.title}</span>
        </Link>

        {/* Media */}
        {lesson.type === "video" && lesson.youtubeId && (
          <div className="overflow-hidden rounded-xl bg-black shadow-sm">
            <iframe
              key={lesson.id}
              className="aspect-video w-full"
              src={`https://www.youtube-nocookie.com/embed/${lesson.youtubeId}?rel=0&modestbranding=1`}
              title={lesson.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        )}
        {lesson.type === "pdf" && (
          <Card className="overflow-hidden">
            {lesson.pdfUrl ? (
              <iframe key={lesson.id} src={lesson.pdfUrl} title={lesson.title} className="hidden h-[65vh] w-full sm:block" />
            ) : null}
            <div className="flex flex-col items-center gap-3 p-8 text-center sm:hidden">
              <FileText className="h-10 w-10 text-brand-600" aria-hidden />
              <p className="text-sm text-muted">{t("lesson.readingDesc")}</p>
            </div>
          </Card>
        )}
        {lesson.type === "quiz" && (
          <Card className="aimms-pattern flex flex-col items-center gap-4 p-10 text-center text-white">
            <HelpCircle className="h-12 w-12 text-gold-400" aria-hidden />
            <div>
              <p className="font-serif text-xl font-semibold">{lesson.title}</p>
              <p className="mt-1 text-sm text-brand-100/85">{t("lesson.quizDesc")}</p>
            </div>
            {lesson.quizId && (
              <LinkButton href={`/quiz/${lesson.quizId}`} variant="gold" size="lg">
                {t("lesson.takeQuiz")} <ArrowRight className="h-4 w-4" aria-hidden />
              </LinkButton>
            )}
          </Card>
        )}

        {/* Title + actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-medium text-muted">
              <Badge tone="green"><TypeIcon className="h-3 w-3" aria-hidden />{t(`lesson.${lesson.type}`)}</Badge>
              <span className="truncate">{moduleTitle}</span>
            </p>
            <h1 className="mt-2 font-serif text-xl font-semibold text-brand-900 sm:text-2xl">{lesson.title}</h1>
            <p className="mt-0.5 text-xs text-muted">
              {t("lesson.lesson")} <span>{idx + 1}</span> {t("lesson.of")} <span>{lessons.length}</span> ·{" "}
              <span>{lesson.durationMinutes}</span> {t("common.minutes")}
            </p>
          </div>
          {lesson.type !== "quiz" && (
            <Button
              onClick={toggleComplete}
              disabled={saving}
              variant={isDone ? "secondary" : "primary"}
              className="shrink-0"
              aria-pressed={isDone}
              title={isDone ? t("lesson.markIncomplete") : undefined}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : isDone ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
              {isDone ? t("lesson.completed") : t("lesson.markComplete")}
            </Button>
          )}
          {lesson.type === "quiz" && isDone && (
            <Badge tone="green" className="shrink-0 px-3 py-1.5 text-sm"><CheckCircle2 className="h-4 w-4" aria-hidden />{t("lesson.completed")}</Badge>
          )}
        </div>

        <p className="text-sm leading-relaxed text-ink/85">{lesson.description}</p>

        {lesson.pdfUrl && (
          <a href={lesson.pdfUrl} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-line bg-white p-3.5 transition-colors hover:border-brand-300 hover:bg-brand-50/40">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700"><FileText className="h-5 w-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-ink">{t("lesson.attachment")}</span>
              <span className="block truncate text-xs text-muted">{lesson.pdfUrl.split("/").pop()}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-700">
              {t("lesson.download")} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </span>
          </a>
        )}

        {/* Prev / Next */}
        <nav aria-label="Lesson navigation" className="flex items-center justify-between gap-3 border-t border-line pt-5">
          {prev ? (
            <Link href={`/learn/${course.slug}/${prev.id}`} className={buttonClass("outline", "md", "max-w-[48%]")}>
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{t("lesson.prev")}</span>
            </Link>
          ) : <span />}
          {next ? (
            <Link href={`/learn/${course.slug}/${next.id}`} className={buttonClass("primary", "md", "max-w-[48%]")}>
              <span className="truncate">{t("lesson.next")}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
            </Link>
          ) : (
            <Link href={`/courses/${course.slug}`} className={buttonClass("secondary")}>{t("quiz.backToCourse")}</Link>
          )}
        </nav>

        {/* Mobile outline */}
        <Card className="lg:hidden">
          <button onClick={() => setOutlineOpen((o) => !o)} aria-expanded={outlineOpen} className="flex w-full items-center justify-between gap-3 p-4">
            <span className="text-start">
              <span className="block font-semibold text-brand-900">{t("lesson.content")}</span>
              <span className="text-xs text-muted">{enrollment.completedLessons}/{enrollment.totalLessons} · {enrollment.progress}%</span>
            </span>
            <ChevronDown className={cn("h-5 w-5 text-muted transition-transform", outlineOpen && "rotate-180")} aria-hidden />
          </button>
          {outlineOpen && (
            <div className="border-t border-line p-2">
              <Outline course={course} completed={completed} currentId={lesson.id} />
            </div>
          )}
        </Card>
      </div>

      {/* Desktop outline */}
      <aside className="hidden lg:block" aria-label={t("lesson.content")}>
        <Card className="sticky top-20 flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden">
          <div className="border-b border-line p-4">
            <p className="font-semibold text-brand-900">{t("lesson.content")}</p>
            <ProgressBar value={enrollment.progress} showLabel size="sm" className="mt-2" label={t("common.progress")} />
          </div>
          <div className="overflow-y-auto p-2">
            <Outline course={course} completed={completed} currentId={lesson.id} />
          </div>
        </Card>
      </aside>
    </div>
  );
}

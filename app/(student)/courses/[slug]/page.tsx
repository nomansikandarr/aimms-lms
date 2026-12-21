"use client";
import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Award, ChevronDown, Clock, Layers, Lock } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useCourseProgress, useQuery } from "@/lib/hooks";
import { getMyCertificates } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { cn, flattenLessons, minutesLabel } from "@/lib/utils";
import { Badge, Card, LinkButton, Skeleton } from "@/components/ui";
import { CourseThumb } from "@/components/CourseThumb";
import { ProgressBar } from "@/components/ProgressBar";
import { LessonRow } from "@/components/LessonRow";
import { EmptyState } from "@/components/EmptyState";

export default function CourseDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const { loading, course, enrollment, completed } = useCourseProgress(slug, user!.id);
  const certs = useQuery(() => getMyCertificates(user!.id), [user!.id]);
  const [closed, setClosed] = useState<Set<string>>(new Set());

  if (loading)
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full rounded-xl" />
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
      </div>
    );

  if (!course || !enrollment)
    return (
      <EmptyState
        icon={Lock}
        title={course ? t("course.notEnrolled") : t("common.notFound")}
        action={<LinkButton href="/courses" variant="outline">{t("common.back")}</LinkButton>}
      />
    );

  const lessons = flattenLessons(course);
  const nextLesson = lessons.find((l) => !completed.has(l.id)) ?? lessons[0];
  const totalMin = lessons.reduce((s, l) => s + l.durationMinutes, 0);
  const cert = certs.data?.find((c) => c.courseId === course.id);
  const indexOf = new Map(lessons.map((l, i) => [l.id, i + 1]));

  return (
    <div className="space-y-6">
      <Link href="/courses" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("nav.myCourses")}
      </Link>

      <Card className="grid overflow-hidden lg:grid-cols-[1fr_320px]">
        <div className="p-5 sm:p-7">
          <Badge tone="green">{course.category}</Badge>
          <h1 className="mt-3 font-serif text-2xl font-semibold leading-tight text-brand-900 sm:text-3xl">{course.title}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{course.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5"><Layers className="h-4 w-4" aria-hidden /> <span>{course.modules.length}</span> {t("common.modules")} · <span>{lessons.length}</span> {t("common.lessons")}</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> <span>{minutesLabel(totalMin)}</span> · <span>{course.durationLabel}</span></span>
          </div>
          <div className="mt-6 max-w-md">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span><span>{enrollment.completedLessons}/{enrollment.totalLessons}</span> {t("course.lessonsDone")}</span>
            </div>
            <ProgressBar value={enrollment.progress} showLabel label={t("common.progress")} />
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <LinkButton href={`/learn/${course.slug}/${nextLesson.id}`} size="lg">
              {enrollment.progress === 0 ? t("course.start") : t("course.continue")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </LinkButton>
          </div>
        </div>
        <div className="hidden lg:block">
          <CourseThumb course={course} />
        </div>
      </Card>

      {cert && (
        <Card className="flex flex-col gap-3 border-gold-100 bg-gold-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm font-medium text-gold-700">
            <Award className="h-5 w-5" aria-hidden /> {t("course.certificateReady")}
          </p>
          <LinkButton href={`/certificates/${cert.id}`} variant="gold" size="sm">{t("course.viewCertificate")}</LinkButton>
        </Card>
      )}

      <section aria-labelledby="content-h">
        <h2 id="content-h" className="mb-3 font-serif text-xl font-semibold text-brand-900">{t("course.modules")}</h2>
        <div className="space-y-3">
          {course.modules.map((m, mi) => {
            const open = !closed.has(m.id);
            const doneCount = m.lessons.filter((l) => completed.has(l.id)).length;
            const panelId = `mod-${m.id}`;
            return (
              <Card key={m.id} className="overflow-hidden">
                <h3>
                  <button
                    onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n; })}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-start hover:bg-paper"
                  >
                    <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold",
                      doneCount === m.lessons.length && m.lessons.length ? "bg-gold-500 text-brand-950" : "bg-brand-50 text-brand-700")}>
                      {mi + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-brand-900">{m.title}</span>
                      <span className="text-xs text-muted"><span>{doneCount}/{m.lessons.length}</span> {t("course.complete")}</span>
                    </span>
                    <ChevronDown className={cn("h-5 w-5 text-muted transition-transform", open && "rotate-180")} aria-hidden />
                  </button>
                </h3>
                {open && (
                  <div id={panelId} className="border-t border-line px-2 py-2">
                    {m.lessons.map((l) => (
                      <LessonRow key={l.id} lesson={l} index={indexOf.get(l.id)} href={`/learn/${course.slug}/${l.id}`} completed={completed.has(l.id)} />
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}

"use client";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, CheckCircle2, PartyPopper, PlayCircle } from "lucide-react";
import { getContinueLearning, getMyEnrollments, getMyStats } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { flattenLessons } from "@/lib/utils";
import { Card, LinkButton, Skeleton } from "@/components/ui";
import { CourseCard, CourseCardSkeleton } from "@/components/CourseCard";
import { CourseThumb } from "@/components/CourseThumb";
import { ProgressBar } from "@/components/ProgressBar";
import { StatCard } from "@/components/StatCard";
import { EmptyState } from "@/components/EmptyState";
import { lessonIcon } from "@/components/LessonRow";

function greetingKey() {
  const h = new Date().getHours();
  return h < 12 ? "dash.greeting.morning" : h < 17 ? "dash.greeting.afternoon" : "dash.greeting.evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const uid = user!.id;
  const stats = useQuery(() => getMyStats(uid), [uid]);
  const list = useQuery(() => getMyEnrollments(uid), [uid]);
  const cont = useQuery(() => getContinueLearning(uid), [uid]);

  const c = cont.data;
  const lessons = c ? flattenLessons(c.course) : [];
  const next = c ? lessons.find((l) => l.id === c.lastLessonId) ?? lessons[0] : undefined;
  const NextIcon = next ? lessonIcon[next.type] : PlayCircle;
  const allDone = list.data && list.data.length > 0 && list.data.every((e) => e.status === "completed");

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-gold-600">{t(greetingKey())},</p>
        <h1 className="font-serif text-2xl font-semibold text-brand-900 sm:text-3xl">{user!.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted">{t("dash.subtitle")}</p>
      </header>

      <section aria-labelledby="continue-h">
        <h2 id="continue-h" className="sr-only">{t("dash.continue")}</h2>
        {cont.loading ? (
          <Card className="grid gap-0 overflow-hidden sm:grid-cols-[240px_1fr]">
            <Skeleton className="h-40 rounded-none sm:h-full" />
            <div className="space-y-3 p-6">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-2.5 w-full" />
              <Skeleton className="h-10 w-32" />
            </div>
          </Card>
        ) : c ? (
          <Card className="grid overflow-hidden sm:grid-cols-[260px_1fr]">
            <div className="h-36 sm:h-auto">
              <CourseThumb course={c.course} />
            </div>
            <div className="flex flex-col gap-4 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gold-600">
                  {allDone ? t("common.completed") : t("dash.continue")}
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-brand-900">{c.course.title}</h3>
              </div>
              <ProgressBar value={c.progress} showLabel label={t("common.progress")} />
              {next && !allDone && (
                <div className="flex items-center gap-3 rounded-lg bg-paper px-3 py-2.5">
                  <NextIcon className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-xs text-muted">{t("dash.nextLesson")}</p>
                    <p className="truncate text-sm font-medium text-ink">{next.title}</p>
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <LinkButton href={allDone ? `/courses/${c.course.slug}` : `/learn/${c.course.slug}/${next?.id}`} size="lg">
                  {allDone ? t("dash.reviewBtn") : c.progress === 0 ? t("dash.startBtn") : t("dash.continueBtn")}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </LinkButton>
              </div>
              {allDone && (
                <p className="flex items-center gap-2 text-sm text-brand-700">
                  <PartyPopper className="h-4 w-4" aria-hidden /> {t("dash.allDone")}
                </p>
              )}
            </div>
          </Card>
        ) : null}
      </section>

      <section aria-label="Stats" className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard label={t("dash.enrolled")} value={stats.data?.enrolled} icon={BookOpen} loading={stats.loading} />
        <StatCard label={t("dash.lessonsDone")} value={stats.data?.lessonsCompleted} icon={CheckCircle2} loading={stats.loading} />
        <StatCard label={t("dash.certs")} value={stats.data?.certificates} icon={Award} accent loading={stats.loading} />
      </section>

      <section aria-labelledby="mycourses-h">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="mycourses-h" className="font-serif text-xl font-semibold text-brand-900">{t("dash.myCourses")}</h2>
          {!!list.data?.length && (
            <Link href="/courses" className="text-sm font-medium text-brand-700 hover:underline">
              {t("dash.viewAll")}
            </Link>
          )}
        </div>
        {list.loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <CourseCardSkeleton key={i} />)}
          </div>
        ) : list.data!.length === 0 ? (
          <EmptyState icon={BookOpen} title={t("dash.noCourses")} description={t("dash.noCoursesDesc")} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.data!.slice(0, 6).map((e) => <CourseCard key={e.id} enrollment={e} />)}
          </div>
        )}
      </section>
    </div>
  );
}

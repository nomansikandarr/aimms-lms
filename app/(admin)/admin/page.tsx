"use client";
import Link from "next/link";
import { Award, BookOpen, ClipboardList, GraduationCap, Users } from "lucide-react";
import { getAdminStats } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { Badge, Card, PageHeader, Skeleton } from "@/components/ui";
import { StatCard } from "@/components/StatCard";
import { DataTable } from "@/components/DataTable";
import { ProgressBar } from "@/components/ProgressBar";
import { EmptyState } from "@/components/EmptyState";
import type { EnrollmentRow } from "@/lib/types";

export default function AdminDashboard() {
  const { t } = useI18n();
  const { data, loading } = useQuery(getAdminStats, []);
  const maxEnroll = Math.max(1, ...(data?.popularCourses.map((p) => p.enrollments) ?? [1]));

  return (
    <>
      <PageHeader title={t("admin.title")} subtitle={t("admin.subtitle")} />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Stats">
        <StatCard label={t("admin.totalStudents")} value={data?.totalStudents} icon={Users} loading={loading} />
        <StatCard label={t("admin.totalCourses")} value={data?.totalCourses} icon={BookOpen} loading={loading}
          hint={data ? `${data.publishedCourses} ${t("admin.publishedOf")}` : undefined} />
        <StatCard label={t("admin.totalEnrollments")} value={data?.totalEnrollments} icon={ClipboardList} loading={loading} />
        <StatCard label={t("admin.completions")} value={data?.completions} icon={GraduationCap} accent loading={loading}
          hint={data ? `${data.certificatesIssued} ${t("nav.certificates").toLowerCase()}` : undefined} />
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-labelledby="recent-h">
          <div className="mb-3 flex items-end justify-between">
            <h2 id="recent-h" className="font-serif text-xl font-semibold text-brand-900">{t("admin.recent")}</h2>
            <Link href="/admin/enrollments" className="text-sm font-medium text-brand-700 hover:underline">{t("dash.viewAll")}</Link>
          </div>
          <DataTable<EnrollmentRow>
            caption={t("admin.recent")}
            loading={loading}
            rows={data?.recentEnrollments}
            rowKey={(r) => r.id}
            empty={<EmptyState title={t("en.none")} />}
            columns={[
              { key: "s", header: t("admin.student"), cell: (r) => (
                <div><p className="font-medium text-ink">{r.studentName}</p><p className="text-xs text-muted">{r.studentEmail}</p></div>
              ) },
              { key: "c", header: t("admin.course"), cell: (r) => <span className="text-sm">{r.courseTitle}</span> },
              { key: "p", header: t("common.progress"), cell: (r) => <ProgressBar value={r.progress} showLabel size="sm" className="w-32" label={t("common.progress")} /> },
              { key: "d", header: t("admin.enrolledOn"), cell: (r) => <span className="whitespace-nowrap text-muted">{formatDate(r.enrolledAt)}</span>, hideOnMobile: true },
            ]}
          />
        </section>

        <section aria-labelledby="popular-h">
          <h2 id="popular-h" className="mb-3 font-serif text-xl font-semibold text-brand-900">{t("admin.popular")}</h2>
          <Card className="divide-y divide-line">
            {loading
              ? [0, 1, 2, 3].map((i) => <div key={i} className="space-y-2 p-4"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-2 w-full" /></div>)
              : data!.popularCourses.map(({ course, enrollments }, i) => (
                  <div key={course.id} className="flex items-center gap-3 p-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 font-serif text-sm font-semibold text-brand-700">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/admin/courses/${course.id}/builder`} className="truncate text-sm font-medium text-ink hover:underline">{course.title}</Link>
                        {course.status === "draft" && <Badge tone="gray">{t("common.draft")}</Badge>}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-50">
                          <div className="h-full rounded-full bg-gold-500" style={{ width: `${(enrollments / maxEnroll) * 100}%` }} />
                        </div>
                        <span className="text-xs text-muted"><span>{enrollments}</span> {t("admin.enrollmentsCount")}</span>
                      </div>
                    </div>
                  </div>
                ))}
          </Card>
          <Link href="/admin/certificates" className="mt-4 flex items-center gap-3 rounded-xl border border-gold-100 bg-gold-50 p-4 text-sm font-medium text-gold-700 hover:bg-gold-100/60">
            <Award className="h-5 w-5" aria-hidden />
            <span className="flex-1">{t("ce.title")}</span>
            <span className="font-serif text-lg">{data?.certificatesIssued ?? "–"}</span>
          </Link>
        </section>
      </div>
    </>
  );
}

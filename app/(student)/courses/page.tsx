"use client";
import { useMemo, useState } from "react";
import { BookOpen, SearchX } from "lucide-react";
import { getMyEnrollments } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@/lib/hooks";
import { useI18n, type TKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button, PageHeader } from "@/components/ui";
import { CourseCard, CourseCardSkeleton } from "@/components/CourseCard";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";

type Filter = "all" | "active" | "completed";
const FILTERS: [Filter, TKey][] = [
  ["all", "courses.filterAll"],
  ["active", "courses.filterActive"],
  ["completed", "courses.filterDone"],
];

export default function MyCoursesPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { data, loading } = useQuery(() => getMyEnrollments(user!.id), [user!.id]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (e) =>
          (filter === "all" || e.status === filter) &&
          (e.course.title + " " + e.course.category).toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [data, q, filter],
  );

  return (
    <>
      <PageHeader title={t("courses.title")} subtitle={t("courses.subtitle")} />
      {!loading && data!.length === 0 ? (
        <EmptyState icon={BookOpen} title={t("dash.noCourses")} description={t("dash.noCoursesDesc")} />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput value={q} onChange={setQ} placeholder={t("courses.searchPh")} className="sm:w-72" />
            <div role="group" aria-label="Filter" className="inline-flex rounded-lg border border-line bg-white p-1">
              {FILTERS.map(([f, label]) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    filter === f ? "bg-brand-800 text-white" : "text-muted hover:text-ink",
                  )}
                >
                  {t(label)}
                  {data && (
                    <span className="ms-1.5 text-xs opacity-70">
                      {f === "all" ? data.length : data.filter((e) => e.status === f).length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => <CourseCardSkeleton key={i} />)}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={t("common.noResults")}
              description={t("common.tryDifferent")}
              action={<Button variant="outline" onClick={() => (setQ(""), setFilter("all"))}>{t("common.clearFilters")}</Button>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((e) => <CourseCard key={e.id} enrollment={e} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

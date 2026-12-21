"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Library, Pencil, Plus, SearchX, Trash2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { deleteCourse, getCourses } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { COURSE_CATEGORIES, type CourseSummary } from "@/lib/types";
import { Badge, Button, Dialog, LinkButton, PageHeader, Select } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { CourseThumb } from "@/components/CourseThumb";
import { CourseForm } from "@/components/admin/CourseForm";

export default function AdminCoursesPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { data, loading } = useQuery(getCourses, []);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<CourseSummary | "new" | null>(null);

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (c) =>
          c.title.toLowerCase().includes(q.trim().toLowerCase()) && (!cat || c.category === cat) && (!status || c.status === status),
      ),
    [data, q, cat, status],
  );

  async function remove(c: CourseSummary) {
    if (!window.confirm(`${c.title}\n\n${t("ac.confirmDelete")}`)) return;
    await deleteCourse(c.id);
    toast.success(t("ac.deleted"));
  }

  const filtered = q || cat || status;

  return (
    <>
      <PageHeader
        title={t("ac.title")}
        subtitle={t("ac.subtitle")}
        actions={<Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" aria-hidden />{t("ac.new")}</Button>}
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder={t("ac.searchPh")} className="sm:w-72" />
        <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t("ac.colCategory")} className="sm:w-56">
          <option value="">{t("ac.colCategory")}: {t("common.all")}</option>
          {COURSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("common.status")} className="sm:w-44">
          <option value="">{t("common.status")}: {t("common.all")}</option>
          <option value="published">{t("common.published")}</option>
          <option value="draft">{t("common.draft")}</option>
        </Select>
      </div>

      <DataTable<CourseSummary>
        caption={t("ac.title")}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title={t("common.noResults")} description={t("common.tryDifferent")}
              action={<Button variant="outline" onClick={() => (setQ(""), setCat(""), setStatus(""))}>{t("common.clearFilters")}</Button>} />
          ) : (
            <EmptyState icon={Library} title={t("ac.none")} description={t("ac.noneDesc")}
              action={<Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />{t("ac.new")}</Button>} />
          )
        }
        columns={[
          { key: "title", header: t("ac.colTitle"), cell: (c) => (
            <div className="flex items-center gap-3">
              <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md"><CourseThumb course={c} /></div>
              <div className="min-w-0">
                <Link href={`/admin/courses/${c.id}/builder`} className="font-medium text-ink hover:underline">{c.title}</Link>
                <p className="text-xs text-muted">/{c.slug}</p>
              </div>
            </div>
          ) },
          { key: "cat", header: t("ac.colCategory"), cell: (c) => <span className="text-sm text-muted">{c.category}</span> },
          { key: "mod", header: t("ac.colModules"), cell: (c) => <span className="tabular-nums">{c.moduleCount}</span>, className: "text-center" },
          { key: "les", header: t("ac.colLessons"), cell: (c) => <span className="tabular-nums">{c.lessonCount}</span>, className: "text-center" },
          { key: "stu", header: t("ac.colStudents"), cell: (c) => <span className="tabular-nums">{c.studentCount}</span>, className: "text-center" },
          { key: "st", header: t("common.status"), cell: (c) => (
            <Badge tone={c.status === "published" ? "green" : "gray"}>{t(c.status === "published" ? "common.published" : "common.draft")}</Badge>
          ) },
          { key: "act", header: t("common.actions"), cell: (c) => (
            <div className="flex justify-end gap-1">
              <LinkButton href={`/admin/courses/${c.id}/builder`} variant="secondary" size="sm"><Wrench className="h-3.5 w-3.5" aria-hidden />{t("ac.builder")}</LinkButton>
              <Button variant="ghost" size="icon" onClick={() => setEditing(c)} aria-label={`${t("common.edit")} ${c.title}`}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => remove(c)} aria-label={`${t("common.delete")} ${c.title}`} className="text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></Button>
            </div>
          ), className: "text-end" },
        ]}
      />

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? t("ac.newTitle") : t("ac.editTitle")}
        size="lg"
      >
        {editing !== null && (
          <CourseForm
            course={editing === "new" ? undefined : editing}
            onDone={(id) => {
              const wasNew = editing === "new";
              setEditing(null);
              if (wasNew) router.push(`/admin/courses/${id}/builder`);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

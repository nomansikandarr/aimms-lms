"use client";
import { useMemo, useState } from "react";
import { ClipboardList, Plus, SearchX, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { getEnrollments, unenroll } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import type { EnrollmentRow } from "@/lib/types";
import { Badge, Button, Dialog, PageHeader, Select } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { ProgressBar } from "@/components/ProgressBar";
import { EnrollForm } from "@/components/admin/StudentForms";

export default function EnrollmentsPage() {
  const { t } = useI18n();
  const { data, loading } = useQuery(getEnrollments, []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [course, setCourse] = useState("");
  const [open, setOpen] = useState(false);

  const courseOptions = useMemo(() => [...new Set((data ?? []).map((e) => e.courseTitle))].sort(), [data]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter(
      (e) =>
        (e.studentName + " " + e.studentEmail + " " + e.courseTitle).toLowerCase().includes(s) &&
        (!status || e.status === status) &&
        (!course || e.courseTitle === course),
    );
  }, [data, q, status, course]);
  const filtered = q || status || course;

  async function remove(r: EnrollmentRow) {
    if (!window.confirm(`${r.studentName} — ${r.courseTitle}\n\n${t("en.confirmRemove")}`)) return;
    try {
      await unenroll(r.id);
      toast.success(t("en.removed"));
    } catch {
      toast.error(t("common.error"));
    }
  }

  return (
    <>
      <PageHeader title={t("en.title")} subtitle={t("en.subtitle")}
        actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" aria-hidden />{t("en.new")}</Button>} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <SearchInput value={q} onChange={setQ} placeholder={t("en.searchPh")} className="sm:w-72" />
        <Select value={course} onChange={(e) => setCourse(e.target.value)} aria-label={t("admin.course")} className="sm:w-64">
          <option value="">{t("admin.course")}: {t("common.all")}</option>
          {courseOptions.map((c) => <option key={c}>{c}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("common.status")} className="sm:w-44">
          <option value="">{t("common.status")}: {t("common.all")}</option>
          <option value="active">{t("common.active")}</option>
          <option value="completed">{t("common.completed")}</option>
        </Select>
      </div>
      <DataTable<EnrollmentRow>
        caption={t("en.title")}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        empty={
          filtered ? (
            <EmptyState icon={SearchX} title={t("common.noResults")} description={t("common.tryDifferent")}
              action={<Button variant="outline" onClick={() => (setQ(""), setStatus(""), setCourse(""))}>{t("common.clearFilters")}</Button>} />
          ) : (
            <EmptyState icon={ClipboardList} title={t("en.none")} description={t("en.noneDesc")} />
          )
        }
        columns={[
          { key: "s", header: t("admin.student"), cell: (r) => (
            <div><p className="font-medium text-ink">{r.studentName}</p><p className="text-xs text-muted">{r.studentEmail}</p></div>
          ) },
          { key: "c", header: t("admin.course"), cell: (r) => <span className="text-sm">{r.courseTitle}</span> },
          { key: "l", header: t("ac.colLessons"), cell: (r) => <span className="tabular-nums text-sm text-muted">{r.completedLessons}/{r.totalLessons}</span>, hideOnMobile: true },
          { key: "p", header: t("common.progress"), cell: (r) => <ProgressBar value={r.progress} showLabel size="sm" className="w-32" label={t("common.progress")} /> },
          { key: "st", header: t("common.status"), cell: (r) => (
            <Badge tone={r.status === "completed" ? "gold" : "green"}>{t(r.status === "completed" ? "common.completed" : "common.active")}</Badge>
          ) },
          { key: "d", header: t("admin.enrolledOn"), cell: (r) => <span className="whitespace-nowrap text-sm text-muted">{formatDate(r.enrolledAt)}</span>, hideOnMobile: true },
          { key: "act", header: t("common.actions"), className: "text-end", cell: (r) => (
            <Button variant="ghost" size="icon" className="text-red-700 hover:bg-red-50" onClick={() => remove(r)}
              aria-label={`${t("en.remove")}: ${r.studentName}, ${r.courseTitle}`} title={t("en.remove")}>
              <UserMinus className="h-4 w-4" />
            </Button>
          ) },
        ]}
      />
      <Dialog open={open} onClose={() => setOpen(false)} title={t("st.enrollTitle")}>
        {open && <EnrollForm onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

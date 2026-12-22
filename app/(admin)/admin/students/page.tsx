"use client";
import { useMemo, useState } from "react";
import { BookPlus, KeyRound, Pencil, SearchX, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { deleteStudent, getStudents } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { initials } from "@/lib/utils";
import type { StudentRow } from "@/lib/types";
import { Badge, Button, Dialog, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";
import { ProgressBar } from "@/components/ProgressBar";
import { EnrollForm, ResetPasswordForm, StudentForm } from "@/components/admin/StudentForms";

export default function StudentsPage() {
  const { t } = useI18n();
  const { data, loading } = useQuery(getStudents, []);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [enrollFor, setEnrollFor] = useState<StudentRow | null>(null);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [resetFor, setResetFor] = useState<StudentRow | null>(null);

  async function remove(u: StudentRow) {
    if (!window.confirm(`${u.name}\n\n${t("st.confirmDelete")}`)) return;
    try {
      await deleteStudent(u.id);
      toast.success(t("st.deleted"));
    } catch {
      toast.error(t("common.error"));
    }
  }

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((u) => [u.name, u.email, u.phone, u.cnic ?? ""].join(" ").toLowerCase().includes(s));
  }, [data, q]);

  return (
    <>
      <PageHeader title={t("st.title")} subtitle={t("st.subtitle")}
        actions={<Button onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" aria-hidden />{t("st.add")}</Button>} />
      <SearchInput value={q} onChange={setQ} placeholder={t("st.searchPh")} className="mb-4 sm:w-80" />
      <DataTable<StudentRow>
        caption={t("st.title")}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        empty={
          q ? (
            <EmptyState icon={SearchX} title={t("common.noResults")} description={t("common.tryDifferent")}
              action={<Button variant="outline" onClick={() => setQ("")}>{t("common.clearFilters")}</Button>} />
          ) : (
            <EmptyState icon={Users} title={t("st.none")} description={t("st.noneDesc")}
              action={<Button onClick={() => setAdding(true)}><UserPlus className="h-4 w-4" />{t("st.add")}</Button>} />
          )
        }
        columns={[
          { key: "name", header: t("st.colName"), cell: (u) => (
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{initials(u.name)}</span>
              <div className="min-w-0">
                <p className="whitespace-nowrap font-medium text-ink">{u.name}</p>
                <p className="text-xs text-muted">{u.city ?? "—"}</p>
              </div>
            </div>
          ) },
          { key: "email", header: t("st.colEmail"), cell: (u) => <span className="text-sm">{u.email}</span> },
          { key: "phone", header: t("st.colPhone"), cell: (u) => <span className="whitespace-nowrap text-sm text-muted">{u.phone}</span>, hideOnMobile: true },
          { key: "courses", header: t("st.colCourses"), cell: (u) =>
            u.enrollments.length ? (
              <div className="flex max-w-xs flex-wrap justify-end gap-1 md:justify-start">
                {u.enrollments.map((e) => (
                  <Badge key={e.courseId} tone={e.progress === 100 ? "gold" : "green"} className="rounded-md" title={`${e.progress}%`}>{e.courseTitle}</Badge>
                ))}
              </div>
            ) : <span className="text-sm text-muted">{t("st.noCourses")}</span> },
          { key: "progress", header: t("common.progress"), cell: (u) => <ProgressBar value={u.avgProgress} showLabel size="sm" className="w-28" label={t("common.progress")} /> },
          { key: "act", header: t("common.actions"), className: "text-end", cell: (u) => (
            <div className="flex items-center justify-end gap-0.5 whitespace-nowrap">
              <Button size="icon" variant="secondary" onClick={() => setEnrollFor(u)} aria-label={`${t("st.enroll")}: ${u.name}`} title={t("st.enroll")}><BookPlus className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => setEditing(u)} aria-label={`${t("st.edit")}: ${u.name}`} title={t("st.edit")}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={() => setResetFor(u)} aria-label={`${t("st.resetPw")}: ${u.name}`} title={t("st.resetPw")}><KeyRound className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="text-red-700 hover:bg-red-50" onClick={() => remove(u)} aria-label={`${t("st.delete")}: ${u.name}`} title={t("st.delete")}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ) },
        ]}
      />

      <Dialog open={adding} onClose={() => setAdding(false)} title={t("st.add")} size="lg">
        {adding && <StudentForm onDone={() => setAdding(false)} />}
      </Dialog>
      <Dialog open={!!editing} onClose={() => setEditing(null)} title={t("st.edit")} description={editing?.name} size="lg">
        {editing && <StudentForm student={editing} onDone={() => setEditing(null)} />}
      </Dialog>
      <Dialog open={!!resetFor} onClose={() => setResetFor(null)} title={t("st.resetPw")} description={resetFor ? `${resetFor.name} — ${resetFor.email}` : undefined}>
        {resetFor && <ResetPasswordForm userId={resetFor.id} onDone={() => setResetFor(null)} />}
      </Dialog>
      <Dialog open={!!enrollFor} onClose={() => setEnrollFor(null)} title={t("st.enrollTitle")} description={enrollFor?.name}>
        {enrollFor && <EnrollForm userId={enrollFor.id} onDone={() => setEnrollFor(null)} />}
      </Dialog>
    </>
  );
}

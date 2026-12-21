"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { GraduationCap, SearchX, ShieldCheck } from "lucide-react";
import { getAllCertificates } from "@/lib/api";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import type { CertificateRow } from "@/lib/types";
import { Badge, Button, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { SearchInput } from "@/components/SearchInput";

export default function AdminCertificatesPage() {
  const { t } = useI18n();
  const { data, loading } = useQuery(getAllCertificates, []);
  const [q, setQ] = useState("");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter((c) => (c.number + " " + c.studentName + " " + c.courseTitle).toLowerCase().includes(s));
  }, [data, q]);

  return (
    <>
      <PageHeader title={t("ce.title")} subtitle={t("ce.subtitle")} />
      <SearchInput value={q} onChange={setQ} placeholder={t("ce.searchPh")} className="mb-4 sm:w-80" />
      <DataTable<CertificateRow>
        caption={t("ce.title")}
        loading={loading}
        rows={rows}
        rowKey={(r) => r.id}
        empty={
          q ? (
            <EmptyState icon={SearchX} title={t("common.noResults")} description={t("common.tryDifferent")}
              action={<Button variant="outline" onClick={() => setQ("")}>{t("common.clearFilters")}</Button>} />
          ) : (
            <EmptyState icon={GraduationCap} title={t("ce.none")} description={t("ce.noneDesc")} />
          )
        }
        columns={[
          { key: "n", header: t("certs.number"), cell: (c) => <span className="font-mono text-sm font-semibold text-brand-900">{c.number}</span> },
          { key: "s", header: t("admin.student"), cell: (c) => <span className="font-medium">{c.studentName}</span> },
          { key: "c", header: t("admin.course"), cell: (c) => <span className="text-sm">{c.courseTitle}</span> },
          { key: "d", header: t("certs.issued"), cell: (c) => <span className="whitespace-nowrap text-sm text-muted">{formatDate(c.issuedAt)}</span> },
          { key: "st", header: t("common.status"), cell: (c) => <Badge tone={c.status === "valid" ? "green" : "red"}>{t(c.status === "valid" ? "ce.valid" : "ce.revoked")}</Badge> },
          { key: "v", header: t("common.actions"), className: "text-end", cell: (c) => (
            <Link href={`/verify?cert=${c.number}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
              <ShieldCheck className="h-4 w-4" aria-hidden />{t("nav.verify")}
            </Link>
          ) },
        ]}
      />
    </>
  );
}

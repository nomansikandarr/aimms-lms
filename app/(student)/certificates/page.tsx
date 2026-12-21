"use client";
import Link from "next/link";
import { toast } from "sonner";
import { Award, Copy, Download, Eye, ShieldCheck } from "lucide-react";
import { getMyCertificates } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { Button, Card, LinkButton, PageHeader, Skeleton } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";
import { Crest } from "@/components/Logo";

export default function CertificatesPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { data, loading } = useQuery(() => getMyCertificates(user!.id), [user!.id]);

  const copy = (num: string) => {
    const url = `${window.location.origin}/verify?cert=${num}`;
    navigator.clipboard?.writeText(url).then(() => toast.success(t("certs.copied")), () => toast.message(url));
  };

  return (
    <>
      <PageHeader title={t("certs.title")} subtitle={t("certs.subtitle")} />
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => <Skeleton key={i} className="h-52 rounded-xl" />)}
        </div>
      ) : data!.length === 0 ? (
        <EmptyState
          icon={Award}
          title={t("certs.none")}
          description={t("certs.noneDesc")}
          action={<LinkButton href="/courses" variant="outline">{t("nav.myCourses")}</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data!.map((c) => (
            <Card key={c.id} className="overflow-hidden">
              <div className="aimms-pattern flex items-center gap-4 p-5 text-white">
                <Crest className="h-14 w-14" />
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wider text-gold-400">Diploma</p>
                  <h2 className="font-serif text-lg font-semibold leading-snug">{c.courseTitle}</h2>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 p-5 text-sm">
                <div>
                  <dt className="text-xs text-muted">{t("certs.number")}</dt>
                  <dd className="font-mono font-semibold text-ink">{c.number}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t("certs.issued")}</dt>
                  <dd className="font-semibold text-ink">{formatDate(c.issuedAt)}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2 border-t border-line p-4">
                <LinkButton href={`/certificates/${c.id}`} size="sm"><Eye className="h-4 w-4" aria-hidden />{t("certs.view")}</LinkButton>
                <LinkButton href={`/certificates/${c.id}?print=1`} size="sm" variant="outline"><Download className="h-4 w-4" aria-hidden />{t("certs.download")}</LinkButton>
                <Button size="sm" variant="ghost" onClick={() => copy(c.number)}><Copy className="h-4 w-4" aria-hidden />{t("certs.copy")}</Button>
                <Link href={`/verify?cert=${c.number}`} className="ms-auto inline-flex items-center gap-1 self-center text-xs font-medium text-brand-700 hover:underline">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />{t("certs.verifyLink")}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

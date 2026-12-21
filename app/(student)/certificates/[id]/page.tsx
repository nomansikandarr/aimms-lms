"use client";
import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import { getCertificate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { Button, Skeleton } from "@/components/ui";
import { EmptyState } from "@/components/EmptyState";
import { Crest } from "@/components/Logo";

/** Printable certificate (A4 landscape). "Download" = browser Print → Save as PDF. Always rendered in English. */
function CertificateView() {
  const { id } = useParams<{ id: string }>();
  const search = useSearchParams();
  const { user } = useAuth();
  const { t } = useI18n();
  const { data, loading } = useQuery(() => getCertificate(id), [id]);
  const autoPrint = search.get("print") === "1";

  useEffect(() => {
    if (data && autoPrint) setTimeout(() => window.print(), 400);
  }, [data, autoPrint]);

  if (loading) return <Skeleton className="mx-auto aspect-[1.414] w-full max-w-4xl rounded-xl" />;
  if (!data || (user!.role === "student" && data.userId !== user!.id)) return <EmptyState title={t("common.notFound")} />;

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/certificates" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> {t("certs.title")}
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-muted sm:inline">{t("certs.printHint")}</span>
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden />{t("certs.download")}</Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <article
         
          lang="en"
          className="relative mx-auto aspect-[1.414] w-full min-w-[640px] max-w-4xl bg-[#fffdf7] p-[3%] font-sans text-ink shadow-lg print:shadow-none"
          style={{ fontFamily: "Inter, sans-serif", lineHeight: 1.5 }}
        >
          <div className="flex h-full flex-col items-center border-[6px] border-double border-brand-800 px-[6%] py-[4%] text-center outline outline-1 outline-offset-[-14px] outline-gold-500">
            <Crest className="h-16 w-16" />
            <p className="mt-2 font-serif text-xl font-bold tracking-[0.18em] text-brand-800">AIMMS</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-gold-700">
              Abaseen Institute of Medical &amp; Modern Sciences · Islamabad
            </p>
            <h1 className="mt-[4%] font-serif text-4xl font-semibold text-brand-900" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
              Diploma Certificate
            </h1>
            <p className="mt-[3%] text-sm text-muted">This is to certify that</p>
            <p className="mt-2 border-b border-gold-500 px-8 pb-1 font-serif text-3xl font-semibold text-brand-900" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
              {data.studentName}
            </p>
            {data.cnic && <p className="mt-1 text-xs text-muted">CNIC {data.cnic}</p>}
            <p className="mt-[2.5%] text-sm text-muted">has successfully completed the diploma in</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-brand-800" style={{ fontFamily: "'Source Serif 4', Georgia, serif" }}>
              {data.courseTitle}
            </p>
            <p className="mt-1 text-sm text-muted">awarded on {formatDate(data.issuedAt)}</p>

            <div className="mt-auto grid w-full grid-cols-3 items-end gap-6 text-xs">
              <div>
                <div className="mx-auto mb-1 h-px w-36 bg-ink/50" />
                <p className="font-medium">Director</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-wider text-muted">Certificate No.</p>
                <p className="font-mono text-sm font-semibold text-brand-900">{data.number}</p>
                <p className="mt-0.5 text-[10px] text-muted">Verify at aimms.edu.pk/verify</p>
              </div>
              <div>
                <div className="mx-auto mb-1 h-px w-36 bg-ink/50" />
                <p className="font-medium">Controller of Examinations</p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

export default function CertificatePage() {
  return (
    <Suspense>
      <CertificateView />
    </Suspense>
  );
}

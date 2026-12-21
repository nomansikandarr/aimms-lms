"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, BadgeCheck, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { verifyCertificate } from "@/lib/api";
import { useAuth, homeFor } from "@/lib/auth-context";
import { useI18n, type TKey } from "@/lib/i18n";
import { CNIC, formatDate } from "@/lib/utils";
import type { VerifyResult } from "@/lib/types";
import { Button, Card, Field, Input } from "@/components/ui";
import { Logo } from "@/components/Logo";

const CERT_RE = /^AIMMS-\d{4}-\d{4}$/i;

function VerifyInner() {
  const params = useSearchParams();
  const { user } = useAuth();
  const { t } = useI18n();
  const [number, setNumber] = useState(params.get("cert") ?? "");
  const [cnic, setCnic] = useState("");
  const [errors, setErrors] = useState<{ number?: string; cnic?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);

  async function run(num: string, id?: string) {
    setBusy(true);
    setResult(null);
    try {
      setResult(await verifyCertificate(num, id || undefined));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const c = params.get("cert");
    if (!c || !CERT_RE.test(c)) return;
    let alive = true;
    verifyCertificate(c).then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, [params]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!number.trim()) errs.number = t("common.required");
    else if (!CERT_RE.test(number.trim())) errs.number = t("verify.formatError");
    if (cnic.trim() && !CNIC.test(cnic.trim())) errs.cnic = t("verify.cnicError");
    setErrors(errs);
    if (!Object.keys(errs).length) run(number.trim(), cnic.trim());
  }

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 sm:px-6">
        <Link href={user ? homeFor(user.role) : "/login"} aria-label="AIMMS home">
          <Logo />
        </Link>
      </header>

      <div className="aimms-pattern px-4 pb-24 pt-10 text-center text-white sm:pt-14">
        <ShieldCheck className="mx-auto h-10 w-10 text-gold-400" aria-hidden />
        <h1 className="mt-3 font-serif text-3xl font-semibold">{t("verify.title")}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-brand-100/85">{t("verify.subtitle")}</p>
      </div>

      <div className="mx-auto -mt-16 max-w-xl space-y-5 px-4 pb-16">
        <Card className="p-5 sm:p-6">
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <Field label={t("verify.number")} hint={t("verify.numberHint")} error={errors.number} required>
              {({ id, describedBy, invalid }) => (
                <Input id={id} value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())}
                  placeholder="AIMMS-2026-0001" aria-describedby={describedBy} invalid={invalid} className="font-mono tracking-wide" autoComplete="off" />
              )}
            </Field>
            <Field label={t("verify.cnic")} hint={t("verify.cnicHint")} error={errors.cnic}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} inputMode="numeric" value={cnic} onChange={(e) => setCnic(e.target.value)}
                  placeholder="61101-1234567-1" aria-describedby={describedBy} invalid={invalid} />
              )}
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {busy ? t("verify.checking") : t("verify.submit")}
            </Button>
          </form>
        </Card>

        <div aria-live="polite">
          {result?.valid && result.certificate && (
            <Card className="overflow-hidden border-brand-200">
              <div className="flex items-center gap-3 bg-brand-50 px-5 py-4">
                <BadgeCheck className="h-8 w-8 shrink-0 text-brand-600" aria-hidden />
                <div>
                  <p className="font-serif text-lg font-semibold text-brand-900">{t("verify.valid")}</p>
                  <p className="text-sm text-brand-700">{t("verify.validDesc")}</p>
                </div>
              </div>
              <dl className="grid gap-4 p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">{t("verify.holder")}</dt>
                  <dd className="font-semibold text-ink">{result.certificate.studentName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t("certs.number")}</dt>
                  <dd className="font-mono font-semibold text-ink">{result.certificate.number}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t("verify.diploma")}</dt>
                  <dd className="font-semibold text-ink">{result.certificate.courseTitle}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">{t("verify.issued")}</dt>
                  <dd className="font-semibold text-ink">{formatDate(result.certificate.issuedAt)}</dd>
                </div>
              </dl>
            </Card>
          )}
          {result && !result.valid && (
            <Card className="flex items-start gap-3 border-red-200 bg-red-50/60 p-5">
              <XCircle className="h-8 w-8 shrink-0 text-red-700" aria-hidden />
              <div>
                <p className="font-serif text-lg font-semibold text-red-900">{t("verify.invalid")}</p>
                <p className="text-sm text-red-800">{t(`verify.${result.reason ?? "not_found"}` as TKey)}</p>
              </div>
            </Card>
          )}
        </div>

        {user && (
          <Link href={homeFor(user.role)} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            {t("common.back")}
          </Link>
        )}
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyInner />
    </Suspense>
  );
}

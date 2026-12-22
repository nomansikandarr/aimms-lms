"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2, ShieldCheck, UserCog } from "lucide-react";
import { ApiError } from "@/lib/api";
import { DEMO_MODE, homeFor, useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { EMAIL } from "@/lib/utils";
import { Button, Field, Input } from "@/components/ui";
import { AuthLayout, GoogleSignIn } from "@/components/AuthLayout";
import type { Role } from "@/lib/types";

export default function LoginPage() {
  const { user, ready, login, loginAs } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [busy, setBusy] = useState<null | "form" | Role>(null);
  const [forgot, setForgot] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace(homeFor(user.role));
  }, [ready, user, router]);

  // Google sign-in sends failures back as /login?error=google_…
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    const msg = code === "google_cancelled" ? t("auth.googleCancelled") : code === "google_unverified" ? t("auth.googleUnverified") : code ? t("auth.googleFailed") : "";
    if (msg) setErrors({ form: msg }); // eslint-disable-line react-hooks/set-state-in-effect
  }, [t]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!email.trim()) errs.email = t("common.required");
    else if (!EMAIL.test(email)) errs.email = t("login.emailInvalid");
    if (!password) errs.password = t("common.required");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy("form");
    try {
      const u = await login(email, password);
      router.replace(homeFor(u.role));
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      setErrors({ form: code === "too_many_attempts" ? t("login.tooMany") : code === "invalid_credentials" ? t("login.invalid") : t("common.error") });
      setBusy(null);
    }
  }

  async function demo(role: Role) {
    setBusy(role);
    try {
      const u = await loginAs(role);
      router.replace(homeFor(u.role));
    } catch {
      setErrors({ form: t("common.error") });
      setBusy(null);
    }
  }

  return (
    <AuthLayout>
            <p className="text-sm font-medium text-gold-600">{t("login.welcome")}</p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-brand-900">{t("login.title")}</h2>
            <p className="mt-1 text-sm text-muted">{t("login.subtitle")}</p>

            <GoogleSignIn />

            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
              {errors.form && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
                  {errors.form}
                </div>
              )}
              <Field label={t("login.email")} error={errors.email} required>
                {({ id, describedBy, invalid }) => (
                  <Input id={id} type="email" autoComplete="email" inputMode="email" value={email}
                    onChange={(e) => setEmail(e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="name@example.com" />
                )}
              </Field>
              <Field label={t("login.password")} error={errors.password} required>
                {({ id, describedBy, invalid }) => (
                  <Input id={id} type="password" autoComplete="current-password" value={password}
                    onChange={(e) => setPassword(e.target.value)} aria-describedby={describedBy} invalid={invalid} />
                )}
              </Field>
              <Button type="submit" size="lg" className="w-full" disabled={!!busy}>
                {busy === "form" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {busy === "form" ? t("login.signingIn") : t("login.submit")}
              </Button>
              <div>
                <button type="button" onClick={() => setForgot((f) => !f)} aria-expanded={forgot} className="text-sm font-medium text-brand-700 hover:underline">
                  {t("login.forgot")}
                </button>
                {forgot && <p className="mt-1.5 rounded-lg bg-paper px-3 py-2 text-sm text-muted">{t("login.forgotHelp")}</p>}
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
              {t("auth.noAccount")}{" "}
              <Link href="/signup" className="font-medium text-brand-700 hover:underline">{t("auth.signupLink")}</Link>
            </p>

            {DEMO_MODE && (
            <div className="mt-8">
              <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
                <span className="h-px flex-1 bg-line" />
                {t("login.demo")}
                <span className="h-px flex-1 bg-line" />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={() => demo("student")} disabled={!!busy} className="h-auto flex-col gap-1 py-3">
                  {busy === "student" ? <Loader2 className="h-5 w-5 animate-spin" /> : <GraduationCap className="h-5 w-5 text-brand-700" aria-hidden />}
                  <span className="whitespace-normal text-center">{t("login.demoStudent")}</span>
                </Button>
                <Button variant="outline" onClick={() => demo("admin")} disabled={!!busy} className="h-auto flex-col gap-1 py-3">
                  {busy === "admin" ? <Loader2 className="h-5 w-5 animate-spin" /> : <UserCog className="h-5 w-5 text-gold-600" aria-hidden />}
                  <span className="whitespace-normal text-center">{t("login.demoAdmin")}</span>
                </Button>
              </div>
              <p className="mt-3 text-center text-xs text-muted">{t("login.demoHint")}</p>
            </div>
            )}

            <Link href="/verify" className="mt-8 flex items-center justify-center gap-2 text-sm font-medium text-brand-700 hover:underline">
              <ShieldCheck className="h-4 w-4" aria-hidden />
              {t("login.verifyLink")}
            </Link>
    </AuthLayout>
  );
}

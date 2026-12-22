"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { CNIC, EMAIL, PK_PHONE } from "@/lib/utils";
import { Button, Field, Input } from "@/components/ui";
import { AuthLayout, GoogleSignIn } from "@/components/AuthLayout";

type Values = { name: string; email: string; phone: string; cnic: string; city: string; password: string; confirm: string };

/** Students create their own account (email + password, or Google). Admins enroll them in courses. */
export default function SignupPage() {
  const { user, ready, signup } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const [v, setV] = useState<Values>({ name: "", email: "", phone: "", cnic: "", city: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Values | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Values, val: string) => (setV((p) => ({ ...p, [k]: val })), setErrors((e) => ({ ...e, [k]: undefined, form: undefined })));

  useEffect(() => {
    if (ready && user) router.replace(homeFor(user.role));
  }, [ready, user, router]);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: typeof errors = {};
    if (v.name.trim().length < 3) e.name = t("common.required");
    if (!v.email.trim()) e.email = t("common.required");
    else if (!EMAIL.test(v.email.trim())) e.email = t("login.emailInvalid");
    if (!v.phone.trim()) e.phone = t("common.required");
    else if (!PK_PHONE.test(v.phone.trim())) e.phone = t("st.phoneInvalid");
    if (v.cnic.trim() && !CNIC.test(v.cnic.trim())) e.cnic = t("verify.cnicError");
    if (v.password.length < 8) e.password = t("pw.tooShort");
    if (v.confirm !== v.password) e.confirm = t("pw.mismatch");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = await signup({
        name: v.name.trim(),
        email: v.email.trim().toLowerCase(),
        phone: v.phone.trim(),
        cnic: v.cnic.trim() || undefined,
        city: v.city.trim() || undefined,
        password: v.password,
      });
      router.replace(homeFor(u.role));
    } catch (err) {
      const code = err instanceof ApiError ? err.message : "";
      if (code === "email_taken") setErrors({ email: t("auth.emailTaken") });
      else if (code === "too_many_attempts") setErrors({ form: t("auth.tooManySignups") });
      else setErrors({ form: t("common.error") });
      setBusy(false);
    }
  }

  const text = (k: keyof Values, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, opts: { required?: boolean; hint?: string } = {}) => (
    <Field label={label} error={errors[k]} hint={opts.hint} required={opts.required}>
      {({ id, describedBy, invalid }) => (
        <Input id={id} value={v[k]} onChange={(e) => set(k, e.target.value)} aria-describedby={describedBy} invalid={invalid} {...props} />
      )}
    </Field>
  );

  return (
    <AuthLayout>
      <p className="text-sm font-medium text-gold-600">{t("auth.signupKicker")}</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold text-brand-900">{t("auth.signupTitle")}</h2>
      <p className="mt-1 text-sm text-muted">{t("auth.signupSubtitle")}</p>

      <GoogleSignIn />

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        {errors.form && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">{errors.form}</div>
        )}
        {text("name", t("st.fName"), { autoComplete: "name" }, { required: true })}
        {text("email", t("login.email"), { type: "email", autoComplete: "email", inputMode: "email", placeholder: "name@example.com" }, { required: true })}
        {text("phone", t("st.fPhone"), { type: "tel", autoComplete: "tel", placeholder: "0300 1234567" }, { required: true, hint: t("st.fPhoneHint") })}
        <div className="grid gap-4 sm:grid-cols-2">
          {text("cnic", t("st.fCnic"), { inputMode: "numeric", placeholder: "61101-1234567-1" }, { hint: t("auth.cnicHint") })}
          {text("city", t("st.fCity"), { autoComplete: "address-level2", placeholder: "Islamabad" })}
        </div>
        {text("password", t("login.password"), { type: "password", autoComplete: "new-password" }, { required: true, hint: t("pw.hint") })}
        {text("confirm", t("auth.confirm"), { type: "password", autoComplete: "new-password" }, { required: true })}
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("auth.creating") : t("auth.create")}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">{t("login.submit")}</Link>
      </p>
    </AuthLayout>
  );
}

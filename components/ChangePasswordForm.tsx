"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, changePassword } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { Button, Field, Input } from "./ui";

/**
 * Change your own password (any signed-in user). Other devices are signed out.
 * Google-only accounts have no current password: they set one here instead.
 */
export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { user, refresh } = useAuth();
  const setting = user?.hasPassword === false;
  const [v, setV] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof v, string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v, val: string) => (setV((p) => ({ ...p, [k]: val })), setErrors((e) => ({ ...e, [k]: undefined })));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!setting && !v.current) e.current = t("common.required");
    if (v.next.length < 8) e.next = t("pw.tooShort");
    if (v.confirm !== v.next) e.confirm = t("pw.mismatch");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await changePassword(v.current, v.next);
      toast.success(t(setting ? "pw.setDone" : "pw.changed"));
      if (setting) await refresh();
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.message === "wrong_password") setErrors({ current: t("pw.wrong") });
      else if (err instanceof ApiError && err.message === "invalid_newPassword") setErrors({ next: t("pw.tooShort") });
      else toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  const field = (k: keyof typeof v, label: string, autoComplete: string, hint?: string) => (
    <Field label={label} error={errors[k]} hint={hint} required>
      {({ id, describedBy, invalid }) => (
        <Input id={id} type="password" autoComplete={autoComplete} value={v[k]} onChange={(e) => set(k, e.target.value)} aria-describedby={describedBy} invalid={invalid} />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {setting ? <p className="text-sm text-muted">{t("pw.setHint")}</p> : field("current", t("pw.current"), "current-password")}
      {field("next", t("pw.new"), "new-password", t("pw.hint"))}
      {field("confirm", t("pw.confirm"), "new-password")}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : t(setting ? "pw.set" : "pw.change")}
        </Button>
      </div>
    </form>
  );
}

"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, createStudent, enrollStudent, getCourses, getStudents, resetStudentPassword, updateStudent } from "@/lib/api";
import type { User } from "@/lib/types";
import { useQuery } from "@/lib/hooks";
import { useI18n } from "@/lib/i18n";
import { CNIC, EMAIL, PK_PHONE } from "@/lib/utils";
import { Button, Field, Input, Select } from "../ui";

/** Readable random starting password (no look-alike characters). */
function newPassword() {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Add a student (with a starting password), or edit an existing student's profile. */
export function StudentForm({ student, onDone }: { student?: User; onDone: (id: string) => void }) {
  const { t } = useI18n();
  const [v, setV] = useState(() => ({
    name: student?.name ?? "",
    email: student?.email ?? "",
    phone: student?.phone ?? "",
    cnic: student?.cnic ?? "",
    city: student?.city ?? "",
    password: student ? "" : newPassword(),
  }));
  const [errors, setErrors] = useState<Partial<Record<keyof typeof v, string>>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v, val: string) => (setV((p) => ({ ...p, [k]: val })), setErrors((e) => ({ ...e, [k]: undefined })));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: typeof errors = {};
    if (v.name.trim().length < 3) e.name = t("common.required");
    if (!v.email.trim()) e.email = t("common.required");
    else if (!EMAIL.test(v.email.trim())) e.email = t("login.emailInvalid");
    if (!v.phone.trim()) e.phone = t("common.required");
    else if (!PK_PHONE.test(v.phone.trim())) e.phone = t("st.phoneInvalid");
    if (v.cnic.trim() && !CNIC.test(v.cnic.trim())) e.cnic = t("verify.cnicError");
    if (!student && v.password.length < 8) e.password = t("st.fPasswordInvalid");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const profile = {
      name: v.name.trim(),
      email: v.email.trim().toLowerCase(),
      phone: v.phone.trim(),
      cnic: v.cnic.trim() || undefined,
      city: v.city.trim() || undefined,
    };
    try {
      const u = student ? await updateStudent(student.id, profile) : await createStudent({ ...profile, password: v.password });
      toast.success(t(student ? "st.updated" : "st.added"));
      onDone(u.id);
    } catch (err) {
      if (err instanceof ApiError && err.message === "email_taken") setErrors({ email: t("st.emailTaken") });
      else toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("st.fName")} error={errors.name} required>
        {({ id, describedBy, invalid }) => <Input id={id} autoComplete="name" value={v.name} onChange={(e) => set("name", e.target.value)} aria-describedby={describedBy} invalid={invalid} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("st.fEmail")} error={errors.email} required>
          {({ id, describedBy, invalid }) => <Input id={id} type="email" value={v.email} onChange={(e) => set("email", e.target.value)} aria-describedby={describedBy} invalid={invalid} />}
        </Field>
        <Field label={t("st.fPhone")} error={errors.phone} hint={t("st.fPhoneHint")} required>
          {({ id, describedBy, invalid }) => <Input id={id} type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="0300 1234567" />}
        </Field>
        <Field label={t("st.fCnic")} error={errors.cnic}>
          {({ id, describedBy, invalid }) => <Input id={id} inputMode="numeric" value={v.cnic} onChange={(e) => set("cnic", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="61101-1234567-1" />}
        </Field>
        <Field label={t("st.fCity")}>
          {({ id }) => <Input id={id} value={v.city} onChange={(e) => set("city", e.target.value)} placeholder="Islamabad" />}
        </Field>
      </div>
      {student ? (
        <p className="text-xs text-muted">{t("st.certNameNote")}</p>
      ) : (
        <Field label={t("st.fPassword")} error={errors.password} hint={t("st.fPasswordHint")} required>
          {({ id, describedBy, invalid }) => (
            <Input id={id} autoComplete="new-password" spellCheck={false} className="font-mono" value={v.password} onChange={(e) => set("password", e.target.value)} aria-describedby={describedBy} invalid={invalid} />
          )}
        </Field>
      )}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : t(student ? "common.save" : "st.add")}
        </Button>
      </div>
    </form>
  );
}

export function EnrollForm({ userId, onDone }: { userId?: string; onDone: () => void }) {
  const { t } = useI18n();
  const students = useQuery(getStudents, []);
  const courses = useQuery(getCourses, []);
  const [student, setStudent] = useState(userId ?? "");
  const [course, setCourse] = useState("");
  const [errors, setErrors] = useState<{ student?: string; course?: string }>({});
  const [busy, setBusy] = useState(false);
  const enrolledIds = new Set(students.data?.find((s) => s.id === student)?.enrollments.map((e) => e.courseId));

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e: typeof errors = {};
    if (!student) e.student = t("st.chooseStudent");
    if (!course) e.course = t("st.chooseCourse");
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await enrollStudent(student, course);
      toast.success(t("st.enrolled"));
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.message === "already_enrolled") setErrors({ course: t("st.already") });
      else toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("st.student")} error={errors.student} required>
        {({ id, describedBy, invalid }) => (
          <Select id={id} value={student} onChange={(e) => (setStudent(e.target.value), setErrors({}))} aria-describedby={describedBy} invalid={invalid} disabled={!!userId || students.loading}>
            <option value="">{t("st.chooseStudent")}</option>
            {students.data?.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.email}</option>)}
          </Select>
        )}
      </Field>
      <Field label={t("st.course")} error={errors.course} required>
        {({ id, describedBy, invalid }) => (
          <Select id={id} value={course} onChange={(e) => (setCourse(e.target.value), setErrors({}))} aria-describedby={describedBy} invalid={invalid} disabled={courses.loading}>
            <option value="">{t("st.chooseCourse")}</option>
            {courses.data?.map((c) => (
              <option key={c.id} value={c.id} disabled={enrolledIds.has(c.id)}>
                {c.title}{c.status === "draft" ? ` (${t("common.draft")})` : ""}{enrolledIds.has(c.id) ? " ✓" : ""}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : t("st.enroll")}
        </Button>
      </div>
    </form>
  );
}

/** Admin sets a new password for a student (who is then signed out everywhere). */
export function ResetPasswordForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState(newPassword);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (password.length < 8) return setError(t("st.fPasswordInvalid"));
    setBusy(true);
    try {
      await resetStudentPassword(userId, password);
      toast.success(t("st.pwReset"));
      onDone();
    } catch {
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("st.fNewPassword")} error={error} hint={t("st.newPwHint")} required>
        {({ id, describedBy, invalid }) => (
          <Input id={id} autoComplete="new-password" spellCheck={false} className="font-mono" value={password}
            onChange={(e) => (setPassword(e.target.value), setError(""))} aria-describedby={describedBy} invalid={invalid} />
        )}
      </Field>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : t("st.resetPw")}
        </Button>
      </div>
    </form>
  );
}

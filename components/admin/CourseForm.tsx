"use client";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, createCourse, updateCourse, type CourseInput } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { COURSE_CATEGORIES, type CourseSummary } from "@/lib/types";
import { slugify } from "@/lib/utils";
import { Button, Field, Input, Select, Textarea } from "../ui";

const empty: CourseInput = {
  title: "",
  slug: "",
  description: "",
  category: "Medical & Health",
  thumbnailUrl: "",
  status: "draft",
  durationLabel: "6 months",
};

export function CourseForm({ course, onDone }: { course?: CourseSummary; onDone: (id: string) => void }) {
  const { t } = useI18n();
  const [v, setV] = useState<CourseInput>(course ? { ...empty, ...course } : empty);
  const [slugTouched, setSlugTouched] = useState(!!course);
  const [errors, setErrors] = useState<Partial<Record<keyof CourseInput, string>>>({});
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof CourseInput>(k: K, val: CourseInput[K]) => {
    setV((p) => ({ ...p, [k]: val, ...(k === "title" && !slugTouched ? { slug: slugify(val as string) } : {}) }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate() {
    const e: typeof errors = {};
    if (!v.title.trim()) e.title = t("common.required");
    if (!v.slug.trim()) e.slug = t("common.required");
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug)) e.slug = t("ac.slugInvalid");
    if (v.description.trim().length < 20) e.description = t("ac.minDesc");
    if (v.thumbnailUrl && !/^https?:\/\/\S+$/.test(v.thumbnailUrl)) e.thumbnailUrl = t("ac.urlInvalid");
    if (!v.durationLabel.trim()) e.durationLabel = t("common.required");
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      const res = course ? await updateCourse(course.id, v) : await createCourse(v);
      toast.success(course ? t("ac.updated") : t("ac.created"));
      onDone(res.id);
    } catch (err) {
      if (err instanceof ApiError && err.message === "slug_taken") setErrors({ slug: t("ac.slugTaken") });
      else toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("ac.fTitle")} error={errors.title} required>
        {({ id, describedBy, invalid }) => (
          <Input id={id} value={v.title} onChange={(e) => set("title", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="e.g. Operation Theatre Technician" />
        )}
      </Field>
      <Field label={t("ac.fSlug")} error={errors.slug} hint={t("ac.fSlugHint")} required>
        {({ id, describedBy, invalid }) => (
          <Input id={id} value={v.slug} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }}
            aria-describedby={describedBy} invalid={invalid} className="font-mono" />
        )}
      </Field>
      <Field label={t("ac.fDesc")} error={errors.description} required>
        {({ id, describedBy, invalid }) => (
          <Textarea id={id} value={v.description} onChange={(e) => set("description", e.target.value)} aria-describedby={describedBy} invalid={invalid} rows={3} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("ac.fCategory")} required>
          {({ id }) => (
            <Select id={id} value={v.category} onChange={(e) => set("category", e.target.value as CourseInput["category"])}>
              {COURSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t("ac.fDuration")} error={errors.durationLabel} required>
          {({ id, describedBy, invalid }) => (
            <Select id={id} value={v.durationLabel} onChange={(e) => set("durationLabel", e.target.value)} aria-describedby={describedBy} invalid={invalid}>
              {["3 months", "6 months", "1 year", "2 years"].map((d) => <option key={d}>{d}</option>)}
            </Select>
          )}
        </Field>
      </div>
      <Field label={t("ac.fThumb")} error={errors.thumbnailUrl} hint={t("ac.fThumbHint")}>
        {({ id, describedBy, invalid }) => (
          <Input id={id} type="url" value={v.thumbnailUrl} onChange={(e) => set("thumbnailUrl", e.target.value)} aria-describedby={describedBy} invalid={invalid} placeholder="https://…" />
        )}
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-ink">{t("ac.fStatus")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["draft", "published"] as const).map((s) => (
            <label key={s} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold-500 ${v.status === s ? "border-brand-600 bg-brand-50 font-medium" : "border-line"}`}>
              <input type="radio" name="status" checked={v.status === s} onChange={() => set("status", s)} className="accent-brand-700" />
              {t(s === "draft" ? "common.draft" : "common.published")}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t("common.saving") : course ? t("common.save") : t("common.create")}
        </Button>
      </div>
    </form>
  );
}

"use client";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Official AIMMS crest (from aimms.edu.pk, 88×88 WebP with transparency). Decorative: the name is always shown beside it. */
export function Crest({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/aimms-crest.webp" alt="" width={88} height={88} className={cn("h-10 w-10 shrink-0 object-contain", className)} />
  );
}

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2.5">
      <Crest />
      <div className="leading-tight">
        <div className={cn("font-serif text-xl tracking-wide", light ? "text-white" : "text-brand-900")}>AIMMS</div>
        {!compact && (
          <div className={cn("text-[11px] font-medium uppercase tracking-[0.12em]", light ? "text-gold-300" : "text-gold-600")}>
            {t("brand.lms")}
          </div>
        )}
      </div>
    </div>
  );
}

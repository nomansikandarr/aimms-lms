import { cn } from "@/lib/utils";

/** AIMMS crest (from lms.aimms.edu.pk, 192×192 PNG). Decorative: the name is always shown nearby. */
export function Crest({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/aimms-lms-crest.png" alt="" width={192} height={192} className={cn("h-10 w-10 shrink-0 object-contain", className)} />
  );
}

/**
 * The AIMMS LMS wordmark (from lms.aimms.edu.pk, 400×89 PNG). Its green and red lettering needs a light
 * background, so `light` (for dark surfaces) sets it on a white plate. `compact` is the smaller top-bar size.
 */
export function Logo({ light = false, compact = false, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex w-fit shrink-0 self-start", light && "rounded-xl bg-white px-3 py-2 shadow-sm", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/aimms-lms-logo.png"
        alt="AIMMS LMS — Abaseen Institute of Medical & Modern Sciences"
        width={400}
        height={89}
        className={cn("w-auto object-contain", compact ? "h-8" : "h-10")}
      />
    </span>
  );
}

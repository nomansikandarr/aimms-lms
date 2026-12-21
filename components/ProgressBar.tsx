import { cn } from "@/lib/utils";

export function ProgressBar({
  value,
  className,
  showLabel = false,
  size = "md",
  label = "Progress",
}: {
  value: number;
  className?: string;
  showLabel?: boolean;
  size?: "sm" | "md";
  label?: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn("relative flex-1 overflow-hidden rounded-full bg-brand-50", size === "sm" ? "h-1.5" : "h-2.5")}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", v === 100 ? "bg-gold-500" : "bg-brand-600")}
          style={{ width: `${v}%` }}
        />
      </div>
      {showLabel && <span className="w-10 text-end text-xs font-semibold tabular-nums text-brand-800">{v}%</span>}
    </div>
  );
}

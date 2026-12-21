import type { LucideIcon } from "lucide-react";
import { Card, Skeleton } from "./ui";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  accent = false,
  loading,
}: {
  label: string;
  value?: number | string;
  icon: LucideIcon;
  hint?: string;
  accent?: boolean;
  loading?: boolean;
}) {
  return (
    <Card className="flex items-center gap-4 p-4 sm:p-5">
      <div
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center rounded-lg",
          accent ? "bg-gold-50 text-gold-700" : "bg-brand-50 text-brand-700",
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{label}</p>
        {loading ? (
          <Skeleton className="mt-1 h-7 w-14" />
        ) : (
          <p className="font-serif text-2xl font-semibold text-brand-900 tabular-nums">{value}</p>
        )}
        {hint && !loading && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </Card>
  );
}

"use client";
import { useState } from "react";
import { Cpu, HardHat, HeartPulse, Monitor, Scissors, Zap, type LucideIcon } from "lucide-react";
import type { Course, CourseCategory } from "@/lib/types";
import { cn } from "@/lib/utils";

const icons: Record<CourseCategory, LucideIcon> = {
  "Medical & Health": HeartPulse,
  "Engineering & Technical": Cpu,
  "Information Technology": Monitor,
  Safety: HardHat,
  "Vocational Trades": Scissors,
};

/** Uses thumbnailUrl if set and loadable; otherwise a branded pattern with the category icon. */
export function CourseThumb({
  course,
  className,
}: {
  course: Pick<Course, "title" | "category" | "thumbnailUrl" | "slug">;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const Icon = icons[course.category] ?? Zap;
  if (course.thumbnailUrl && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={course.thumbnailUrl}
        alt=""
        onError={() => setFailed(true)}
        className={cn("h-full w-full object-cover", className)}
      />
    );
  }
  return (
    <div className={cn("aimms-pattern relative flex h-full w-full items-center justify-center", className)} aria-hidden>
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-brand-950/50 to-transparent" />
      <div className="relative grid h-14 w-14 place-items-center rounded-full border border-gold-500/50 bg-brand-900/60">
        <Icon className="h-7 w-7 text-gold-400" strokeWidth={1.6} />
      </div>
    </div>
  );
}

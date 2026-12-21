"use client";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { EnrollmentWithCourse } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { Badge, Card, Skeleton } from "./ui";
import { CourseThumb } from "./CourseThumb";
import { ProgressBar } from "./ProgressBar";

export function CourseCard({ enrollment }: { enrollment: EnrollmentWithCourse }) {
  const { t } = useI18n();
  const { course } = enrollment;
  const done = enrollment.status === "completed";
  return (
    <Card className="group relative flex flex-col overflow-hidden transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-gold-500/60">
      <div className="relative aspect-[16/8] overflow-hidden">
        <CourseThumb course={course} />
        <Badge tone={done ? "gold" : "green"} className="absolute start-3 top-3 bg-white/95">
          {done && <CheckCircle2 className="h-3 w-3" aria-hidden />}
          {done ? t("common.completed") : course.category}
        </Badge>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-serif text-base font-semibold leading-snug text-brand-900">
          <Link href={`/courses/${course.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            <span className="relative">{course.title}</span>
          </Link>
        </h3>
        <p className="mt-1 text-xs text-muted">
          <span>
            {enrollment.completedLessons}/{enrollment.totalLessons}
          </span>{" "}
          {t("course.lessonsDone")} · <span>{course.durationLabel}</span>
        </p>
        <div className="mt-auto pt-4">
          <ProgressBar value={enrollment.progress} showLabel label={`${course.title} ${t("common.progress")}`} />
        </div>
      </div>
    </Card>
  );
}

export function CourseCardSkeleton() {
  return (
    <Card className="overflow-hidden">
      <Skeleton className="aspect-[16/8] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-2.5 w-full" />
      </div>
    </Card>
  );
}

"use client";
import Link from "next/link";
import { CheckCircle2, Circle, FileText, HelpCircle, PlayCircle } from "lucide-react";
import type { Lesson } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const lessonIcon = { video: PlayCircle, pdf: FileText, quiz: HelpCircle } as const;

export function LessonRow({
  lesson,
  href,
  completed,
  active,
  compact,
  index,
}: {
  lesson: Lesson;
  href: string;
  completed: boolean;
  active?: boolean;
  compact?: boolean;
  index?: number;
}) {
  const { t } = useI18n();
  const Icon = lessonIcon[lesson.type];
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 transition-colors",
        compact ? "py-2" : "py-2.5",
        active ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-paper",
      )}
    >
      {completed ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" aria-label={t("lesson.completed")} />
      ) : (
        <Circle className="h-5 w-5 shrink-0 text-stone-300" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm", active ? "font-semibold text-brand-900" : "text-ink")}>
          {index !== undefined && <span className="text-muted">{index}. </span>}
          {lesson.title}
        </p>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Icon className="h-3.5 w-3.5" aria-hidden />
          {t(`lesson.${lesson.type}`)} · <span>{lesson.durationMinutes}</span> {t("common.minutes")}
        </p>
      </div>
    </Link>
  );
}

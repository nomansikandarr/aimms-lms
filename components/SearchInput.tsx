"use client";
import { Search } from "lucide-react";
import { inputClass } from "./ui";
import { useI18n } from "@/lib/i18n";

export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <div className={`relative ${className ?? ""}`}>
      <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder ?? t("common.search")}
        className={inputClass(false, "h-10 ps-9")}
      />
    </div>
  );
}

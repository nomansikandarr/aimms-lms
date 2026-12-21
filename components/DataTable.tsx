"use client";
import { Card, Skeleton } from "./ui";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  className?: string;
  /** hide on small screens; the mobile card view shows the primary column + others */
  hideOnMobile?: boolean;
}

/**
 * Responsive table: real <table> on md+, stacked cards on mobile.
 * Loading -> skeleton rows; empty -> `empty` slot.
 */
export function DataTable<T>({
  columns,
  rows,
  loading,
  rowKey,
  empty,
  caption,
}: {
  columns: Column<T>[];
  rows?: T[];
  loading?: boolean;
  rowKey: (row: T) => string;
  empty?: React.ReactNode;
  caption: string;
}) {
  if (!loading && rows && rows.length === 0) return <>{empty}</>;
  return (
    <Card className="overflow-hidden">
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-paper text-start text-xs uppercase tracking-wide text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn("px-4 py-3 text-start font-semibold", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-full max-w-40" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows!.map((r) => (
                  <tr key={rowKey(r)} className="hover:bg-paper/60">
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3 align-middle", c.className)}>
                        {c.cell(r)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {/* mobile */}
      <ul className="md:hidden divide-y divide-line" aria-label={caption}>
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <li key={i} className="space-y-2 p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </li>
            ))
          : rows!.map((r) => (
              <li key={rowKey(r)} className="space-y-1.5 p-4">
                {columns.map((c, i) =>
                  i === 0 ? (
                    <div key={c.key}>{c.cell(r)}</div>
                  ) : c.hideOnMobile ? null : (
                    <div key={c.key} className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-xs text-muted">{c.header}</span>
                      <span className="text-end">{c.cell(r)}</span>
                    </div>
                  ),
                )}
              </li>
            ))}
      </ul>
    </Card>
  );
}

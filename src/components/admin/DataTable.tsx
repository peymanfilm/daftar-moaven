import { type ReactNode, useMemo } from "react";

/** هدر ستون برای جداول کاربردی */
export function Head({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th className={`border-b border-cborder/80 bg-cbg px-3 py-2.5 text-[10.5px] font-extrabold text-csoft tracking-wider uppercase ${className}`}>
      {children}
    </th>
  );
}

/**
 * جدول پیمایش‌پذیر با فیلتر
 * هر ردیف → key، data، render
 */
export function DataTable<T extends { id?: string }>({
  columns,
  rows,
  page,
  pageSize,
  onPageChange,
  total,
  filters,
  onFilterChange,
  emptyMessage = "رکوردی یافت نشد",
  loading = false,
  summaryLabel = "تعداد",
}: {
  columns: { key: string; label: string; render: (row: T, rowIndex: number) => ReactNode; className?: string }[];
  rows: T[];
  page: number;
  pageSize: number;
  onPageChange: (p: number) => void;
  total: number;
  filters?: ReactNode;
  onFilterChange?: (f: unknown) => void;
  emptyMessage?: string;
  loading?: boolean;
  summaryLabel?: string;
}) {
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, page, pageSize]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      {filters && <div className="flex flex-wrap gap-3 border-b border-cborder px-4 py-3">{filters}</div>}

      {loading ? (
        <div className="flex h-40 items-center justify-center text-csoft">در حال بارگذاری...</div>
      ) : paginated.length === 0 ? (
        <div className="py-12 text-center text-csoft">{emptyMessage}</div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right">
              <thead>
                <tr className="bg-cbg text-right">
                  {columns.map((col) => (
                    <th key={col.key} className="border-b border-cborder px-3 py-2.5 text-[11px] font-extrabold text-csoft whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((row, i) => (
                  <tr key={row.id ?? i} className="group hover:bg-cprimary-soft/10 transition-colors">
                    {columns.map((col) => (
                      <td key={col.key} className={`border-b border-cborder/60 px-3 py-2.5 text-[12px] font-semibold ${col.className ?? ""}`}>
                        {col.render(row, i)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-[11px] text-cmuted">
              {summaryLabel}: {total} مورد
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onPageChange(Math.max(1, page - 1))}
                disabled={page <= 1}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
                aria-label="صفحه قبل"
              >
                <span className="font-bold">«</span>
              </button>
              {[1, 2, 3, 4, 5].map((p) => (
                <button
                  key={p}
                  onClick={() => onPageChange(p)}
                  className={`min-w-[32px] flex items-center justify-center rounded-lg px-2 text-[11px] font-bold transition-colors ${
                    page === p ? "bg-cprimary text-white" : "border border-cborder bg-ccard2 text-csoft hover:text-cprimary"
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                onClick={() => onPageChange(Math.min(pageCount, page + 1))}
                disabled={page >= pageCount}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
                aria-label="صفحه بعد"
              >
                <span className="font-bold">»</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

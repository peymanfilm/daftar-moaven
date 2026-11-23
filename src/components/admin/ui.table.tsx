"use client";

// پوستهٔ جدول و صفحه‌بندی پنل مدیریت — از ui.tsx جدا شده
// (فقط-جابه‌جایی، بدون تغییر رفتار)

/** پوستهٔ جدول — اسکرول افقی روی صفحه‌های باریک */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="slim-scroll overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-right">{children}</table>
    </div>
  );
}

export function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-cborder px-3 py-2.5 text-[13px] font-bold whitespace-nowrap text-cmuted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className = "",
  ...rest
}: { children: React.ReactNode; className?: string } & React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`border-b border-cborder/60 px-3 py-2.5 text-[14px] font-semibold align-middle ${className}`} {...rest}>
      {children}
    </td>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 py-3">
      <p className="text-[13px] text-cmuted">
        تعداد: {total} مورد — صفحه {safePage} از {pageCount}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه قبل"
        >
          «
        </button>
        {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
          let p = i + 1;
          if (pageCount > 5) {
            const start = Math.max(1, Math.min(safePage - 2, pageCount - 4));
            p = start + i;
          }
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] rounded-lg px-2 py-1 text-[13px] font-bold transition-colors ${
                safePage === p
                  ? "bg-cprimary text-white"
                  : "border border-cborder bg-ccard2 text-csoft hover:text-cprimary"
              }`}
            >
              {p}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(pageCount, safePage + 1))}
          disabled={safePage >= pageCount}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه بعد"
        >
          »
        </button>
      </div>
    </div>
  );
}

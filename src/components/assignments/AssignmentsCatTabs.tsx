"use client";

// تب‌های دسته‌های تکالیف (سطح ۱ — تب با نشانگر زیرخط) — جدا شده از AssignmentsScreen.tsx (فقط انتقال کد، بدون تغییر منطق)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import { TILES } from "./assignments-screen-meta";
import type { AssignmentCat } from "@/lib/url-route";

export function AssignmentsCatTabs({
  cat,
  selectCat,
}: {
  cat: AssignmentCat | null;
  selectCat: (next: AssignmentCat | null, rf?: string) => void;
}) {
  return (
    <div
      className="no-scrollbar flex gap-1 overflow-x-auto border-b border-cborder px-3 text-[13.5px]"
      role="tablist"
      aria-label="دسته‌های تکالیف"
    >
      <button
        role="tab"
        aria-selected={cat === null}
        onClick={() => selectCat(null)}
        className={
          "relative shrink-0 px-3 py-2.5 text-[13.5px] font-bold transition-colors " +
          (cat === null ? "text-cprimary" : "text-cmuted hover:text-ctext")
        }
      >
        هاب مدیریت
        {cat === null && (
          <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-cprimary" aria-hidden />
        )}
      </button>
      {TILES.map((c) => {
        const sel = cat === c.key;
        return (
          <button
            key={c.key}
            role="tab"
            aria-selected={sel}
            onClick={() => selectCat(c.key)}
            className={
              "relative shrink-0 px-3 py-2.5 text-[13.5px] font-bold transition-colors " +
              (sel ? "text-cprimary" : "text-cmuted hover:text-ctext")
            }
          >
            {c.short}
            {sel && (
              <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-cprimary" aria-hidden />
            )}
          </button>
        );
      })}
    </div>
  );
}

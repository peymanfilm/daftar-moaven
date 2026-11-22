"use client";

// چیپ‌های تعویض زیرنمای کارتابل «همه» — جدا شده از AssignmentsScreen.tsx (فقط انتقال کد، بدون تغییر منطق)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import { toFa } from "@/lib/format";
import { PANES } from "./assignments-screen-meta";
import type { Pane } from "./assignments-screen-meta";

export function AssignmentsViewChips({
  activeView,
  isOffice,
  approvalsCount,
  selectView,
}: {
  activeView: Pane;
  isOffice: boolean;
  approvalsCount: number;
  selectView: (next: Pane | null, rf?: string, dg?: string) => void;
}) {
  return (
    <div
      className="no-scrollbar flex gap-2 overflow-x-auto pb-2.5"
      role="tablist"
      aria-label="زیرنمای کارتابل"
    >
      {PANES.filter((p) => isOffice || p.key !== "approvals").map((p) => {
        const sel = activeView === p.key;
        return (
          <button
            key={p.key}
            role="tab"
            aria-selected={sel}
            onClick={() => selectView(p.key)}
            className={
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
              (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            {p.label}
            {p.key === "approvals" && approvalsCount > 0 && (
              <span
                className={
                  "num flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-bold " +
                  (sel ? "bg-cprimary text-white" : "bg-cdanger text-white")
                }
              >
                {toFa(approvalsCount)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

"use client";

// کارتابل تکالیف و مصوبات — تب «تکالیف» (فاز ۱)
// زیرنماها: فعال (واقعی) / تاییدات / تحلیل / آرشیو (جای‌نگهدار فاز ۲)
// طراحی تخت: بدون گرادیان و بدون سایه — فقط توکن‌های تم

import { useState } from "react";
import { Archive, BarChart3, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { ActivePane } from "./ActivePane";
import { ApprovalsPane } from "./ApprovalsPane";
import { AnalyticsPane } from "./AnalyticsPane";
import { ArchivePane } from "./ArchivePane";

type Pane = "active" | "approvals" | "analytics" | "archive";

const PANES: { key: Pane; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "approvals", label: "تاییدات" },
  { key: "analytics", label: "تحلیل" },
  { key: "archive", label: "آرشیو" },
];

export function AssignmentsScreen({
  onNew,
  onOpenDetail,
}: {
  onNew: () => void;
  onOpenDetail: (id: string) => void;
}) {
  const [pane, setPane] = useState<Pane>("active");
  // تکالیف نیازمند تصمیم (تمدید/اختتام) — نشان روی چیپ «تاییدات»
  const approvalsCount = useApp(
    (s) =>
      s.assignments.filter(
        (a) => a.status === "awaiting_ext" || a.status === "awaiting_closure",
      ).length,
  );

  return (
    <div className="relative flex h-full flex-col">
      {/* هدر */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-extrabold">کارتابل تکالیف و مصوبات</h1>
          <p className="text-[10.5px] text-cmuted">پیگیری دستورات، مکاتبات و مصوبات</p>
        </div>
        <button
          onClick={() => setPane("archive")}
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
            (pane === "archive"
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
          }
          aria-label="آرشیو تکالیف"
        >
          <Archive size={19} />
        </button>
        <button
          onClick={() => setPane("analytics")}
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
            (pane === "analytics"
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
          }
          aria-label="تحلیل تکالیف"
        >
          <BarChart3 size={19} />
        </button>
      </header>

      {/* چیپ‌های زیرنما */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2.5 pt-1" role="tablist" aria-label="زیرنمای کارتابل">
        {PANES.map((p) => {
          const sel = pane === p.key;
          return (
            <button
              key={p.key}
              role="tab"
              aria-selected={sel}
              onClick={() => setPane(p.key)}
              className={
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {p.label}
              {p.key === "approvals" && approvalsCount > 0 && (
                <span
                  className={
                    "num flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold " +
                    (sel ? "bg-white/25 text-white" : "bg-cdanger text-white")
                  }
                >
                  {String(approvalsCount).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)])}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* محتوای زیرنما */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-1">
        {pane === "active" && <ActivePane onOpenDetail={onOpenDetail} />}
        {pane === "approvals" && <ApprovalsPane />}
        {pane === "analytics" && <AnalyticsPane />}
        {pane === "archive" && <ArchivePane />}
      </div>

      {/* دکمه ثبت دستور جدید (FAB) */}
      <button
        onClick={onNew}
        className="absolute bottom-20 left-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-transform active:scale-90"
        aria-label="ثبت و ارجاع دستور جدید"
      >
        <Plus size={26} />
      </button>
    </div>
  );
}

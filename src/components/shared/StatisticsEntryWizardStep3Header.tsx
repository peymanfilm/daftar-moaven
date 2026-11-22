"use client";

// گام ۳ ویزارد آمار — سرکارت ثبت اطلاعات و کلیدهای تغییر روش ورود (دستی/اکسل)
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { FileSpreadsheet } from "lucide-react";
import { CountUp, uiCard } from "@/components/shared/statistics-ui";
import type { LeafResponse } from "./statistics/wizard/meta";

export function StatisticsEntryWizardStep3Header({
  leaf,
  tab,
  setTab,
}: {
  leaf: LeafResponse;
  tab: "manual" | "excel";
  setTab: Dispatch<SetStateAction<"manual" | "excel">>;
}) {
  return (
    <section className={uiCard}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-ctext">{leaf.node.title}</h2>
          <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
            برای چند مورد، فرم دستی را پر کنید. برای ورود گروهی، از فایل اکسل استفاده کنید.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <CountUp value={leaf.fields.filter((f) => f.kind === "number").length} duration={300} className="num text-ca1"/>
            <span className="text-[11px] text-cmuted">{leaf.fields.length} فیلد</span>
          </div>
        </div>
        {!leaf.writable && (
          <span className="shrink-0 rounded-xl bg-ccard2 px-2.5 py-1.5 text-[11px] font-bold text-csoft">
            فقط مشاهده
          </span>
        )}
      </div>

      {/* دو روش ورود — از یک تعریف مشترک فیلدها */}
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="روش ورود اطلاعات">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "manual"}
          onClick={() => setTab("manual")}
          className={
            "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-bold " +
            (tab === "manual" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
          }
        >
          ورود دستی
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "excel"}
          onClick={() => setTab("excel")}
          className={
            "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-bold " +
            (tab === "excel" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
          }
        >
          <FileSpreadsheet size={15} aria-hidden /> ورود از اکسل
        </button>
      </div>
    </section>
  );
}

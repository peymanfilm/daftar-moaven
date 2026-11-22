"use client";

// سرصفحهٔ ویزارد آمار — نوار گام‌ها، عنوان گزارش و دوره، و مسیر دسته‌ها
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import { ChevronLeft } from "lucide-react";
import { StepBar, uiCard } from "@/components/shared/statistics-ui";
import { STEPS, periodLabel } from "./statistics/wizard/meta";
import type { TemplateOption } from "./statistics/wizard/meta";

export function StatisticsEntryWizardHeader({
  currentStep,
  template,
  period,
  pathTitles,
  confirmLeave,
  restart,
  backToCategories,
  navigatePath,
}: {
  currentStep: number;
  template: TemplateOption | null;
  period: string;
  pathTitles: string[];
  confirmLeave: (action: () => void) => void;
  restart: () => void;
  backToCategories: () => void;
  navigatePath: (index: number) => void;
}) {
  return (
    <>
      {/* ── سرصفحه: گزارش، دوره و مسیر — همیشه بالای صفحه ── */}
      <section className={uiCard}>
        <StepBar
          steps={STEPS}
          current={currentStep}
          onGo={(index) => {
            if (index === 0) {
              confirmLeave(restart);
              return;
            }
            if (index === 1) backToCategories();
          }}
        />

        {template && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-cborder pt-3 text-[13px]">
            <span className="font-extrabold text-ctext">{template.title}</span>
            <span className="text-cmuted" aria-hidden>
              •
            </span>
            <span className="font-bold text-csoft">{periodLabel(period)}</span>

          </div>
        )}

        {template && pathTitles.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-cmuted">مسیر:</span>
            {pathTitles.map((title, index) => (
              <span key={`${title}-${index}`} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => navigatePath(index)}
                  className="min-h-9 rounded-lg border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft"
                >
                  {title}
                </button>
                <ChevronLeft size={12} className="text-cmuted" aria-hidden />
              </span>
            ))}
            {pathTitles.length === 0 && <span className="text-[11px] font-semibold text-cmuted">انتخاب نشده</span>}
          </div>
        )}
      </section>
    </>
  );
}

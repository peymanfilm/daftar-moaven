"use client";

// گام ۲ ویزارد آمار — انتخاب دسته
// (از StatisticsEntryWizard جدا شده — انتقال صرف JSX، بدون تغییر منطق)

import type { Dispatch, SetStateAction } from "react";
import { Search } from "lucide-react";
import { BackButton, ChoiceCard, EmptyState, uiCard, uiField, uiSecondary } from "@/components/shared/statistics-ui";
import type { Option } from "./statistics/wizard/meta";

export function StatisticsEntryWizardStep2({
  options,
  restart,
  optionSearch,
  setOptionSearch,
  confirmLeave,
  openNode,
  pathIds,
  navigatePath,
}: {
  options: Option[];
  restart: () => void;
  optionSearch: string;
  setOptionSearch: Dispatch<SetStateAction<string>>;
  confirmLeave: (action: () => void) => void;
  openNode: (nodeId: string, title: string) => Promise<void>;
  pathIds: string[];
  navigatePath: (index: number) => void;
}) {
  return (
    <section className={uiCard}>
      <h2 className="text-sm font-extrabold text-ctext">انتخاب دسته</h2>
      <p className="mt-1 text-[12px] font-semibold leading-6 text-cmuted">
        فقط گزینه‌های همین مرحله را می‌بینید؛ با انتخاب هر مورد به مرحلهٔ بعد می‌روید.
      </p>

      {options.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            title="گزینه‌ای نیست"
            description="این گزارش هنوز دسته‌بندی تعریف‌شده ندارد یا همهٔ دسته‌ها را طی کرده‌اید."
            action={
              <button type="button" className={uiSecondary} onClick={() => void restart()}>
                بازگشت به فهرست گزارش‌ها
              </button>
            }
          />
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          {options.length > 6 && (
            <label className="relative block">
              <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
              <input className={`${uiField} pr-10`} value={optionSearch} onChange={(event) => setOptionSearch(event.target.value)} placeholder="جست‌وجو در دسته‌ها" aria-label="جست‌وجوی دسته" />
            </label>
          )}
          {(options.length <= 6
            ? options
            : options.filter((option) => option.title.toLocaleLowerCase().includes(optionSearch.trim().toLocaleLowerCase()))
          ).map((option) => (
            <ChoiceCard
              key={option.id}
              title={option.title}
              hint={option.isLeaf ? "فرم ثبت اطلاعات" : "ادامهٔ انتخاب دسته"}
              onClick={() => confirmLeave(() => void openNode(option.id, option.title))}
            />
          ))}
          {options.length > 6 && options.filter((option) => option.title.toLocaleLowerCase().includes(optionSearch.trim().toLocaleLowerCase())).length === 0 && (
            <p className="rounded-xl border border-cborder p-3 text-sm text-cmuted">دسته‌ای با این عنوان پیدا نشد.</p>
          )}
        </div>
      )}

      <div className="mt-3">
        <BackButton
          onClick={() => {
            if (pathIds.length > 0) navigatePath(pathIds.length - 1);
            else confirmLeave(restart);
          }}
          label={pathIds.length > 0 ? "بازگشت به دستهٔ قبلی" : "بازگشت به انتخاب گزارش"}
        />
      </div>
    </section>
  );
}

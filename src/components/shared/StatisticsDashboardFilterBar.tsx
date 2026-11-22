"use client";

// نوار فیلتر داشبورد آمار (انتخاب اداره + فیلتر تاریخ مرجع) — جدا شده از StatisticsDashboard.tsx (فقط انتقال کد)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import type { Dispatch, SetStateAction } from "react";
import { Building2, CalendarDays } from "lucide-react";
import type { ComparisonRow } from "@/lib/statistics-comparison";
import { button, field, jalali } from "./statistics-dashboard-core";
import type { Report, Topic } from "./statistics-dashboard-core";

export function StatisticsDashboardFilterBar({
  units,
  unitId,
  setUnitId,
  setTopic,
  setCurrent,
  setComparison,
  load,
  activeFilter,
  filterDate,
  setFilterDate,
  busy,
  applyDateFilter,
}: {
  units: { id: string; name: string }[];
  unitId: string;
  setUnitId: Dispatch<SetStateAction<string>>;
  setTopic: Dispatch<SetStateAction<Topic | null>>;
  setCurrent: Dispatch<SetStateAction<Report | null>>;
  setComparison: Dispatch<SetStateAction<{ from: string; to: string; rows: ComparisonRow[] } | null>>;
  load: (selectedUnit?: string, asOf?: string) => Promise<void>;
  activeFilter: string;
  filterDate: string;
  setFilterDate: Dispatch<SetStateAction<string>>;
  busy: boolean;
  applyDateFilter: (clear?: boolean) => Promise<void>;
}) {
  return (
    <div className="grid gap-3 rounded-2xl border border-cborder bg-ccard p-4 sm:grid-cols-[minmax(13rem,0.85fr)_minmax(0,1.4fr)] sm:p-5">
      <label className="block text-sm font-bold text-ctext">
        <span className="mb-1.5 flex items-center gap-2"><Building2 size={15} className="text-cprimary" aria-hidden />ادارهٔ مورد بررسی</span>
        <select
          className={field}
          value={unitId}
          onChange={(event) => {
            const value = event.target.value;
            setUnitId(value);
            setTopic(null);
            setCurrent(null);
            setComparison(null);
            void load(value, activeFilter);
          }}
        >
          <option value="">انتخاب اداره</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>{unit.name}</option>
          ))}
        </select>
      </label>

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label className="block text-sm font-bold text-ctext">
          <span className="mb-1.5 flex items-center gap-2"><CalendarDays size={15} className="text-cprimary" aria-hidden />نمایش تا تاریخ مرجع</span>
          <input
            className={field}
            value={filterDate}
            onChange={(event) => setFilterDate(event.target.value)}
            placeholder="مثلاً ۱۴۰۵/۰۸/۲۴"
            aria-label="تاریخ مرجع شمسی"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-12 rounded-xl bg-cprimary px-4 text-sm font-bold text-white disabled:opacity-50" disabled={busy || !unitId} onClick={() => void applyDateFilter()}>
            اعمال فیلتر
          </button>
          {activeFilter && (
            <button type="button" className={button} disabled={busy} onClick={() => void applyDateFilter(true)}>
              پاک‌کردن
            </button>
          )}
        </div>
      </div>

      <p className="text-xs leading-5 text-cmuted sm:col-span-2">
        آخرین گزارش معتبر تا آن تاریخ نمایش داده می‌شود؛ تاریخچهٔ کامل نسخه‌ها حفظ خواهد شد.
        {activeFilter && <span className="me-1 font-bold text-cprimary"> فیلتر فعال: {jalali(activeFilter)}</span>}
      </p>
    </div>
  );
}

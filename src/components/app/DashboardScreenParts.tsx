"use client";

// اجزای صفحهٔ رویدادها — جدا شده از DashboardScreen (جابه‌جایی صرف کد)
// سرتیتر + کنترل‌های جست‌وجو/فیلتر، چیپ‌های فیلتر فعال و حالت خالی روز

import { CalendarX2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { EventFilterValue } from "./events/FilterSheet";

export function ScreenHeader({
  selectedDate,
  isToday,
  filterCount,
  setSearchOpen,
  setFilterOpen,
}: {
  selectedDate: string;
  isToday: boolean;
  filterCount: number;
  setSearchOpen: (open: boolean) => void;
  setFilterOpen: (open: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2 px-4 pt-5 sm:px-6">
      <div className="min-w-0">
        <p className="mb-1 text-xs font-bold text-cprimary">برنامه‌ریزی روزانه</p><h1 className="text-2xl font-bold leading-8 text-ctext">رویدادها</h1>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="num text-[12.5px] font-bold text-cmuted">
            {fmtJDate(selectedDate, { withWeekday: true, withYear: false })}
            {isToday ? " · امروز" : ""}
          </span>
        </div>
      </div>
      {/* جست‌وجو + فیلتر — آیکن‌های جمع‌وجور در لبهٔ هدر، بدون اشغال ارتفاع محتوا */}
      <div className="flex shrink-0 items-center gap-2" role="group" aria-label="جست‌وجو و فیلتر رویدادها">
        <button
          onClick={() => setSearchOpen(true)}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary active:scale-95 min-h-[44px] min-w-[44px]"
          aria-label="جستجوی رویدادها"
        >
          <Search size={18} aria-hidden />
        </button>
        <button
          onClick={() => setFilterOpen(true)}
          className={
            "relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-colors active:scale-95 min-h-[44px] min-w-[44px] " +
            (filterCount > 0
              ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-cprimary")
          }
          aria-label={"فیلتر پیشرفته" + (filterCount > 0 ? ` — ${filterCount} فیلتر فعال` : "")}
        >
          <SlidersHorizontal size={17} aria-hidden />
          {filterCount > 0 && (
            <span className="num absolute -top-1 -left-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-cprimary px-1 text-[10.5px] font-black text-white">
              {toFa(filterCount)}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export function FilterChips({
  filter,
  setFilter,
}: {
  filter: EventFilterValue;
  setFilter: React.Dispatch<React.SetStateAction<EventFilterValue>>;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 px-4">
      {(
        [
          { key: "type" as const, label: filter.type },
          { key: "domain" as const, label: filter.domain },
          { key: "status" as const, label: filter.status },
        ].filter((f) => f.label)
      ).map((f) => (
        <button
          key={f.key}
          onClick={() => setFilter((prev) => ({ ...prev, [f.key]: "" }))}
          className="flex cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft py-1 pl-1 pr-2.5 text-[11.5px] font-bold text-cprimary transition-all active:scale-95"
          aria-label="حذف این فیلتر"
        >
          <span className="max-w-[120px] truncate">{filterChipLabel(f.key, f.label)}</span>
          <X size={11} aria-hidden />
        </button>
      ))}
    </div>
  );
}

/** برچسب فارسی چیپ فیلتر فعال روی صفحهٔ اصلی */
function filterChipLabel(key: "type" | "domain" | "status", value: string): string {
  if (key === "type") return value;
  if (key === "domain") return value === "internal" ? "درون‌سازمانی" : "برون‌سازمانی";
  if (key === "status") return value === "scheduled" ? "تنظیم‌شده" : "انجام شد";
  return value;
}

/** حالت خالی روز — مدرن و دارای اقدام درست: ثبت رویداد یا پاک‌کردن فیلترها */
export function EmptyStateModern({
  filteredOut,
  dateLabel,
  onCreate,
  onClearFilters,
}: {
  filteredOut: boolean;
  dateLabel: string;
  onCreate: () => void;
  onClearFilters: () => void;
}) {
  return (
    <div className="card-in flex flex-col items-center gap-3 rounded-3xl border border-dashed border-cborder bg-ccard px-6 py-9 text-center">
      {/* سطح خنثی — آبی فقط برای اقدام اصلی (دکمهٔ ثبت) نگه داشته می‌شود */}
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[1.75rem] border border-cborder bg-ccard2 text-cmuted">
        <CalendarX2 size={30} strokeWidth={1.7} aria-hidden />
      </span>
      <div className="mt-1 text-[16.5px] font-extrabold text-ctext">
        {filteredOut ? "با این فیلتر رویدادی نیست" : "این روز خالی است"}
      </div>
      <p className="max-w-[280px] text-[13px] leading-6 text-cmuted">
        {filteredOut
          ? "برای این روز رویداد ثبت شده است، اما با فیلتر فعلی چیزی نمایش داده نمی‌شود."
          : `هنوز رویدادی برای ${dateLabel} ثبت نشده است؛ همین حالا برنامهٔ این روز را بچینید.`}
      </p>
      {filteredOut ? (
        <button
          onClick={onClearFilters}
          className="mt-1 flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-5 text-[14px] font-extrabold text-csoft transition-all active:scale-95"
        >
          <X size={15} aria-hidden />
          پاک‌کردن فیلترها
        </button>
      ) : (
        <button
          onClick={onCreate}
          className="mt-1 flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-cprimary px-5 text-[14px] font-extrabold text-white transition-all active:scale-95"
        >
          <Plus size={17} strokeWidth={2.5} aria-hidden />
          ثبت رویداد جدید
        </button>
      )}
    </div>
  );
}

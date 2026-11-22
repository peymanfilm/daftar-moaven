"use client";

// نوار ابزار تقویم — کلیدهای نمای روز/هفته و پیمایش هفته؛ جدا شده از CalendarTab
// به‌صورت مکانیکی (فقط جابجایی کد). state در CalendarTab می‌ماند و setterها
// با همان نام محلی قبلی به‌صورت Dispatch<SetStateAction<T>> پاس می‌شوند.

import { type Dispatch, type SetStateAction } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";

export function CalendarViewToolbar({
  view,
  setView,
  weekOffset,
  setWeekOffset,
  weekLabel,
  isToday,
  goToday,
}: {
  view: "day" | "week";
  setView: Dispatch<SetStateAction<"day" | "week">>;
  weekOffset: number;
  setWeekOffset: Dispatch<SetStateAction<number>>;
  weekLabel: string;
  isToday: boolean;
  goToday: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-4 sm:px-5">
      <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
        <button
          type="button"
          onClick={() => setView("day")}
          aria-pressed={view === "day"}
          className={
            "flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-bold transition-colors " +
            (view === "day" ? "bg-cprimary text-white" : "text-cmuted hover:text-csoft")
          }
        >
          <CalendarDays size={15} />
          روز
        </button>
        <button
          type="button"
          onClick={() => setView("week")}
          aria-pressed={view === "week"}
          className={
            "flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-bold transition-colors " +
            (view === "week" ? "bg-cprimary text-white" : "text-cmuted hover:text-csoft")
          }
        >
          <LayoutGrid size={15} />
          هفته
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w - 1)}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
          aria-label="هفتهٔ قبل"
        >
          <ChevronRight size={16} />
        </button>
        <span className="num min-w-[150px] text-center text-[13.5px] font-bold text-csoft">
          {weekLabel}
        </span>
        <button
          type="button"
          onClick={() => setWeekOffset((w) => w + 1)}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
          aria-label="هفتهٔ بعد"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          onClick={goToday}
          className={
            "ms-1 rounded-xl border px-2.5 py-1.5 text-[12.5px] font-bold transition-colors " +
            (isToday && weekOffset === 0
              ? "border-cprimary/50 bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary")
          }
        >
          امروز
        </button>
      </div>
    </div>
  );
}

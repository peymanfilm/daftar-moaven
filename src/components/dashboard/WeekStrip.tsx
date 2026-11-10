"use client";

// نوار هفتهٔ صفحهٔ رویدادها — بازطراحی مدرن اپ موبایل کارساز
//  - شبکهٔ ۷ روزه (شنبه → جمعه) با برچسب ماه و ناوبری هفته
//  - نقطه‌های رنگی رویدادهای هر روز (رنگ معنادار نوع رویداد، هم‌راستا با فهرست وب)
//  - پرش آزاد با تقویم شمسی (JalaliDatePicker) و دکمهٔ «امروز»
//  - فقط در DashboardScreen مصرف می‌شود؛ کامپوننت‌های مشترک وب/ادمین دست‌نخورده مانده‌اند
//  - زبان طراحی تخت کارساز: بدون گرادیان، بدون سایه، تاچ تارگت ≥۴۰px

import { useMemo } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { addDaysKey, J_MONTHS, J_WEEKDAYS, J_WEEKDAYS_SHORT, jalaliDow, keyToDate, parseJKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { meetingTone } from "@/lib/constants";

export function WeekStrip({
  todayKey,
  selectedDate,
  isToday,
  meetings,
  onSelect,
  onShiftWeek,
  onOpenPicker,
  onGoToday,
}: {
  todayKey: string;
  selectedDate: string;
  isToday: boolean;
  meetings: Meeting[];
  onSelect: (key: string) => void;
  onShiftWeek: (delta: 1 | -1) => void;
  onOpenPicker: () => void;
  onGoToday: () => void;
}) {
  // هفت روز هفتهٔ انتخاب‌شده — شنبه آغاز هفتهٔ شمسی است
  const days = useMemo(() => {
    const ws = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
    return Array.from({ length: 7 }, (_, i) => addDaysKey(ws, i));
  }, [selectedDate]);

  // برچسب ماه: «مهر ۱۴۰۴» یا هنگام مرز ماه‌ها «مهر – آبان ۱۴۰۴»
  const monthLabel = useMemo(() => {
    const a = parseJKey(days[0]);
    const b = parseJKey(days[6]);
    if (a.jm === b.jm) return `${J_MONTHS[a.jm - 1]} ${toFa(a.jy)}`;
    if (a.jy === b.jy) return `${J_MONTHS[a.jm - 1]} – ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
    return `${J_MONTHS[a.jm - 1]} ${toFa(a.jy)} – ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
  }, [days]);

  // نقاط رنگی رویدادهای هر روز — حداکثر ۳ نقطه برای خوانایی
  const dotsByDay = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const m of meetings) {
      const arr = map.get(m.dateKey) ?? [];
      if (arr.length < 3) arr.push(meetingTone(m.type).color);
      map.set(m.dateKey, arr);
    }
    return map;
  }, [meetings]);

  return (
    <div>
      {/* ردیف ماه + ناوبری هفته + پرش با تقویم */}
      <div className="flex items-center gap-2">
        <span className="min-w-0 truncate text-[15.5px] font-extrabold leading-5 text-ctext">{monthLabel}</span>
        {!isToday && (
          <button
            onClick={onGoToday}
            className="shrink-0 cursor-pointer rounded-full bg-cprimary-soft px-3 py-1.5 text-[12.5px] font-extrabold leading-none text-cprimary transition-transform active:scale-95 min-h-[32px]"
            aria-label="بازگشت به امروز"
          >
            امروز
          </button>
        )}
        <span className="flex-1" />
        <button
          onClick={onOpenPicker}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors active:bg-cprimary-soft active:text-cprimary min-h-[40px] min-w-[40px]"
          aria-label="انتخاب تاریخ با تقویم شمسی"
        >
          <CalendarDays size={17} aria-hidden />
        </button>
        <button
          onClick={() => onShiftWeek(-1)}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors active:bg-cprimary-soft active:text-cprimary min-h-[40px] min-w-[40px]"
          aria-label="هفتهٔ قبل"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
        <button
          onClick={() => onShiftWeek(1)}
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors active:bg-cprimary-soft active:text-cprimary min-h-[40px] min-w-[40px]"
          aria-label="هفتهٔ بعد"
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
      </div>

      {/* شبکهٔ ۷ روزه */}
      <div className="mt-2 grid grid-cols-7 gap-1">
        {days.map((key) => {
          const j = parseJKey(key);
          const dow = jalaliDow(keyToDate(key));
          const sel = key === selectedDate;
          const today = key === todayKey;
          const dots = dotsByDay.get(key) ?? [];
          return (
            <button
              key={key}
              onClick={() => onSelect(key)}
              aria-pressed={sel}
              className={
                "flex min-h-[62px] cursor-pointer flex-col items-center gap-1 rounded-2xl px-0.5 py-1.5 transition-all active:scale-95 " +
                (sel
                  ? "bg-cprimary text-white"
                  : today
                    ? "border border-cprimary/45 bg-cprimary-soft text-cprimary"
                    : dow === 6
                      ? "text-cdanger/80 hover:bg-ccard2"
                      : "text-csoft hover:bg-ccard2")
              }
              aria-label={`${J_WEEKDAYS[dow]} ${toFa(j.jd)} ${J_MONTHS[j.jm - 1]}`}
            >
              <span className={"text-[11px] font-bold leading-none " + (sel ? "text-white/85" : "")}>
                {J_WEEKDAYS_SHORT[dow]}
              </span>
              <span className={"num text-[16px] font-extrabold leading-none " + (sel || today ? "" : dow === 6 ? "" : "text-ctext")}>
                {toFa(j.jd)}
              </span>
              <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                {dots.map((c, i) => (
                  <span key={i} className="h-1 w-1 rounded-full" style={{ background: sel ? "rgba(255,255,255,0.9)" : c }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

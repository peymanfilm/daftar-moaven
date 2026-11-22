"use client";

// کاشی تاریخ روز + سنجه‌های هفته — جدا شده از CalendarTab به‌صورت مکانیکی (فقط جابجایی کد).
// state و منطق در CalendarTab می‌ماند؛ props با همان نام‌های محلی قبلی پاس داده می‌شوند.

import { CalendarCheck2, CalendarDays, CalendarRange, Clock3, Timer, Users } from "lucide-react";
import { type Meeting } from "@/lib/types";
import { jalaliDow, keyToDate, J_MONTHS, J_WEEKDAYS, type JDate } from "@/lib/jalali";
import { fmtDuration, toFa } from "@/lib/format";
import { Metric } from "../calendar/parts";

const WEEKDAY_SHORT = J_WEEKDAYS;

export function CalendarHeaderMetrics({
  isToday,
  selectedDow,
  selectedJ,
  dayMeetings,
  dayMinutes,
  weekSummary,
  goToday,
}: {
  isToday: boolean;
  selectedDow: number;
  selectedJ: JDate;
  dayMeetings: Meeting[];
  dayMinutes: number;
  weekSummary: {
    total: number;
    busiestKey: string;
    busiestCount: number;
    todayCount: number;
    ongoing: number;
  };
  goToday: () => void;
}) {
  return (
    <div className="grid gap-4 border-b border-cborder bg-cbg p-4 sm:grid-cols-[minmax(0,220px)_1fr] sm:p-5">
      <div
        className="overflow-hidden rounded-2xl border"
        style={{
          borderColor: isToday
            ? "color-mix(in srgb, var(--primary) 38%, transparent)"
            : "var(--card-border)",
          background: isToday
            ? "color-mix(in srgb, var(--primary) 9%, transparent)"
            : "var(--card-2)",
        }}
      >
        <div className="flex items-center justify-between gap-2 px-3 pt-2.5">
          <span
            className="text-[12px] font-extrabold"
            style={{ color: isToday ? "var(--primary)" : "var(--cmuted)" }}
          >
            {WEEKDAY_SHORT[selectedDow]}
          </span>
          {isToday ? (
            <span className="rounded-full bg-cprimary px-2 py-0.5 text-[11px] font-bold text-white">
              امروز
            </span>
          ) : (
            <button
              type="button"
              onClick={goToday}
              className="rounded-full border border-cborder bg-ccard px-2 py-0.5 text-[11px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              بازگشت به امروز
            </button>
          )}
        </div>
        <div className="flex items-end gap-2 px-3 pb-2.5 pt-1">
          <span className="num text-[38px] font-black leading-none text-ctext">
            {toFa(selectedJ.jd)}
          </span>
          <span className="mb-1 text-[13px] font-bold text-csoft">
            {J_MONTHS[selectedJ.jm - 1]} {toFa(selectedJ.jy)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-cborder/70 px-3 py-2">
          <span className="num flex items-center gap-1 text-[12px] font-bold text-csoft">
            <CalendarCheck2 size={12} className="text-cmuted" />
            {toFa(dayMeetings.length)} رویداد
          </span>
          <span className="num flex items-center gap-1 text-[12px] font-semibold text-cmuted">
            <Timer size={12} />
            {dayMeetings.length > 0 ? fmtDuration(dayMinutes) : "—"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="رویدادهای این هفته"
          value={toFa(weekSummary.total)}
          token="--primary"
          icon={<CalendarRange size={13} />}
          hint={weekSummary.total > 0 ? "در ۷ روز این هفته" : "هفتهٔ خالی"}
        />
        <Metric
          label="رویداد امروز"
          value={toFa(weekSummary.todayCount)}
          token="--indigo"
          icon={<CalendarDays size={13} />}
          hint={weekSummary.todayCount > 0 ? "در جریان امروز" : "امروز خالی است"}
        />
        <Metric
          label="در حال برگزاری"
          value={toFa(weekSummary.ongoing)}
          token="--success"
          icon={<Clock3 size={13} />}
          hint={weekSummary.ongoing > 0 ? "همین حالا" : "چیزی در جریان نیست"}
        />
        <Metric
          label="پرکارترین روز"
          value={
            weekSummary.busiestCount > 0
              ? WEEKDAY_SHORT[jalaliDow(keyToDate(weekSummary.busiestKey))]
              : "—"
          }
          token="--warn"
          icon={<Users size={13} />}
          hint={
            weekSummary.busiestCount > 0
              ? `${toFa(weekSummary.busiestCount)} رویداد`
              : "رویدادی ثبت نشده"
          }
        />
      </div>
    </div>
  );
}

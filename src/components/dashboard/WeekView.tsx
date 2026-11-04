"use client";

// نمای هفته: ۷ بخش روزانه با رویدادها فشرده — Material Design 3
//  ۱) گوشه‌های گرد 28px (M3 Large Container)
//  ۲) Surface Tint برای روز جاری
//  ۳) تاچ تارگت ≥44px
//  ۴) State Layer برای تعاملات

import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { jalaliDow, keyToDate, parseJKey, J_MONTHS, J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { TYPE_STYLE } from "@/lib/constants";
import { PrayerMark } from "./PrayerMark";

export function WeekView({
  byDay,
  weekDayKeys,
  todayKey,
  nowMin,
  onOpenMeeting,
  onPickDay,
}: {
  byDay: Record<string, Meeting[]>;
  weekDayKeys: string[];
  todayKey: string;
  nowMin: number;
  onOpenMeeting: (id: string) => void;
  onPickDay: (key: string) => void;
}) {
  return (
    <div className="mt-4 flex flex-col gap-3 pb-2">
      {weekDayKeys.map((k) => {
        const list = byDay[k] ?? [];
        const j = parseJKey(k);
        const wd = jalaliDow(keyToDate(k));
        const isToday = k === todayKey;
        const real = list.filter((m) => m.type !== "internal_training");
        const dayMin = real.reduce((n, m) => n + (m.end - m.start), 0);
        return (
          <div
            key={k}
            className="overflow-hidden rounded-2xl border transition-all"
            style={
              isToday
                ? {
                    borderColor: "var(--primary)",
                    background: "color-mix(in srgb, var(--primary) 5%, var(--card))",
                  }
                : { borderColor: "var(--card-border)", background: "var(--card)" }
            }
          >
            {/* هدر روز — لمس: پرش به نمای روز | M3 Touch Target ≥44px */}
            <button
              onClick={() => onPickDay(k)}
              className="flex w-full items-center gap-2.5 px-4 py-3 text-right transition-colors min-h-[52px] active:bg-cprimary-soft"
              aria-label={"نمایش روز " + J_WEEKDAYS[wd]}
            >
              <div className="flex flex-col items-start gap-0.5">
                <span className={"text-[14.5px] font-semibold " + (isToday ? "text-cprimary" : "text-ctext")}>
                  {J_WEEKDAYS[wd]}
                </span>
                <span className="num text-[13px] font-medium text-cmuted">
                  {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
                </span>
              </div>
              {isToday && (
                <span className="mr-1 flex items-center gap-1 rounded-full bg-cprimary px-2.5 py-1 text-[12px] font-semibold text-white">
                  امروز
                </span>
              )}
              <span className="flex-1" />
              {real.length > 0 ? (
                <>
                  <span className="num text-[13px] font-medium text-cmuted">
                    {toFa(real.length)} رویداد · {fmtDuration(dayMin)}
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cprimary-soft">
                    <ChevronLeft size={16} className="text-cprimary" />
                  </div>
                </>
              ) : (
                <span className="text-[13px] font-medium text-cmuted">
                  {wd === 6 ? "تعطیل" : "بدون رویداد"}
                </span>
              )}
            </button>

            {/* ردیف‌های فشردهٔ رویدادها — M3 List Items */}
            {list.length > 0 && (
              <div className="border-t border-cborder px-4 py-1.5">
                {list.map((m) => {
                  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal_deputy;
                  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
                  const past = isToday && m.end <= nowMin;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onOpenMeeting(m.id)}
                      className={
                        "flex w-full items-center gap-3 border-b border-cborder py-2.5 text-right last:border-b-0 transition-all min-h-[48px] " +
                        (past ? "opacity-50 " : "active:bg-cprimary-soft")
                      }
                    >
                      {/* زمان — M3 Typography */}
                      <div className="flex flex-col items-start gap-0.5">
                        <span className="num text-[14px] font-semibold text-ctext ltr text-right">
                          {fmtTime(m.start)}
                        </span>
                        <span className="num text-[12.5px] font-medium text-cmuted ltr text-right">
                          {fmtTime(m.end)}
                        </span>
                      </div>

                      {/* نوار رنگی — M3 Indicator */}
                      <div
                        className="h-10 w-1.5 shrink-0 rounded-full"
                        style={{ background: st.bg }}
                      />

                      {/* محتوا */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {m.type === "internal_training" && <PrayerMark size={12} />}
                          <span className="truncate text-[15px] font-medium text-ctext">{m.title}</span>
                          {ongoing && (
                            <span className="pulse-dot h-2 w-2 shrink-0 rounded-full" style={{ background: st.bg }} />
                          )}
                        </div>
                        {m.location && (
                          <div className="mt-0.5 flex items-center gap-1 text-[12.5px] font-medium text-cmuted">
                            <MapPin size={10} className="shrink-0" />
                            <span className="truncate">{m.location}</span>
                          </div>
                        )}
                      </div>

                      {/* چیپ نوع رویداد — M3 Assist Chip */}
                      <span
                        className="shrink-0 rounded-full px-2 py-1 text-[11.5px] font-medium text-white"
                        style={{ background: st.bg }}
                      >
                        {st.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {/* راهنمای پرش به روز */}
      <div className="flex items-center justify-center gap-1.5 pt-2 text-[13px] font-medium text-cmuted">
        <ChevronLeft size={14} />
        برای برنامهٔ کامل هر روز، روی عنوان روز بزنید
      </div>
    </div>
  );
}

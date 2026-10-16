"use client";

// نمای هفته: ۷ بخش روزانه با جلسات فشرده — میزکار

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
    <div className="mt-3 flex flex-col gap-2.5 pb-1">
      {weekDayKeys.map((k) => {
        const list = byDay[k] ?? [];
        const j = parseJKey(k);
        const wd = jalaliDow(keyToDate(k));
        const isToday = k === todayKey;
        const real = list.filter((m) => m.type !== "prayer");
        const dayMin = real.reduce((n, m) => n + (m.end - m.start), 0);
        return (
          <div key={k} className="bg-ccard border border-cborder overflow-hidden" style={isToday ? { borderColor: "var(--primary)" } : undefined}>
            {/* هدر روز — لمس: پرش به نمای روز */}
            <button
              onClick={() => onPickDay(k)}
              className="flex w-full items-center gap-2 px-3.5 py-2.5 text-right transition-colors"
              aria-label={"نمایش روز " + J_WEEKDAYS[wd]}
            >
              <span className={"text-[13px] font-extrabold " + (isToday ? "text-cprimary" : "text-ctext")}>{J_WEEKDAYS[wd]}</span>
              <span className="num text-[11px] font-bold text-cmuted">
                {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
              </span>
              {isToday && (
                <span className="flex items-center gap-1 rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[9.5px] font-extrabold text-cprimary">
                  <span className="pulse-dot h-1 w-1 rounded-full bg-cprimary" />
                  امروز
                </span>
              )}
              <span className="flex-1" />
              {real.length > 0 ? (
                <>
                  <span className="num text-[10.5px] font-bold text-cmuted">
                    {toFa(real.length)} جلسه · {fmtDuration(dayMin)}
                  </span>
                  <ChevronLeft size={14} className="shrink-0 text-cmuted" />
                </>
              ) : (
                <span className="text-[10.5px] font-bold text-cmuted">{wd === 6 ? "تعطیل" : "بدون جلسه"}</span>
              )}
            </button>
            {/* ردیف‌های فشردهٔ جلسات */}
            {list.length > 0 && (
              <div className="border-t border-cborder px-3.5 py-1">
                {list.map((m) => {
                  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal;
                  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
                  const past = isToday && m.end <= nowMin;
                  return (
                    <button
                      key={m.id}
                      onClick={() => onOpenMeeting(m.id)}
                      className={
                        "flex w-full items-center gap-2.5 border-b border-cborder py-2 text-right transition-opacity last:border-b-0 active:opacity-60 " +
                        (past ? "opacity-55 saturate-[.5] " : "")
                      }
                    >
                      <span className="num w-[92px] shrink-0 text-[11px] font-extrabold leading-[17px] text-ctext">
                        {fmtTime(m.start)}–{fmtTime(m.end)}
                      </span>
                      <span className="h-6 w-1 shrink-0 rounded-full" style={{ background: st.solid }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          {m.type === "prayer" && <PrayerMark size={11} />}
                          <span className="truncate text-[12.5px] font-bold leading-5 text-ctext">{m.title}</span>
                          {ongoing && <span className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: st.solid }} />}
                        </span>
                        {m.location && (
                          <span className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-cmuted">
                            <MapPin size={10} className="shrink-0" />
                            <span className="truncate">{m.location}</span>
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      {/* راهنمای پرش به روز — هم‌جهت با نشان هدر روزها (چپ = جلو در RTL) */}
      <div className="flex items-center justify-center gap-1 pt-1 text-[10.5px] font-bold text-cmuted">
        <ChevronLeft size={12} />
        برای برنامهٔ کامل هر روز، روی عنوان همان روز بزنید
      </div>
    </div>
  );
}

"use client";

// نمای هفته — فهرست روزها با رویدادهای هر روز (چیدمان موبایل)؛ جدا شده از
// CalendarTab به‌صورت مکانیکی (فقط جابجایی کد). state در CalendarTab می‌ماند.

import { type Meeting } from "@/lib/types";
import { MEETING_TYPE_LABEL } from "@/lib/types";
import { meetingTone } from "@/lib/constants";
import { parseJKey, jalaliDow, keyToDate, J_MONTHS, J_WEEKDAYS } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import type { ServerUser } from "@/lib/endpoints";

const WEEKDAY_SHORT = J_WEEKDAYS;

export function CalendarWeekView({
  weekDayKeys,
  weekByDay,
  todayKey,
  openDay,
  openMeeting,
  users,
}: {
  weekDayKeys: string[];
  weekByDay: Record<string, Meeting[]>;
  todayKey: string;
  openDay: (k: string) => void;
  openMeeting: (id: string) => void;
  users: ServerUser[];
}) {
  return (
    <>
      {/* نمای هفته — موبایل: فهرست روزها */}
      <div className="space-y-3 bg-cbg p-4 sm:p-5">
        {weekDayKeys.map((k) => {
          const list = weekByDay[k] ?? [];
          const j = parseJKey(k);
          const wd = jalaliDow(keyToDate(k));
          const isT = k === todayKey;
          return (
            <div
              key={k}
              className="overflow-hidden rounded-2xl border"
              style={{
                borderColor: isT
                  ? "color-mix(in srgb, var(--primary) 45%, transparent)"
                  : "var(--card-border)",
                background: isT ? "color-mix(in srgb, var(--primary) 6%, transparent)" : "var(--card-2)",
              }}
            >
              <button
                type="button"
                onClick={() => openDay(k)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-right"
              >
                <span className="flex items-center gap-2">
                  <span
                    className={
                      "text-[13px] font-extrabold " + (isT ? "text-cprimary" : "text-ctext")
                    }
                  >
                    {WEEKDAY_SHORT[wd]}
                  </span>
                  <span className="num text-[12px] font-semibold text-cmuted">
                    {toFa(j.jd)} {J_MONTHS[j.jm - 1]}
                  </span>
                  {isT && (
                    <span className="rounded-full bg-cprimary px-2 py-0.5 text-[11px] font-bold text-white">
                      امروز
                    </span>
                  )}
                </span>
                <span className="num text-[12px] font-bold text-cmuted">
                  {list.length > 0 ? `${toFa(list.length)} رویداد` : wd === 6 ? "تعطیل" : "بدون رویداد"}
                </span>
              </button>
              {list.length > 0 && (
                <div className="space-y-2 border-t border-cborder p-3">
                  {list.map((m) => {
                    const t = meetingTone(m.type);
                    return (
                      /* ردیف رویداد موبایل — ساعت | نوار رنگ | عنوان تک‌خطی | چیپ نوع */
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => openMeeting(m.id)}
                        className="flex min-h-14 w-full flex-wrap items-center gap-2 rounded-xl border border-cborder bg-ccard p-3 text-right transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary"
                      >
                        <span className="num w-10 shrink-0 text-[12.5px] font-bold text-csoft">
                          {fmtTime(m.start)}
                        </span>
                        <span
                          className="h-6 w-1 shrink-0 rounded-full"
                          style={{ background: t.color }}
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 break-words text-sm font-bold leading-6 text-ctext [overflow-wrap:anywhere]" title={m.title}>
                          {m.title}
                        </span>
                        {m.participants.length > 0 && <span className="flex items-center" aria-label={`${toFa(m.participants.length)} شرکت‌کننده`}>{m.participants.slice(0, 4).map((participant, index) => { const person = users.find((user) => user.id === participant.personId); return <span key={participant.personId} title={person?.name ?? "شرکت‌کننده"} style={{ marginInlineStart: index ? -7 : 0 }}><Avatar name={person?.name ?? "؟"} color={person?.color ?? "var(--muted)"} src={person?.photo ?? undefined} size={28} ring="var(--card)" /></span>; })}</span>}
                        <span
                          className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold"
                          style={{ background: t.soft, color: t.color }}
                        >
                          {MEETING_TYPE_LABEL[m.type]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

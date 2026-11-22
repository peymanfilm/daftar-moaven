"use client";

// نمای روز — سرفصل روز، حالت خالی و فهرست برنامهٔ روز؛ جدا شده از CalendarTab
// به‌صورت مکانیکی (فقط جابجایی کد). state در CalendarTab می‌ماند و setterها
// با همان نام محلی قبلی به‌صورت Dispatch<SetStateAction<T>> پاس می‌شوند.

import { CalendarDays, Clock3 } from "lucide-react";
import { type Dispatch, type SetStateAction } from "react";
import { type Meeting } from "@/lib/types";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { EmptyDay } from "@/components/dashboard/EmptyDay";
import type { ServerUser } from "@/lib/endpoints";
import { CalendarDayEventCard } from "./CalendarDayEventCard";

export function CalendarDayView({
  isToday,
  selectedDate,
  nextMeeting,
  dayMeetings,
  dayMinutes,
  scoped,
  setFormOpen,
  nowMin,
  openMeeting,
  users,
}: {
  isToday: boolean;
  selectedDate: string;
  nextMeeting: Meeting | null;
  dayMeetings: Meeting[];
  dayMinutes: number;
  scoped: Meeting[];
  setFormOpen: Dispatch<SetStateAction<boolean>>;
  nowMin: number;
  openMeeting: (id: string) => void;
  users: ServerUser[];
}) {
  return (
    <div className="p-4 sm:p-5">
      {/* سرفصل روز */}
      <div
        className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5"
        style={{
          borderColor: isToday
            ? "color-mix(in srgb, var(--primary) 38%, transparent)"
            : "var(--card-border)",
          background: isToday ? "color-mix(in srgb, var(--primary) 8%, transparent)" : "var(--card-2)",
        }}
      >
        <div className="flex items-center gap-2">
          <CalendarDays size={16} className={isToday ? "text-cprimary" : "text-csoft"} />
          <span className="text-[14.5px] font-bold text-ctext">
            {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
          </span>
          {isToday && (
            <span className="rounded-full bg-cprimary px-2.5 py-0.5 text-[12px] font-bold text-white">
              امروز
            </span>
          )}
        </div>
        {nextMeeting && (
          <span className="flex items-center gap-1.5 text-[12px] font-semibold text-cmuted">
            <Clock3 size={12} />
            رویداد بعدی:
            <span className="num font-bold text-csoft">{fmtTime(nextMeeting.start)}</span>
            <span className="max-w-[180px] truncate font-bold text-csoft">{nextMeeting.title}</span>
          </span>
        )}
      </div>

      {dayMeetings.length === 0 ? (
        <EmptyDay
          filteredOut={scoped.some((m) => m.dateKey === selectedDate)}
          dateLabel={fmtJDate(selectedDate, { withWeekday: true, withYear: false })}
          onCreate={() => setFormOpen(true)}
        />
      ) : (
        <div className="space-y-2">
          <div className="mb-1 flex items-baseline justify-between">
            <h3 className="text-[14.5px] font-extrabold text-ctext">برنامهٔ روز</h3>
            <span className="num text-[12.5px] font-bold text-cmuted">
              {toFa(dayMeetings.length)} رویداد · {fmtDuration(dayMinutes)}
            </span>
          </div>

          {dayMeetings.map((m) => (
            <CalendarDayEventCard
              key={m.id}
              m={m}
              isToday={isToday}
              nowMin={nowMin}
              openMeeting={openMeeting}
              users={users}
            />
          ))}
        </div>
      )}
    </div>
  );
}

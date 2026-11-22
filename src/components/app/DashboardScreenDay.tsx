"use client";

// رندر برنامهٔ یک روز — جدا شده از DashboardScreen (جابه‌جایی صرف کد)
// نسخهٔ کامپوننت‌شدهٔ callback رندر روز: فیلتر/مرتب‌سازی رویدادها + خط زمانی روز

import { Clock } from "lucide-react";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { fmtJDate } from "@/lib/jalali";
import { fmtDuration, toFa } from "@/lib/format";
import type { Meeting } from "@/lib/types";
import type { EventFilterValue } from "./events/FilterSheet";
import { categoryOf } from "./create-meeting/config";
import { EmptyStateModern } from "./DashboardScreenParts";

export function DayContent({
  dateKey,
  meetings,
  filter,
  filterCount,
  clearFilters,
  todayKey,
  nowMin,
  settings,
  onOpenMeeting,
  onCreate,
  onEditMeeting,
  setMembersOf,
}: {
  dateKey: string;
  meetings: Meeting[];
  filter: EventFilterValue;
  filterCount: number;
  clearFilters: () => void;
  todayKey: string;
  nowMin: number;
  settings: { workStart: number; workEnd: number };
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onEditMeeting: (id: string) => void;
  setMembersOf: (m: Meeting | null) => void;
}) {
  const list = meetings
    .filter((m) => m.dateKey === dateKey)
    .filter((m) => (filter.type ? categoryOf(m.type) === filter.type : true))
    .filter((m) =>
      filter.domain === "internal"
        ? !m.type.startsWith("external")
        : filter.domain === "external"
          ? m.type.startsWith("external")
          : true,
    )
    .filter((m) => (filter.status ? (m.status ?? "scheduled") === filter.status : true))
    .sort((a, b) => a.start - b.start);
  const isThisToday = dateKey === todayKey;
  if (list.length === 0) {
    return (
      <EmptyStateModern
        filteredOut={filterCount > 0}
        dateLabel={fmtJDate(dateKey, { withYear: false, withWeekday: true })}
        onCreate={onCreate}
        onClearFilters={clearFilters}
      />
    );
  }
  // جمع مدت رویدادهای روز — نمای کلی برنامه در یک نگاه
  const totalMin = list.reduce((n, m) => n + (m.end - m.start), 0);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div><p className="num text-xs text-cmuted">{fmtJDate(dateKey, { withWeekday: true, withYear: false })}</p><h2 className="mt-1 text-lg font-bold text-ctext">برنامهٔ روز</h2></div>
        <div className="flex items-center gap-2">
          {totalMin > 0 && (
            <span className="num flex items-center gap-1 rounded-full bg-ccard2 px-2.5 py-1 text-[11.5px] font-extrabold text-cmuted">
              <Clock size={11} aria-hidden />
              {fmtDuration(totalMin)}
            </span>
          )}
          <span className="num text-[12.5px] font-bold text-cmuted">{toFa(list.length)} رویداد</span>
        </div>
      </div>
      <TimelineView
        meetings={list}
        isToday={isThisToday}
        nowMin={nowMin}
        workStart={settings.workStart}
        workEnd={settings.workEnd}
        onOpenMeeting={onOpenMeeting}
        onShowMembers={setMembersOf}
        onEditMeeting={(m) => onEditMeeting(m.id)}
      />
    </>
  );
}

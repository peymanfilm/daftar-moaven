"use client";

// صفحه ۲: میزکار و تقویم اجرایی معاونت — بازطراحی Material Design 3
//  ۱) گوشه‌های گرد M3 (28px کانتینر، 16px المان‌ها)
//  ۲) Surface Tint برای elevation (بدون سایه)
//  ۳) تاچ تارگت ≥44px
//  ۴) State Layer برای تعاملات
//  ۵) Spacing مبتنی بر 4dp

import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting } from "@/lib/types";
import {
  addDaysKey,
  dateToKey,
  diffDaysKeys,
  fmtJDate,
  jalaliDow,
  keyToDate,
  parseJKey,
  J_MONTHS,
  J_WEEKDAYS,
} from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { DayChips } from "@/components/dashboard/DayChips";

import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { WeekView } from "@/components/dashboard/WeekView";
import { MemberSheet } from "@/components/dashboard/MeetingCard";
import { DirectorsScreen } from "./DirectorsScreen";

export function DashboardScreen({
  onOpenMeeting,
  onCreate,
  onSettings,
}: {
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onSettings: () => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const settings = useApp((s) => s.settings);
  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [pickDate, setPickDate] = useState(false);
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [view, setView] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showDirectors, setShowDirectors] = useState(false);

  const now = useLiveDate(REFRESH_INTERVAL_NORMAL);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  // ---------- نمای هفته: محاسبهٔ هفتهٔ جلالی ----------
  const todayWeekStart = useMemo(() => addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey))), [todayKey]);
  const weekStartKey = useMemo(() => addDaysKey(todayWeekStart, weekOffset * 7), [todayWeekStart, weekOffset]);
  const weekDayKeys = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i)), [weekStartKey]);

  // جلسات هر روز هفته
  const weekByDay = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const k of weekDayKeys) map[k] = [];
    for (const m of meetings) {
      if (map[m.dateKey]) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [meetings, weekDayKeys]);

  // نمای روز: جلسات همان تاریخ از کل داده‌ها (نه فقط روزهای هفتهٔ جاری)
  // نکته: پیش‌تر dayMeetings از نقشهٔ هفته خوانده می‌شد و اگر تاریخ انتخاب‌شده
  // در هفتهٔ جاری نبود (مثلاً «پس‌فردا» که به هفتهٔ بعد می‌افتد) خالی نمایش می‌داد.
  const dayMeetings = useMemo(
    () => meetings.filter((m) => m.dateKey === selectedDate).sort((a, b) => a.start - b.start),
    [meetings, selectedDate],
  );

  return (
    <div className="flex h-full flex-col bg-cbg">
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-4">

        {/* کارت دسترسی سریع به مدیران کل — M3 Surface Tone */}
        <button
          onClick={() => setShowDirectors(true)}
          className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-all active:scale-[0.985] min-h-[56px]"
          aria-label="ورود به صفحه مدیران کل"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cprimary-soft">
            <Users size={18} className="text-cprimary" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[13px] font-semibold text-ctext">مدیران کل</span>
            <span className="block text-[10.5px] font-medium text-cmuted">
              فیلتر تفکیک‌شده جلسات هر مدیرکل
            </span>
          </div>
          <ChevronLeft size={18} className="shrink-0 text-cmuted" aria-hidden />
        </button>

        {/*-toggle نمای روز / هفته — M3 Segmented Button */}
        <div className="mb-4 flex items-stretch gap-0 rounded-full border border-cborder bg-ccard p-1">
          <button
            onClick={() => setView("day")}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[12px] font-medium transition-all min-h-[44px] ${
              view === "day"
                ? "bg-cprimary text-white"
                : "text-csoft hover:text-ctext active:bg-cprimary-soft"
            }`}
            aria-label="نمای روز"
            aria-pressed={view === "day"}
          >
            <Calendar size={16} />
            روز
          </button>
          <button
            onClick={() => setView("week")}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[12px] font-medium transition-all min-h-[44px] ${
              view === "week"
                ? "bg-cprimary text-white"
                : "text-csoft hover:text-ctext active:bg-cprimary-soft"
            }`}
            aria-label="نمای هفته"
            aria-pressed={view === "week"}
          >
            <LayoutGrid size={16} />
            هفته
          </button>
        </div>

        {/* نوار روزها — M3 Chips */}
        <DayChips
          todayKey={todayKey}
          selectedDate={selectedDate}
          onSelect={(k) => {
            setSelectedDate(k);
            setView("day");
          }}
        />

        {/* تاریخ روز — M3 Card با Surface Tint */}
        <div className="mt-4 flex items-center justify-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-4 py-3 min-h-[52px]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cprimary-soft">
            <CalendarDays size={18} className="text-cprimary" />
          </div>
          <span className="text-[13px] font-medium text-ctext text-center">
            {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
          </span>
          {isToday && (
            <span className="rounded-full bg-cprimary px-2.5 py-1 text-[10.5px] font-semibold text-white">
              امروز
            </span>
          )}
        </div>

        {/* محتوا: خط زمانی روز یا بخش‌های هفته */}
        {view === "week" ? (
          <WeekView
            byDay={weekByDay}
            weekDayKeys={weekDayKeys}
            todayKey={todayKey}
            nowMin={nowMin}
            onOpenMeeting={onOpenMeeting}
            onPickDay={(k) => {
              setSelectedDate(k);
              setView("day");
            }}
          />
        ) : dayMeetings.length === 0 ? (
          <EmptyDay
            filteredOut={false}
            dateLabel={fmtJDate(selectedDate, { withYear: false, withWeekday: true })}
            onCreate={onCreate}
          />
        ) : (
          <>
            <div className="mb-3 mt-5 flex items-baseline justify-between">
              <h2 className="text-[14px] font-semibold text-ctext">برنامهٔ روز</h2>
              <span className="num text-[11.5px] font-medium text-cmuted">{toFa(dayMeetings.length)} جلسه</span>
            </div>
            <TimelineView
              meetings={dayMeetings}
              isToday={isToday}
              nowMin={nowMin}
              workStart={settings.workStart}
              workEnd={settings.workEnd}
              onOpenMeeting={onOpenMeeting}
              onShowMembers={setMembersOf}
            />
          </>
        )}
      </div>

      {/* دکمه شناور افزودن جلسه — M3 FAB با Surface Tone */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-all active:scale-90 min-h-[56px] min-w-[56px]"
        aria-label="ثبت رویداد جديد"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={selectedDate} onChange={setSelectedDate} />

      {/* جستجوی سراسری جلسات */}
      <SearchScreen
        open={searchOpen}
        meetings={meetings}
        todayKey={todayKey}
        onClose={() => setSearchOpen(false)}
        onOpenMeeting={onOpenMeeting}
      />

      {/* شیت اعضای جلسه */}
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />

      {/* صفحه مدیران کل */}
      {showDirectors && (
        <div className="absolute inset-0 z-50 bg-cbg">
          <DirectorsScreen onBack={() => setShowDirectors(false)} />
        </div>
      )}
    </div>
  );
}

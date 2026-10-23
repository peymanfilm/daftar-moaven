"use client";

// صفحه ۲: میزکار و تقویم اجرایی معاونت — بازطراحی‌شده
//  ۱) بدون glass-card و backdrop-filter — کارت‌های تخت ساده با border
//  ۲) ساختار خلوت و خوانا: هدر → روزها → فیلتر → آمار → محتوا
//  ۳) خط زمانی تمیز با rail یکدست و spacing منظم
//  ۴) نوار آمار فشرده و افقی
//  ۵) همه ساعت‌ها یک سایز/وزن (AXIS_TIME_CLASS)
//  (اجزای نمایشی در src/components/dashboard/ جدا شده‌اند)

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

  const [now, setNow] = useState(() => new Date());
  const [pickDate, setPickDate] = useState(false);
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [view, setView] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0); // ۰ = هفتهٔ جاری
  const [searchOpen, setSearchOpen] = useState(false);
  const [showDirectors, setShowDirectors] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  // ---------- نمای هفته: محاسبهٔ هفتهٔ جلالی (شنبه تا جمعه) ----------
  const todayWeekStart = useMemo(() => addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey))), [todayKey]);
  const weekStartKey = useMemo(() => addDaysKey(todayWeekStart, weekOffset * 7), [todayWeekStart, weekOffset]);
  const weekDayKeys = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i)), [weekStartKey]);

  // جلسات هر روز هفته با فیلتر فعلی
  const weekByDay = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const k of weekDayKeys) map[k] = [];
    for (const m of meetings) {
      if (map[m.dateKey]) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [meetings, weekDayKeys]);

  const dayMeetings = weekByDay[selectedDate] || [];
  const dayAll = meetings.filter((m) => m.dateKey === selectedDate);

  return (
    // الگوی اسکرول صفحه‌ها: ارتفاع کامل + اسکرول داخلی — چون کانتینر تب‌ها overflow-hidden دارد،
    // بدون این الگو محتوای بلندتر از صفحه در موبایل کلیپ می‌شود و اسکرول لمسی کار نمی‌کند
    <div className="flex h-full flex-col bg-cbg">
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-4">
        {/* کارت دسترسی سریع به مدیران کل */}
        <button
          onClick={() => setShowDirectors(true)}
          className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-cborder bg-ccard px-4 py-3 text-right transition-transform active:scale-[0.98]"
          aria-label="ورود به صفحه مدیران کل"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-cprimary/10">
            <Users size={16} className="text-cprimary" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[12.5px] font-extrabold text-ctext">مدیران کل</span>
            <span className="block text-[10px] font-bold text-cmuted">
              فیلتر تفکیک‌شده جلسات هر مدیرکل
            </span>
          </div>
          <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
        </button>

        {/*-toggle نمای روز / هفته */}
        <div className="mb-3 flex items-center gap-1.5 rounded-xl border border-cborder bg-ccard">
          <button
            onClick={() => setView("day")}
            className={`flex h-9 items-center justify-center rounded-lg px-2.5 text-[10px] font-bold transition-colors ${view === "day" ? "bg-cprimary text-white" : "text-cmuted"}`}
            aria-label="نمای روز"
          >
            <Calendar size={12} className="mr-1" />
            روز
          </button>
          <button
            onClick={() => setView("week")}
            className={`flex h-9 items-center justify-center rounded-lg px-2.5 text-[10px] font-bold transition-colors ${view === "week" ? "bg-cprimary text-white" : "text-cmuted"}`}
            aria-label="نمای هفته"
          >
            <LayoutGrid size={12} className="mr-1" />
            هفته
          </button>
        </div>

        {/* نوار آینده — روزهای coming soon */}
        <DayChips
          todayKey={todayKey}
          selectedDate={selectedDate}
          onSelect={(k) => {
            setSelectedDate(k);
            setView("day");
          }}
        />



        {/* تاریخ روز — باریک و زیبا، دقیقاً بالای تایم لاین، متن وسط‌چین */}
        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard/50 px-3 py-2">
          <CalendarDays size={14} className="shrink-0 text-cmuted" />
          <span className="text-[12.5px] font-medium text-ctext text-center">
            {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
          </span>
          {isToday && (
            <span className="text-[10px] font-bold text-cprimary bg-cprimary/10 rounded-full px-2 py-0.5">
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
            filteredOut={dayAll.length > 0}
            dateLabel={fmtJDate(selectedDate, { withYear: false, withWeekday: true })}
            onCreate={onCreate}
          />
        ) : (
          <>
            <div className="mb-2 mt-4 flex items-baseline justify-between">
              <h2 className="text-[13px] font-extrabold text-ctext">برنامهٔ روز</h2>
              <span className="num text-[11px] font-bold text-cmuted">{toFa(dayMeetings.length)} جلسه</span>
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

      {/* دکمه شناور افزودن جلسه — تخت، بدون سایه (بیرون ناحیه اسکرول تا با محتوا جابه‌جا نشود) */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-cprimary text-white transition-transform active:scale-90"
        aria-label="ثبت جلسه جدید"
      >
        <Plus size={26} strokeWidth={2.4} />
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

      {/* شیت اعضای جلسه — با لمس علامت + روی کارت */}
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />

      {/* صفحه مدیران کل — لایه کامل صفحه (overlay) */}
      {showDirectors && (
        <div className="absolute inset-0 z-50 bg-cbg">
          <DirectorsScreen onBack={() => setShowDirectors(false)} />
        </div>
      )}
    </div>
  );
}

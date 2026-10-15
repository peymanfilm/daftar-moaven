"use client";

// صفحه ۲: میزکار و تقویم اجرایی معاونت — نسخهٔ Flat (بدون گرادیان، بدون سایه)
// اصول این بازطراحی بر اساس بازخورد کاربر:
//  ۱) هیچ گرادیانی در کارت‌ها — رنگ تختِ سازمانی به‌صورت «نوار باریک کنار کارت + چیپ نوع»
//  ۲) هیچ سایه‌ای روی دکمه‌ها و عناصر صفحه — تأکید فقط با رنگ و حاشیه
//  ۳) عنوان جلسات با کنتراست بالا: متن تیره روی کارت روشن (در تم تیره برعکس)
//  ۴) گپ‌های آزاد: بلوک سبزِ خط‌چین با «بازهٔ ساعتی درشت» → در یک نگاه مشخص است
//  ۵) همهٔ ساعت‌های محور دقیقاً یک سایز/یک وزن/یک ارتفاع خط (حتی «الان» و انتهای روز)
//  ۶) چیدمان خلوت: نوار روز → فیلتر → سوییچ روز/هفته → نوار خلاصهٔ تک‌ردیفی → خط زمانی
// (اجزای نمایشی در src/components/dashboard/ جدا شده‌اند — این فایل فقط هماهنگ‌کننده است)

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Settings,
  ClipboardList,
} from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting } from "@/lib/types";
import type { Assignment } from "@/lib/types";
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
import { deadlineChipClass, deadlineInfo } from "@/components/assignments/ActivePane";
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { DayChips } from "@/components/dashboard/DayChips";
import { FilterBar, type Filter } from "@/components/dashboard/FilterBar";
import { Stat } from "@/components/dashboard/Stat";
import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { WeekView } from "@/components/dashboard/WeekView";
import { MemberSheet } from "@/components/dashboard/MeetingCard";

export function DashboardScreen({
  onOpenMeeting,
  onCreate,
  onSettings,
  onOpenAssignments,
}: {
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onSettings: () => void;
  onOpenAssignments: () => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const settings = useApp((s) => s.settings);
  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [filter, setFilter] = useState<Filter>("boss");
  const [now, setNow] = useState(() => new Date());
  const [pickDate, setPickDate] = useState(false);
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [view, setView] = useState<"day" | "week">("day");
  const [weekOffset, setWeekOffset] = useState(0); // ۰ = هفتهٔ جاری
  const [searchOpen, setSearchOpen] = useState(false);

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
      if (map[m.dateKey] && (filter === "all" || m.owners.includes(filter))) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [meetings, weekDayKeys, filter]);

  // آمار هفته (بدون نماز، هماهنگ با خلاصهٔ روز)
  const weekStats = useMemo(() => {
    const real = Object.values(weekByDay).flat().filter((m) => m.type !== "prayer");
    const totalMin = real.reduce((n, m) => n + (m.end - m.start), 0);
    let busiest: string | null = null;
    let best = -1;
    for (const k of weekDayKeys) {
      const mins = (weekByDay[k] ?? [])
        .filter((m) => m.type !== "prayer")
        .reduce((n, m) => n + (m.end - m.start), 0);
      if (mins > best) {
        best = mins;
        busiest = k;
      }
    }
    return { count: real.length, totalMin, busiest: best > 0 ? busiest : null };
  }, [weekByDay, weekDayKeys]);

  // عنوان بازهٔ هفته، مثال: «۲۵ مهر تا ۱ آبان ۱۴۰۴»
  const weekTitle = useMemo(() => {
    const s = parseJKey(weekStartKey);
    const e = parseJKey(addDaysKey(weekStartKey, 6));
    const tail = ` ${toFa(e.jy)}`;
    if (s.jy !== e.jy) return `${toFa(s.jd)} ${J_MONTHS[s.jm - 1]} ${toFa(s.jy)} تا ${toFa(e.jd)} ${J_MONTHS[e.jm - 1]}${tail}`;
    if (s.jm !== e.jm) return `${toFa(s.jd)} ${J_MONTHS[s.jm - 1]} تا ${toFa(e.jd)} ${J_MONTHS[e.jm - 1]}${tail}`;
    return `${toFa(s.jd)} تا ${toFa(e.jd)} ${J_MONTHS[s.jm - 1]}${tail}`;
  }, [weekStartKey]);

  // سوییچ نمای روز/هفته — هنگام ورود به هفته، هفتهٔ روز انتخاب‌شده نمایش داده شود
  const selectView = (v: "day" | "week") => {
    if (v === "week") {
      const targetWeek = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
      setWeekOffset(Math.round(diffDaysKeys(targetWeek, todayWeekStart) / 7));
    }
    setView(v);
  };

  const dayAll = useMemo(() => meetings.filter((m) => m.dateKey === selectedDate), [meetings, selectedDate]);

  const dayMeetings = useMemo(
    () => dayAll.filter((m) => filter === "all" || m.owners.includes(filter)).sort((a, b) => a.start - b.start),
    [dayAll, filter],
  );

  // خلاصهٔ تک‌ردیفی: تعداد، اولین جلسه، بعدی (امروز) یا آخرین (سایر روزها)
  const summary = useMemo(() => {
    const real = dayMeetings.filter((m) => m.type !== "prayer");
    const first = real[0];
    const last = real[real.length - 1];
    const next = isToday ? real.find((m) => m.end > nowMin) : undefined;
    return {
      count: real.length,
      first: first?.start,
      next: isToday ? next?.start : last?.end,
    };
  }, [dayMeetings, nowMin, isToday]);

  // برترین تکالیف زنده (اول تاخیردار) برای میان‌بر «تکالیف و مصوبات»
  const assignments = useApp((s) => s.assignments);
  const liveAssignments = useMemo(
    () => assignments.filter((a: Assignment) => a.status !== "archived"),
    [assignments],
  );
  const briefAssignments = useMemo(() => {
    const over = (a: Assignment) =>
      diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
      (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
    return [...liveAssignments].sort((a, b) => over(a) - over(b)).slice(0, 3);
  }, [liveAssignments, now]);

  return (
    <div className="flex h-full flex-col">
      {/* هدر ساده — بدون هاله و گرادیان */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <button
          onClick={onSettings}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="تنظیمات"
        >
          <Settings size={19} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[15px] font-extrabold">میزکار و تقویم اجرایی معاونت</h1>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="جستجوی جلسات"
          >
            <Search size={19} />
          </button>
          <button
            onClick={() => setPickDate(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="انتخاب تاریخ"
          >
            <CalendarDays size={19} />
          </button>
        </div>
      </header>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-1">
        {/* نوار روزها — دو خطی، قابل کشیدن با دست */}
        <DayChips todayKey={todayKey} selectedDate={selectedDate} onSelect={setSelectedDate} />

        {/* فیلتر تقویم — چیپ‌های متنی ساده */}
        <FilterBar value={filter} onChange={setFilter} />

        {/* سوییچ نمای روز/هفته + عنوان بازهٔ هفته */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex rounded-xl border border-cborder bg-ccard2 p-0.5" role="tablist" aria-label="نوع نمایش تقویم">
            {(["day", "week"] as const).map((v) => (
              <button
                key={v}
                role="tab"
                aria-selected={view === v}
                onClick={() => selectView(v)}
                className={
                  "rounded-[10px] px-4 py-1.5 text-[12px] font-extrabold transition-all active:scale-95 " +
                  (view === v ? "bg-cprimary text-white" : "text-csoft")
                }
              >
                {v === "day" ? "روز" : "هفته"}
              </button>
            ))}
          </div>
          {view === "week" && <span className="num truncate text-[11px] font-bold text-cmuted">{weekTitle}</span>}
        </div>

        {/* ناوبری هفته — فقط در نمای هفته */}
        {view === "week" && (
          <div className="mt-2.5 flex items-center justify-between">
            <button
              onClick={() => setWeekOffset((o) => o - 1)}
              className="flex items-center gap-0.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold text-csoft transition-all active:scale-95"
            >
              <ChevronRight size={14} />
              هفتهٔ قبل
            </button>
            <button
              onClick={() => setWeekOffset(0)}
              disabled={weekOffset === 0}
              className={
                "rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold transition-all active:scale-95 " +
                (weekOffset === 0 ? "text-cmuted opacity-40" : "text-cprimary")
              }
            >
              این هفته
            </button>
            <button
              onClick={() => setWeekOffset((o) => o + 1)}
              className="flex items-center gap-0.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[11.5px] font-bold text-csoft transition-all active:scale-95"
            >
              هفتهٔ بعد
              <ChevronLeft size={14} />
            </button>
          </div>
        )}

        {/* خلاصهٔ در یک نگاه — در روز: آمار روز؛ در هفته: آمار کل هفته */}
        {view === "day" ? (
          <div className="glass-card mt-3 grid grid-cols-3 overflow-hidden">
            <Stat value={toFa(summary.count)} label="تعداد جلسات" className="border-e border-cborder" />
            <Stat
              value={summary.first !== undefined ? fmtTime(summary.first) : "—"}
              label="اولین جلسه"
              className="border-e border-cborder"
            />
            <Stat
              value={summary.next !== undefined ? fmtTime(summary.next) : "—"}
              label={isToday ? "جلسه بعدی" : "آخرین جلسه"}
              tone="var(--primary)"
              pulse={isToday && summary.next !== undefined}
            />
          </div>
        ) : (
          <div className="glass-card mt-3 grid grid-cols-3 overflow-hidden">
            <Stat value={toFa(weekStats.count)} label="جلسات هفته" className="border-e border-cborder" />
            <Stat value={fmtDuration(weekStats.totalMin)} label="مجموع زمان" className="border-e border-cborder" />
            <Stat
              value={weekStats.busiest ? J_WEEKDAYS[jalaliDow(keyToDate(weekStats.busiest))] : "—"}
              label="پرکارترین روز"
              tone="var(--primary)"
            />
          </div>
        )}

        {/* تکالیف و مصوبات — میان‌بر کارتابل تکالیف (برترین تکالیف زنده، اول تاخیردار) */}
        {briefAssignments.length > 0 && (
          <div className="glass-card mt-3 px-4 py-3.5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[13px] font-extrabold text-ctext">
                <ClipboardList size={15} className="text-cprimary" />
                تکالیف و مصوبات
              </h2>
              <span className="num text-[11px] font-bold text-cmuted">{toFa(liveAssignments.length)} فعال</span>
            </div>
            <div>
              {briefAssignments.map((a) => {
                const dli = deadlineInfo(a, now);
                return (
                  <div key={a.id} className="flex items-center gap-2 border-b border-cborder/50 py-1.5 last:border-b-0">
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold">{a.title}</span>
                    <span
                      className={"num shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold " + deadlineChipClass(dli.tone)}
                    >
                      {dli.text}
                    </span>
                  </div>
                );
              })}
            </div>
            <button
              onClick={onOpenAssignments}
              className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl bg-cprimary-soft py-2 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
            >
              مشاهده کارتابل تکالیف
              <ChevronLeft size={14} aria-hidden />
            </button>
          </div>
        )}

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

      {/* دکمه شناور افزودن جلسه — تخت، بدون سایه */}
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
    </div>
  );
}

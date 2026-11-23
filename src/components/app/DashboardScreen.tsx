"use client";

// صفحهٔ رویدادها (تقویم) — بازطراحی مدرن اپ موبایل کارساز
//  - هدر سرتیتر سبک | کنترل‌های جست‌وجو/فیلتر در خوشهٔ شناور کنار دکمهٔ ثبت (نه بالای صفحه)
//  - نوار هفتهٔ چسبان با نقطه‌های رویداد + پرش با تقویم شمسی + کشیدن افقی = تعویض هفته
//  - کارت‌های رنگ‌بندی‌شدهٔ رویداد در خط زمانی | کشیدن انگشت: راست = روز بعد، چپ = روز قبل (RTL)
//  - FAB فشردهٔ «رویداد جدید» — واضح و در دسترس، بدون مزاحمت برای محتوا و نوار پایین
//  - فیلترها در Bottom Sheet حرفه‌ای با دکمه‌های همیشه‌در‌دسترس (components/app/events/FilterSheet)
//  - بخش «مدیران کل» به خانهٔ برنامه و مسیر URL `?page=directors` منتقل شد
//  - فقط اپ موبایل؛ کامپوننت‌های مشترک وب/ادمین دست‌نخورده مانده‌اند
//  - state و کنش‌های کشیدن افقی (تعویض روز) به هم‌سایهٔ DashboardScreenSwipe منتقل شده‌اند

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting } from "@/lib/types";
import { addDaysKey, addMonthsKey, fmtJDate, jalaliDow, keyToDate, parseJKey, J_MONTHS } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { useLiveDate } from "@/hooks/use-live-date";
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { categoryOf } from "./create-meeting/config";
import { FilterSheet, countActiveFilters, type EventFilterValue } from "./events/FilterSheet";

import { MeetingCard, MemberSheet } from "@/components/dashboard/MeetingCard";
import { WeekStrip } from "@/components/dashboard/WeekStrip";
import { EmptyStateModern, FilterChips, ScreenHeader } from "./DashboardScreenParts";
import { DayContent } from "./DashboardScreenDay";
import { ANIM_DURATION, ANIM_EASING, useDaySwipe } from "./DashboardScreenSwipe";

export function DashboardScreen({
  onOpenMeeting,
  onCreate,
  onEditMeeting,
  onOpenDirectors,
}: {
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onEditMeeting: (id: string) => void;
  onOpenDirectors: () => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const settings = useApp((s) => s.settings);
  const [selectedDate, setSelectedDate] = useState(() => dayKeyInTz(new Date()));
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  // پرش آزاد با تقویم شمسی + انیمیشن ورود محتوا هنگام انتخاب روز (خارج از کشیدن انگشت)
  const [pickOpen, setPickOpen] = useState(false);
  const [enterFx, setEnterFx] = useState(true);

  // فیلتر پیشرفته (نوع، دامنه، وضعیت) — Bottom Sheet با حالت پیش‌نویس
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<EventFilterValue>({ type: "", domain: "", status: "" });
  const filterCount = countActiveFilters(filter);

  const clearFilters = useCallback(() => {
    setFilter({ type: "", domain: "", status: "" });
  }, []);

  const contentRef = useRef<HTMLDivElement>(null);

  // state و کنش‌های pointer — جدا شده به DashboardScreenSwipe (فقط جابجایی کد)؛
  // راست = روز بعد، چپ = روز قبل (هم‌راستا با چیدمان RTL روزها)
  const {
    dragOffset, previewDate, previewOffset, isAnimating, selectedDateRef,
    handlePointerDown, handlePointerMove, handlePointerUp, handlePointerCancel,
  } = useDaySwipe({ selectedDate, setSelectedDate, setEnterFx, contentRef });

  // عرض محتوا — اندازه‌گیری در state نگه داشته می‌شود، نه خواندن ref در رندر
  const [, setContentW] = useState(360);
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const update = () => setContentW(el.offsetWidth || 360);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Update every second for "now" indicator — پین‌شده به تهران، مستقل از ساعت دستگاه
  const now = useLiveDate(1000);
  const nowMin = minutesInDay(now);
  const todayKey = dayKeyInTz(now);
  const isToday = selectedDate === todayKey;

  // انتخاب روز از نوار هفته / تقویم / «امروز» — با انیمیشن ورود نرم
  const selectDay = useCallback((key: string) => {
    setEnterFx(true);
    setSelectedDate(key);
  }, []);

  // جابه‌جایی بین هفته‌ها از نوار هفته — با انیمیشن ورود
  const shiftWeek = useCallback(
    (delta: 1 | -1) => {
      selectDay(addDaysKey(selectedDateRef.current, delta * 7));
    },
    [selectDay, selectedDateRef],
  );

  const goToday = useCallback(() => { selectDay(todayKey); setPeriod("day"); }, [selectDay, todayKey]);

  const periodRows = meetings.filter((meeting) => {
    const weekStart = addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)));
    const inPeriod = period === "week"
      ? meeting.dateKey >= weekStart && meeting.dateKey <= addDaysKey(weekStart, 6)
      : meeting.dateKey.slice(0, 7) === selectedDate.slice(0, 7);
    return inPeriod && (!filter.type || categoryOf(meeting.type) === filter.type)
      && (!filter.domain || (filter.domain === "external") === meeting.type.startsWith("external"))
      && (!filter.status || (meeting.status ?? "scheduled") === filter.status);
  }).sort((first, second) => first.dateKey.localeCompare(second.dateKey) || first.start - second.start);
  const periodDates = [...new Set(periodRows.map((meeting) => meeting.dateKey))];

  return (
    <div className="flex h-full flex-col bg-cbg">
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto pb-28">
        {/* سرتیتر — کنترل‌های جست‌وجو/فیلتر در همان ردیف عنوان (الگوی استاندارد تقویم) */}
        <ScreenHeader
          selectedDate={selectedDate}
          isToday={isToday}
          filterCount={filterCount}
          setSearchOpen={setSearchOpen}
          setFilterOpen={setFilterOpen}
        />

        {/* چیپ‌های فیلتر فعال — حذف سریع بدون بازکردن پنل */}
        {filterCount > 0 && (
          <FilterChips filter={filter} setFilter={setFilter} />
        )}

        {/* نوار هفته — چسبان زیر سرتیتر */}
        <div className="relative z-20 mt-4 bg-cbg px-4 pb-2 pt-1 sm:px-6">
          <WeekStrip
            todayKey={todayKey}
            selectedDate={selectedDate}
            isToday={isToday}
            meetings={meetings}
            onSelect={(date) => { selectDay(date); setPeriod("day"); }}
            onShiftWeek={shiftWeek}
            onOpenPicker={() => setPickOpen(true)}
            onGoToday={goToday}
          />
          <div className="mt-3 flex rounded-xl border border-cborder bg-ccard p-1" role="group" aria-label="نمای تقویم">
            {([ ["day", "روز"], ["week", "هفته"], ["month", "ماه"] ] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setPeriod(key)} aria-pressed={period === key} className={"min-h-11 flex-1 rounded-lg text-sm font-bold " + (period === key ? "bg-cprimary text-white" : "text-csoft")}>{label}</button>)}
          </div>
          <div className="mt-2 flex items-center gap-2"><button type="button" aria-label={period === "day" ? "روز قبل" : period === "week" ? "هفتهٔ قبل" : "ماه قبل"} onClick={() => selectDay(period === "month" ? addMonthsKey(selectedDate, -1) : addDaysKey(selectedDate, period === "week" ? -7 : -1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft"><ChevronRight size={18} /></button><span className="num min-w-0 flex-1 text-center text-xs font-bold text-ctext">{period === "day" ? fmtJDate(selectedDate, { withWeekday: true, withYear: true }) : period === "week" ? `${fmtJDate(addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate))))} تا ${fmtJDate(addDaysKey(selectedDate, 6 - jalaliDow(keyToDate(selectedDate))))}` : `${J_MONTHS[parseJKey(selectedDate).jm - 1]} ${toFa(parseJKey(selectedDate).jy)}`}</span><button type="button" aria-label={period === "day" ? "روز بعد" : period === "week" ? "هفتهٔ بعد" : "ماه بعد"} onClick={() => selectDay(period === "month" ? addMonthsKey(selectedDate, 1) : addDaysKey(selectedDate, period === "week" ? 7 : 1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft"><ChevronLeft size={18} /></button></div>
          <button type="button" onClick={onOpenDirectors} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard text-sm font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"><Users size={16} /> برنامهٔ مدیران کل</button>
        </div>

        {/* محتوای روز — قابل کشیدن انگشت برای تعویض روز (راست = بعد، چپ = قبل) */}
        <div
          ref={contentRef}
          className="relative mt-4 overflow-hidden"
          style={{ touchAction: "pan-y" }}
          onPointerDown={period === "day" ? handlePointerDown : undefined}
          onPointerMove={period === "day" ? handlePointerMove : undefined}
          onPointerUp={period === "day" ? handlePointerUp : undefined}
          onPointerCancel={period === "day" ? handlePointerCancel : undefined}
        >
          {/* لایهٔ پیش‌نمایش (روز قبل/بعد) — از سمت حرکت انگشت وارد می‌شود */}
          {previewDate && (
            <div
              className="absolute inset-0"
              style={{
                transform: `translateX(${previewOffset}px)`,
                transition: `transform ${ANIM_DURATION}ms ${ANIM_EASING}`,
                pointerEvents: "none",
              }}
            >
              <div className="px-4 sm:px-6">
                <DayContent
                  dateKey={previewDate}
                  meetings={meetings}
                  filter={filter}
                  filterCount={filterCount}
                  clearFilters={clearFilters}
                  todayKey={todayKey}
                  nowMin={nowMin}
                  settings={settings}
                  onOpenMeeting={onOpenMeeting}
                  onCreate={onCreate}
                  onEditMeeting={onEditMeeting}
                  setMembersOf={setMembersOf}
                />
              </div>
            </div>
          )}

          {/* لایهٔ جاری — با انتخاب از نوار هفته، ورود نرم پله‌ای */}
          <div
            key={selectedDate}
            className={"px-4 sm:px-6 " + (enterFx ? "card-in" : "")}
            style={{
              transform: `translateX(${dragOffset}px)`,
              transition: isAnimating ? `transform ${ANIM_DURATION}ms ${ANIM_EASING}` : "none",
            }}
          >
            {period === "day" ? <DayContent dateKey={selectedDate} meetings={meetings} filter={filter} filterCount={filterCount} clearFilters={clearFilters} todayKey={todayKey} nowMin={nowMin} settings={settings} onOpenMeeting={onOpenMeeting} onCreate={onCreate} onEditMeeting={onEditMeeting} setMembersOf={setMembersOf} /> : periodDates.length === 0 ? <EmptyStateModern filteredOut={filterCount > 0} dateLabel={period === "week" ? "این هفته" : "این ماه"} onCreate={onCreate} onClearFilters={clearFilters} /> : <div className="space-y-5">{periodDates.map((date) => <section key={date}><h2 className="num mb-2 text-sm font-bold text-csoft">{fmtJDate(date, { withWeekday: true, withYear: true })}</h2><div className="space-y-3">{periodRows.filter((meeting) => meeting.dateKey === date).map((meeting) => <MeetingCard key={meeting.id} m={meeting} isToday={date === todayKey} nowMin={nowMin} onOpen={onOpenMeeting} onShowMembers={setMembersOf} onEdit={(item) => onEditMeeting(item.id)} />)}</div></section>)}</div>}
          </div>
        </div>
      </div>

      {/* FAB ثبت رویداد جدید — تنها و در گوشهٔ استاندارد؛ دیگر هیچ کنترل شناوری روی محتوا نیست */}
      <button
        onClick={onCreate}
        className="absolute bottom-[calc(env(safe-area-inset-bottom)+68px)] left-4 z-30 flex h-13 w-13 cursor-pointer items-center justify-center rounded-2xl border border-cprimary bg-cprimary text-white transition-all active:scale-95 min-h-[52px] min-w-[52px]"
        aria-label="ثبت رویداد جدید"
        title="ثبت رویداد جدید"
      >
        <Plus size={24} strokeWidth={2.5} aria-hidden />
      </button>

      {/* جستجوی سراسری رویدادها */}
      <SearchScreen
        open={searchOpen}
        meetings={meetings}
        todayKey={todayKey}
        onClose={() => setSearchOpen(false)}
        onOpenMeeting={onOpenMeeting}
      />

      {/* شیت اعضای رویداد */}
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />

      {/* پرش آزاد با تقویم شمسی */}
      <JalaliDatePicker open={pickOpen} onClose={() => setPickOpen(false)} value={selectedDate} onChange={(date) => { selectDay(date); setPeriod("day"); }} />

      {/* فیلتر پیشرفته — Bottom Sheet حرفه‌ای با اعمال/پاک‌کردن همیشه‌در‌دسترس
          (شرطی mount می‌شود تا پیش‌نویس همیشه از فیلتر فعلی شروع شود) */}
      {filterOpen && (
        <FilterSheet onClose={() => setFilterOpen(false)} value={filter} onApply={setFilter} />
      )}
    </div>
  );
}

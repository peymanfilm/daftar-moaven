"use client";

// صفحهٔ رویدادها (تقویم) — بازطراحی مدرن اپ موبایل کارساز
//  - هدر سرتیتر سبک | کنترل‌های جست‌وجو/فیلتر در خوشهٔ شناور کنار دکمهٔ ثبت (نه بالای صفحه)
//  - نوار هفتهٔ چسبان با نقطه‌های رویداد + پرش با تقویم شمسی + کشیدن افقی = تعویض هفته
//  - کارت‌های رنگ‌بندی‌شدهٔ رویداد در خط زمانی | کشیدن انگشت: راست = روز بعد، چپ = روز قبل (RTL)
//  - FAB فشردهٔ «رویداد جدید» — واضح و در دسترس، بدون مزاحمت برای محتوا و نوار پایین
//  - فیلترها در Bottom Sheet حرفه‌ای با دکمه‌های همیشه‌در‌دسترس (components/app/events/FilterSheet)
//  - بخش «مدیران کل» به خانهٔ برنامه و مسیر URL `?page=directors` منتقل شد
//  - فقط اپ موبایل؛ کامپوننت‌های مشترک وب/ادمین دست‌نخورده مانده‌اند

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarX2, ChevronLeft, ChevronRight, Clock, Plus, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting } from "@/lib/types";
import { addDaysKey, addMonthsKey, fmtJDate, jalaliDow, keyToDate, parseJKey, J_MONTHS } from "@/lib/jalali";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { useLiveDate } from "@/hooks/use-live-date";
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { categoryOf } from "./create-meeting/config";
import { FilterSheet, countActiveFilters, type EventFilterValue } from "./events/FilterSheet";

import { TimelineView } from "@/components/dashboard/TimelineRow";
import { MeetingCard, MemberSheet } from "@/components/dashboard/MeetingCard";
import { WeekStrip } from "@/components/dashboard/WeekStrip";

const SWIPE_THRESHOLD = 50;
const ANIM_DURATION = 280;
const ANIM_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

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

  // Swipe state — راست = روز بعد، چپ = روز قبل (هم‌راستا با چیدمان RTL روزها)
  const [dragOffset, setDragOffset] = useState(0);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
  const [previewOffset, setPreviewOffset] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const dragOffsetRef = useRef(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const selectedDateRef = useRef(selectedDate);

  // ref فقط در اثر به‌روز می‌شود — نوشتن در حین رندر ممنوع است
  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  // عرض محتوا — اندازه‌گیری در state نگه داشته می‌شود، نه خواندن ref در رندر
  const [contentW, setContentW] = useState(360);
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

  const renderDay = useCallback(
    (dateKey: string) => {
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
    },
    [meetings, todayKey, nowMin, settings.workStart, settings.workEnd, onOpenMeeting, onCreate, onEditMeeting, filter, filterCount, clearFilters],
  );

  const navigate = useCallback(
    (dir: "next" | "prev", fromOffset = 0) => {
      if (isAnimating) return;
      const target = addDaysKey(selectedDateRef.current, dir === "next" ? 1 : -1);
      const w = contentRef.current?.offsetWidth ?? 360;

      // لایهٔ جدید از همان سمتِ حرکت انگشت وارد می‌شود:
      //  راست (بعد) → روز بعد از لبهٔ چپ می‌آید؛ چپ (قبل) → روز قبل از لبهٔ راست
      setIsAnimating(true);
      setPreviewDate(target);
      setPreviewOffset(dir === "next" ? fromOffset - w : fromOffset + w);

      // دو فریم صبر — تا موقعیت اولیهٔ پیش‌نمایش paint شود و انیمیشن لغزش دیده شود
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDragOffset(dir === "next" ? w : -w);
          setPreviewOffset(0);
        });
      });

      window.setTimeout(() => {
        // تعویض روز با کشیدن انگشت: بدون انیمیشن ورود اضافه (لغزش خودش انیمیشن است)
        setEnterFx(false);
        setSelectedDate(target);
        setPreviewDate(null);
        setPreviewOffset(0);
        setDragOffset(0);
        setIsAnimating(false);
      }, ANIM_DURATION);
    },
    [isAnimating],
  );

  // جابه‌جایی بین هفته‌ها از نوار هفته — با انیمیشن ورود
  const shiftWeek = useCallback(
    (delta: 1 | -1) => {
      selectDay(addDaysKey(selectedDateRef.current, delta * 7));
    },
    [selectDay],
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

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      if (isAnimating) return;

      swipeStartRef.current = { x: e.clientX, y: e.clientY };
      dragOffsetRef.current = 0;
    },
    [isAnimating],
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;

    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;

    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      swipeStartRef.current = null;
      return;
    }

    const abs = Math.abs(dx);
    const resistance = abs > 120 ? 120 + (abs - 120) * 0.3 : abs;
    const v = Math.sign(dx) * resistance;

    dragOffsetRef.current = v;
    setDragOffset(v);
  }, []);

  const handlePointerUp = useCallback(() => {
    if (!swipeStartRef.current) return;
    swipeStartRef.current = null;

    const dx = dragOffsetRef.current;

    if (Math.abs(dx) < SWIPE_THRESHOLD) {
      setDragOffset(0);
      return;
    }

    // جهت RTL: کشیدن به راست = روز بعد، کشیدن به چپ = روز قبل
    // (روزهای بعدی در چیدمان شمسی سمت چپ‌اند؛ هم‌راستا با نوار هفته)
    navigate(dx > 0 ? "next" : "prev", dx);
  }, [navigate]);

  const handlePointerCancel = useCallback(() => {
    swipeStartRef.current = null;
    setDragOffset(0);
  }, []);

  return (
    <div className="flex h-full flex-col bg-cbg">
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto pb-28">
        {/* سرتیتر — کنترل‌های جست‌وجو/فیلتر در همان ردیف عنوان (الگوی استاندارد تقویم) */}
        <div className="flex items-start justify-between gap-2 px-4 pt-5 sm:px-6">
          <div className="min-w-0">
            <p className="mb-1 text-xs font-bold text-cprimary">برنامه‌ریزی روزانه</p><h1 className="text-2xl font-bold leading-8 text-ctext">رویدادها</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="num text-[12.5px] font-bold text-cmuted">
                {fmtJDate(selectedDate, { withWeekday: true, withYear: false })}
                {isToday ? " · امروز" : ""}
              </span>
            </div>
          </div>
          {/* جست‌وجو + فیلتر — آیکن‌های جمع‌وجور در لبهٔ هدر، بدون اشغال ارتفاع محتوا */}
          <div className="flex shrink-0 items-center gap-2" role="group" aria-label="جست‌وجو و فیلتر رویدادها">
            <button
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary active:scale-95 min-h-[44px] min-w-[44px]"
              aria-label="جستجوی رویدادها"
            >
              <Search size={18} aria-hidden />
            </button>
            <button
              onClick={() => setFilterOpen(true)}
              className={
                "relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-colors active:scale-95 min-h-[44px] min-w-[44px] " +
                (filterCount > 0
                  ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-cprimary")
              }
              aria-label={"فیلتر پیشرفته" + (filterCount > 0 ? ` — ${filterCount} فیلتر فعال` : "")}
            >
              <SlidersHorizontal size={17} aria-hidden />
              {filterCount > 0 && (
                <span className="num absolute -top-1 -left-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-cprimary px-1 text-[10.5px] font-black text-white">
                  {toFa(filterCount)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* چیپ‌های فیلتر فعال — حذف سریع بدون بازکردن پنل */}
        {filterCount > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 px-4">
            {(
              [
                { key: "type" as const, label: filter.type },
                { key: "domain" as const, label: filter.domain },
                { key: "status" as const, label: filter.status },
              ].filter((f) => f.label)
            ).map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter((prev) => ({ ...prev, [f.key]: "" }))}
                className="flex cursor-pointer items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft py-1 pl-1 pr-2.5 text-[11.5px] font-bold text-cprimary transition-all active:scale-95"
                aria-label="حذف این فیلتر"
              >
                <span className="max-w-[120px] truncate">{filterChipLabel(f.key, f.label)}</span>
                <X size={11} aria-hidden />
              </button>
            ))}
          </div>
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
              <div className="px-4 sm:px-6">{renderDay(previewDate)}</div>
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
            {period === "day" ? renderDay(selectedDate) : periodDates.length === 0 ? <EmptyStateModern filteredOut={filterCount > 0} dateLabel={period === "week" ? "این هفته" : "این ماه"} onCreate={onCreate} onClearFilters={clearFilters} /> : <div className="space-y-5">{periodDates.map((date) => <section key={date}><h2 className="num mb-2 text-sm font-bold text-csoft">{fmtJDate(date, { withWeekday: true, withYear: true })}</h2><div className="space-y-3">{periodRows.filter((meeting) => meeting.dateKey === date).map((meeting) => <MeetingCard key={meeting.id} m={meeting} isToday={date === todayKey} nowMin={nowMin} onOpen={onOpenMeeting} onShowMembers={setMembersOf} onEdit={(item) => onEditMeeting(item.id)} />)}</div></section>)}</div>}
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

/** برچسب فارسی چیپ فیلتر فعال روی صفحهٔ اصلی */
function filterChipLabel(key: "type" | "domain" | "status", value: string): string {
  if (key === "type") return value;
  if (key === "domain") return value === "internal" ? "درون‌سازمانی" : "برون‌سازمانی";
  if (key === "status") return value === "scheduled" ? "تنظیم‌شده" : "انجام شد";
  return value;
}

/** حالت خالی روز — مدرن و دارای اقدام درست: ثبت رویداد یا پاک‌کردن فیلترها */
function EmptyStateModern({
  filteredOut,
  dateLabel,
  onCreate,
  onClearFilters,
}: {
  filteredOut: boolean;
  dateLabel: string;
  onCreate: () => void;
  onClearFilters: () => void;
}) {
  return (
    <div className="card-in flex flex-col items-center gap-3 rounded-3xl border border-dashed border-cborder bg-ccard px-6 py-9 text-center">
      {/* سطح خنثی — آبی فقط برای اقدام اصلی (دکمهٔ ثبت) نگه داشته می‌شود */}
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[1.75rem] border border-cborder bg-ccard2 text-cmuted">
        <CalendarX2 size={30} strokeWidth={1.7} aria-hidden />
      </span>
      <div className="mt-1 text-[16.5px] font-extrabold text-ctext">
        {filteredOut ? "با این فیلتر رویدادی نیست" : "این روز خالی است"}
      </div>
      <p className="max-w-[280px] text-[13px] leading-6 text-cmuted">
        {filteredOut
          ? "برای این روز رویداد ثبت شده است، اما با فیلتر فعلی چیزی نمایش داده نمی‌شود."
          : `هنوز رویدادی برای ${dateLabel} ثبت نشده است؛ همین حالا برنامهٔ این روز را بچینید.`}
      </p>
      {filteredOut ? (
        <button
          onClick={onClearFilters}
          className="mt-1 flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-5 text-[14px] font-extrabold text-csoft transition-all active:scale-95"
        >
          <X size={15} aria-hidden />
          پاک‌کردن فیلترها
        </button>
      ) : (
        <button
          onClick={onCreate}
          className="mt-1 flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-cprimary px-5 text-[14px] font-extrabold text-white transition-all active:scale-95"
        >
          <Plus size={17} strokeWidth={2.5} aria-hidden />
          ثبت رویداد جدید
        </button>
      )}
    </div>
  );
}

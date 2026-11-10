"use client";

// صفحهٔ رویدادها (تقویم) — بازطراحی مدرن اپ موبایل کارساز
//  - هدر سرتیتر + جستجو و فیلتر | نوار هفتهٔ چسبان با نقطه‌های رویداد + پرش با تقویم شمسی
//  - کارت‌های رنگ‌بندی‌شدهٔ رویداد در خط زمانی با ورود پله‌ای | کشیدن انگشت = تعویض روز
//  - FAB توسعه‌یافتهٔ «رویداد جدید» | حالت خالی مدرن با اقدام درست (ثبت یا پاک‌کردن فیلتر)
//  - فقط اپ موبایل؛ کامپوننت‌های مشترک وب/ادمین دست‌نخورده مانده‌اند

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarX2, ChevronLeft, Clock, Plus, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting, MeetingScope } from "@/lib/types";
import { addDaysKey, fmtJDate } from "@/lib/jalali";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { useLiveDate } from "@/hooks/use-live-date";
import { JalaliDatePicker, Sheet } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { CATEGORIES, categoryOf, type TopCategory } from "./create-meeting/config";

import { TimelineView } from "@/components/dashboard/TimelineRow";
import { MemberSheet } from "@/components/dashboard/MeetingCard";
import { WeekStrip } from "@/components/dashboard/WeekStrip";
import { DirectorsScreen } from "./DirectorsScreen";

const SWIPE_THRESHOLD = 50;
const ANIM_DURATION = 280;
const ANIM_EASING = "cubic-bezier(0.16, 1, 0.3, 1)";

export function DashboardScreen({
  onOpenMeeting,
  onCreate,
  onEditMeeting,
}: {
  onOpenMeeting: (id: string) => void;
  onCreate: () => void;
  onEditMeeting: (id: string) => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const settings = useApp((s) => s.settings);
  const [selectedDate, setSelectedDate] = useState(() => dayKeyInTz(new Date()));
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showDirectors, setShowDirectors] = useState(false);
  // پرش آزاد با تقویم شمسی + انیمیشن ورود محتوا هنگام انتخاب روز (خارج از کشیدن انگشت)
  const [pickOpen, setPickOpen] = useState(false);
  const [enterFx, setEnterFx] = useState(true);

  // فیلتر پیشرفته (نوع، دامنه، وضعیت) — کشویی/Modal مطابق دستورالعمل موبایل
  const [filterOpen, setFilterOpen] = useState(false);
  const [fType, setFType] = useState<"" | TopCategory>("");
  const [fDomain, setFDomain] = useState<"" | MeetingScope>("");
  // وضعیت: تنظیم‌شده / انجام شد — دادهٔ موبایل شامل لغوشده‌ها نیست (مثل قبل)
  const [fStatus, setFStatus] = useState<"" | "scheduled" | "done">("");
  const filterCount = (fType ? 1 : 0) + (fDomain ? 1 : 0) + (fStatus ? 1 : 0);

  const clearFilters = useCallback(() => {
    setFType("");
    setFDomain("");
    setFStatus("");
  }, []);

  // Swipe state
  const [dragOffset, setDragOffset] = useState(0);
  const [previewDate, setPreviewDate] = useState<string | null>(null);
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
        .filter((m) => (fType ? categoryOf(m.type) === fType : true))
        .filter((m) =>
          fDomain === "internal" ? !m.type.startsWith("external") : fDomain === "external" ? m.type.startsWith("external") : true,
        )
        .filter((m) => (fStatus ? (m.status ?? "scheduled") === fStatus : true))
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
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold text-ctext">برنامهٔ روز</h2>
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
    [meetings, todayKey, nowMin, settings.workStart, settings.workEnd, onOpenMeeting, onCreate, onEditMeeting, fType, fDomain, fStatus, filterCount, clearFilters],
  );

  const navigate = useCallback(
    (dir: "next" | "prev") => {
      if (isAnimating) return;
      const target = addDaysKey(selectedDateRef.current, dir === "next" ? 1 : -1);
      const w = contentRef.current?.offsetWidth ?? 360;

      setIsAnimating(true);
      setPreviewDate(target);

      requestAnimationFrame(() => {
        setDragOffset(dir === "next" ? -w : w);
      });

      window.setTimeout(() => {
        // تعویض روز با کشیدن انگشت: بدون انیمیشن ورود اضافه (لغزش خودش انیمیشن است)
        setEnterFx(false);
        setSelectedDate(target);
        setPreviewDate(null);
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

  const goToday = useCallback(() => selectDay(todayKey), [selectDay, todayKey]);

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

    navigate(dx < 0 ? "next" : "prev");
  }, [navigate]);

  const handlePointerCancel = useCallback(() => {
    swipeStartRef.current = null;
    setDragOffset(0);
  }, []);

  const previewTransform = previewDate ? (dragOffset < 0 ? -contentW + dragOffset : contentW + dragOffset) : 0;

  return (
    <div className="flex h-full flex-col bg-cbg">
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto pb-28">
        {/* سرتیتر صفحه + جستجو + فیلتر پیشرفته */}
        <div className="flex items-center gap-2 px-4 pt-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[22px] font-black leading-7 text-ctext">رویدادها</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="num text-[12.5px] font-bold text-cmuted">
                {fmtJDate(selectedDate, { withWeekday: true, withYear: false })}
                {isToday ? " · امروز" : ""}
              </span>
              {/* ساعت زندهٔ تهران — مرجع «الان» همیشه در دید، حتی در روز خالی */}
              {isToday && (
                <span
                  className="num flex items-center gap-1.5 rounded-full bg-cdanger/10 px-2 py-[3px] text-[11px] font-black text-cdanger"
                  aria-label={`ساعت فعلی ${fmtTime(nowMin)}`}
                >
                  <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-cdanger" aria-hidden />
                  الان {fmtTime(nowMin)}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => setSearchOpen(true)}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors active:bg-cprimary-soft active:text-cprimary min-h-[44px] min-w-[44px]"
            aria-label="جستجوی رویدادها"
          >
            <Search size={18} aria-hidden />
          </button>
          <button
            onClick={() => setFilterOpen(true)}
            className={
              "relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all active:scale-95 min-h-[44px] min-w-[44px] " +
              (filterCount > 0 ? "border-cprimary/60 bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard text-csoft")
            }
            aria-label={"فیلتر پیشرفته" + (filterCount > 0 ? ` — ${filterCount} فیلتر فعال` : "")}
          >
            <SlidersHorizontal size={18} aria-hidden />
            {filterCount > 0 && (
              <span className="num absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-cprimary px-1 text-[11px] font-black text-white">
                {filterCount}
              </span>
            )}
          </button>
        </div>

        {/* نوار هفته — چسبان زیر سرتیتر */}
        <div className="sticky top-0 z-20 mt-3 border-b border-cborder bg-cbg px-4 pb-2.5 pt-1.5">
          <WeekStrip
            todayKey={todayKey}
            selectedDate={selectedDate}
            isToday={isToday}
            meetings={meetings}
            onSelect={selectDay}
            onShiftWeek={shiftWeek}
            onOpenPicker={() => setPickOpen(true)}
            onGoToday={goToday}
          />
        </div>

        {/* دسترسی فشرده به صفحهٔ مدیران کل */}
        <div className="px-4">
          <button
            onClick={() => setShowDirectors(true)}
            className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3 text-right transition-all active:scale-[0.98] min-h-[56px]"
            aria-label="ورود به صفحه مدیران کل"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
              <Users size={18} className="text-cprimary" strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-extrabold text-ctext">مدیران کل</span>
              <span className="mt-0.5 block truncate text-[12px] font-medium text-cmuted">
                رویدادهای تفکیک‌شدهٔ هر مدیرکل
              </span>
            </span>
            <ChevronLeft size={18} className="shrink-0 text-cmuted" aria-hidden />
          </button>
        </div>

        {/* محتوای روز — قابل کشیدن انگشت برای تعویض روز */}
        <div
          ref={contentRef}
          className="relative mt-4 overflow-hidden"
          style={{ touchAction: "pan-y" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          {/* لایهٔ پیش‌نمایش (روز قبل/بعد) */}
          {previewDate && (
            <div
              className="absolute inset-0"
              style={{
                transform: `translateX(${previewTransform}px)`,
                transition: `transform ${ANIM_DURATION}ms ${ANIM_EASING}`,
                pointerEvents: "none",
              }}
            >
              <div className="px-4">{renderDay(previewDate)}</div>
            </div>
          )}

          {/* لایهٔ جاری — با انتخاب از نوار هفته، ورود نرم پله‌ای */}
          <div
            key={selectedDate}
            className={"px-4 " + (enterFx ? "card-in" : "")}
            style={{
              transform: `translateX(${dragOffset}px)`,
              transition: isAnimating ? `transform ${ANIM_DURATION}ms ${ANIM_EASING}` : "none",
            }}
          >
            {renderDay(selectedDate)}
          </div>
        </div>
      </div>

      {/* دکمهٔ شناور توسعه‌یافته — ثبت رویداد جدید */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-[52px] cursor-pointer items-center gap-2 rounded-2xl bg-cprimary px-5 text-white transition-all active:scale-95 min-h-[52px]"
        aria-label="ثبت رویداد جدید"
      >
        <Plus size={20} strokeWidth={2.5} aria-hidden />
        <span className="text-[14.5px] font-extrabold leading-none">رویداد جدید</span>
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
      <JalaliDatePicker open={pickOpen} onClose={() => setPickOpen(false)} value={selectedDate} onChange={selectDay} />

      {/* فیلتر پیشرفته — کشویی (Modal) */}
      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="فیلتر پیشرفته رویدادها">
        <div className="space-y-4 px-4 pb-6 pt-1">
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">نوع رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fType === ""} onClick={() => setFType("")}>
                همه
              </Chip>
              {CATEGORIES.map((c) => (
                <Chip key={c.key} selected={fType === c.key} onClick={() => setFType(c.key)}>
                  <c.icon size={13} aria-hidden />
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">دامنه رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fDomain === ""} onClick={() => setFDomain("")}>
                همه
              </Chip>
              <Chip selected={fDomain === "internal"} onClick={() => setFDomain("internal")}>
                درون‌سازمانی
              </Chip>
              <Chip selected={fDomain === "external"} onClick={() => setFDomain("external")}>
                برون‌سازمانی
              </Chip>
            </div>
          </div>
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">وضعیت رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fStatus === ""} onClick={() => setFStatus("")}>
                همه
              </Chip>
              <Chip selected={fStatus === "scheduled"} onClick={() => setFStatus("scheduled")}>
                تنظیم‌شده
              </Chip>
              <Chip selected={fStatus === "done"} onClick={() => setFStatus("done")}>
                انجام شد
              </Chip>
            </div>
          </div>
          {filterCount > 0 && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 text-[15px] font-bold text-csoft transition-colors active:scale-[0.98]"
            >
              <X size={16} aria-hidden />
              پاک‌کردن همهٔ فیلترها
            </button>
          )}
        </div>
      </Sheet>

      {/* صفحهٔ مدیران کل */}
      {showDirectors && (
        <div className="absolute inset-0 z-50 bg-cbg">
          <DirectorsScreen onBack={() => setShowDirectors(false)} />
        </div>
      )}
    </div>
  );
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
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[1.75rem] bg-cprimary-soft">
        <CalendarX2 size={30} className="text-cprimary" strokeWidth={1.7} aria-hidden />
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

/** چیپ انتخاب فیلتر — هدف لمسی ≥۴۴px، استایل تخت هماهنگ با کارساز */
function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-[14px] font-bold transition-all active:scale-95 cursor-pointer min-h-[44px] " +
        (selected ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
      }
    >
      {children}
    </button>
  );
}

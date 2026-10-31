"use client";

// صفحه ۲: میزکار و تقویم اجرایی معاونت — نمای روز با ناوبری کشیدن (Swipe)
//   - نمای هفته (کاشی‌های روزانه) حذف شده است؛ فقط نمای روز نمایش داده می‌شود.
//   - کشیدن انگشت به چپ ← تاریخ بعد، به راست ← تاریخ قبل؛ دکمه‌های فلش کنار تاریخ هم
//     دسترسی جایگزین ارائه می‌دهند (RTL: راست=قبل، چپ=بعد).
//  ۱) گوشه‌های گرد M3 (28px کانتینر، 16px المان‌ها)
//  ۲) Surface Tint برای elevation (بدون سایه)
//  ۳) تاچ تارگت ≥48px
//  ۴) State Layer برای تعاملات
//  ۵) Spacing مبتنی بر 8dp
//
// بازطراحی شده بر اساس ui-ux-pro-max:
// - رنگ‌های Teal (#0D9488) با accent نارنجی (#EA580C)
// - Flat Design (بدون سایه، فقط border + رنگ)
// - Spacing scale یکدست
// - انیمیشن‌های 200ms ease

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting } from "@/lib/types";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
// useLiveDate با interval یک‌ثانیه‌ای برای حرکت روان خط "الان"
import { JalaliDatePicker } from "./Pickers";
import { SearchScreen } from "./SearchScreen";

import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { MemberSheet } from "@/components/dashboard/MeetingCard";
import { DirectorsScreen } from "./DirectorsScreen";

/** حداقل جابه‌جایی افقی (px) برای تشخیص کشیدن تاریخ */
const SWIPE_THRESHOLD = 60;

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
  const [searchOpen, setSearchOpen] = useState(false);
  const [showDirectors, setShowDirectors] = useState(false);

  // ---------- انیمیشن حرکت صفحه: دو لایه (فعلی + بعدی/قبلی) ----------
  const [dragX, setDragX] = useState(0); // جابه‌جایی افقی زنده هنگام کشیدن
  const [dragging, setDragging] = useState(false); // در حال کشیدن (بدون transition)
  const [side, setSide] = useState<"next" | "prev" | null>(null); // کدام صفحهٔ اضافی نمایان شود
  const [previewKey, setPreviewKey] = useState<string | null>(null); // تاریخ صفحهٔ اضافی
  const dragXRef = useRef(0); // نسخهٔ ref برای خواندن مطمئن در پایان لمس
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null); // برای اندازه‌گیری عرض محتوا

  const updateDragX = (v: number) => {
    dragXRef.current = v;
    setDragX(v);
  };

  // به‌روزرسانی هر ثانیه برای حرکت روان خط "الان"
  const now = useLiveDate(1000);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  // رندر محتوای یک روز (برای صفحهٔ فعلی و لایهٔ اضافی مشترک است)
  const renderDay = (dateKey: string) => {
    const list = meetings.filter((m) => m.dateKey === dateKey).sort((a, b) => a.start - b.start);
    const isThisToday = dateKey === todayKey;
    if (list.length === 0) {
      return (
        <EmptyDay
          filteredOut={false}
          dateLabel={fmtJDate(dateKey, { withYear: false, withWeekday: true })}
          onCreate={onCreate}
        />
      );
    }
    return (
      <>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[14px] font-semibold text-ctext">برنامهٔ روز</h2>
          <span className="num text-[11.5px] font-medium text-cmuted">{toFa(list.length)} جلسه</span>
        </div>
        <TimelineView
          meetings={list}
          isToday={isThisToday}
          nowMin={nowMin}
          workStart={settings.workStart}
          workEnd={settings.workEnd}
          onOpenMeeting={onOpenMeeting}
          onShowMembers={setMembersOf}
        />
      </>
    );
  };

  // ---------- ناوبری تاریخ: کشیدن چپ/راست (بی‌پایان) — کاروسل دو لایه ----------
  // addDaysKey محدودیتی ندارد؛ هر تعداد روز قبل/بعد (تا بی‌نهایت) قابل پیمایش است.
  const NAV_DELAY_MS = 180; // مدت لغزش کامل لایه‌ها پیش از تعویض تاریخ

  // اجرای انیمیشن کامل: صفحهٔ اضافی (جهت‌دار) آماده می‌شود، هر دو لایه به سمت مقصد
  // می‌لغزند و سپس تاریخ (setSelectedDate) اعمال می‌شود.
  const animateTo = (dir: "next" | "prev", toKey?: string) => {
    const w = contentRef.current?.offsetWidth ?? 360;
    const target = toKey ?? addDaysKey(selectedDate, dir === "next" ? 1 : -1);
    setDragging(false); // transition برای مرحلهٔ لغزش فعال می‌شود
    setSide(dir);
    setPreviewKey(target);
    updateDragX(dir === "next" ? -w : w); // صفحه به بیرون و لایهٔ اضافی به داخل
    window.setTimeout(() => {
      setSelectedDate(target);
      setSide(null);
      setPreviewKey(null);
      updateDragX(0);
    }, NAV_DELAY_MS);
  };

  const goPrev = () => animateTo("prev");
  const goNext = () => animateTo("next");
  const goToday = () => {
    if (isToday) return;
    animateTo(selectedDate > todayKey ? "prev" : "next", todayKey);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return; // لمس دکمه‌ها = درگ نیست
    swipeStart.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = swipeStart.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    // فقط کشیدنِ غالباً افقی؛ اسکرول عمودی دست‌نخورده بماند
    if (Math.abs(dy) > Math.abs(dx)) return;
    // مقاومت نرم در انتها تا بیش از اندازه کشیده نشود
    const abs = Math.abs(dx);
    const limited = abs > 130 ? 130 + (abs - 130) * 0.45 : abs;
    const v = Math.sign(dx) * limited;
    updateDragX(v);
    if (v !== 0) {
      const d = v < 0 ? "next" : "prev";
      setSide(d);
      setPreviewKey(addDaysKey(selectedDate, d === "next" ? 1 : -1));
    }
  };

  const endSwipe = () => {
    if (!swipeStart.current) return;
    swipeStart.current = null;
    const dx = dragXRef.current;
    if (Math.abs(dx) < SWIPE_THRESHOLD) {
      setDragging(false);
      setSide(null);
      setPreviewKey(null);
      updateDragX(0); // برگشت نرم به جای قبلی
      return;
    }
    animateTo(dx < 0 ? "next" : "prev");
  };

  return (
    <div className="flex h-full flex-col bg-cbg">
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-5">

        {/* کارت دسترسی سریع به مدیران کل — Flat Design با Surface Tint */}
        <button
          onClick={() => setShowDirectors(true)}
          className="mb-5 flex w-full items-center gap-4 rounded-2xl border border-cborder bg-ccard px-4 py-4 text-right transition-all duration-200 active:scale-[0.98] cursor-pointer min-h-[64px]"
          aria-label="ورود به صفحه مدیران کل"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
            <Users size={20} className="text-cprimary" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold text-ctext">مدیران کل</span>
            <span className="mt-0.5 block text-[12px] font-medium text-cmuted">
              فیلتر تفکیک‌شده جلسات هر مدیرکل
            </span>
          </div>
          <ChevronLeft size={20} className="shrink-0 text-cmuted transition-transform duration-200 group-active:translate-x-[-2px]" aria-hidden />
        </button>

        {/* منطقه روز: کشیدن چپ/راست برای تغییر تاریخ — حرکت لغزشی فقط روی تایم‌لاین */}
        <div
          style={{ touchAction: "pan-y" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endSwipe}
          onPointerCancel={endSwipe}
        >
          {/* تاریخ روز + دکمه‌های قبلی/بعدی — RTL: راست=قبل، چپ=بعد */}
          <div className="mt-5 flex items-center gap-3">
            <button
              onClick={goPrev}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-all duration-200 active:bg-cprimary-soft active:text-ctext cursor-pointer min-h-[48px] min-w-[48px]"
              aria-label="تاریخ قبل"
            >
              <ChevronRight size={22} aria-hidden />
            </button>

            <div className="flex h-[60px] min-w-0 flex-1 items-center justify-center gap-3 rounded-2xl border border-cborder bg-ccard px-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft">
                <CalendarDays size={18} className="text-cprimary" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold text-ctext">
                  {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
                </span>
                {isToday && (
                  <span className="mt-0.5 block text-[11px] font-medium text-cprimary">امروز</span>
                )}
              </div>
              {isToday && (
                <span className="shrink-0 rounded-full bg-cprimary px-3 py-1.5 text-[11px] font-bold text-white">
                  امروز
                </span>
              )}
            </div>

            <button
              onClick={goNext}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-all duration-200 active:bg-cprimary-soft active:text-ctext cursor-pointer min-h-[48px] min-w-[48px]"
              aria-label="تاریخ بعد"
            >
              <ChevronLeft size={22} aria-hidden />
            </button>
          </div>

          {/* برگشت به امروز — فقط وقتی از امروز دور هستیم */}
          {!isToday && (
            <button
              onClick={goToday}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard px-4 py-3 text-[13px] font-semibold text-cprimary transition-all duration-200 active:bg-cprimary-soft cursor-pointer min-h-[48px]"
              aria-label="برگشت به امروز"
            >
              <CalendarClock size={16} aria-hidden />
              بازگشت به امروز
            </button>
          )}

          {/* محتوا: دو لایه — صفحهٔ فعلی همراه انگشت حرکت می‌کند و صفحهٔ بعدی/قبلی
              هم‌زمان از کنار وارد می‌شود (تجربهٔ کاروسل) */}
          <div
            ref={contentRef}
            className="relative mt-5 overflow-hidden select-none"
            style={{ touchAction: "pan-y" }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endSwipe}
            onPointerCancel={endSwipe}
          >
            {/* لایهٔ اضافی: صفحهٔ بعدی/قبلی که موقع کشیدن کنار صفحهٔ فعلی ظاهر می‌شود */}
            {side && previewKey && (
              <div
                className="absolute inset-0"
                style={{
                  transform: `translateX(calc(${side === "next" ? "100%" : "-100%"} + ${dragX}px))`,
                  pointerEvents: "none",
                }}
              >
                {renderDay(previewKey)}
              </div>
            )}

            {/* صفحهٔ فعلی */}
            <div
              style={{
                transform: `translateX(${dragX}px)`,
                transition: dragging ? "none" : "transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
              }}
            >
              {renderDay(selectedDate)}
            </div>
          </div>
        </div>
      </div>

      {/* دکمه شناور افزودن جلسه — M3 FAB */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-all duration-200 active:scale-90 cursor-pointer min-h-[56px] min-w-[56px]"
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

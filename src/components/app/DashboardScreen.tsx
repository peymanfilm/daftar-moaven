"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, Plus, SlidersHorizontal, Users, X } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Meeting, MeetingScope } from "@/lib/types";
import { addDaysKey, dateToKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { useLiveDate } from "@/hooks/use-live-date";
import { JalaliDatePicker, Sheet } from "./Pickers";
import { SearchScreen } from "./SearchScreen";
import { CATEGORIES, categoryOf, type TopCategory } from "./create-meeting/config";

import { EmptyDay } from "@/components/dashboard/EmptyDay";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { MemberSheet } from "@/components/dashboard/MeetingCard";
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
  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showDirectors, setShowDirectors] = useState(false);

  // فیلتر پیشرفته (نوع، دامنه، وضعیت) — کشویی/Modal مطابق دستورالعمل موبایل
  const [filterOpen, setFilterOpen] = useState(false);
  const [fType, setFType] = useState<"" | TopCategory>("");
  const [fDomain, setFDomain] = useState<"" | MeetingScope>("");
  // وضعیت: تنظیم‌شده / انجام شد — دادهٔ موبایل شامل لغوشده‌ها نیست (مثل قبل)
  const [fStatus, setFStatus] = useState<"" | "scheduled" | "done">("");
  const filterCount =
    (fType ? 1 : 0) + (fDomain ? 1 : 0) + (fStatus ? 1 : 0);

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

  // Update every second for "now" indicator
  const now = useLiveDate(1000);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  const renderDay = useCallback((dateKey: string) => {
    const list = meetings
      .filter((m) => m.dateKey === dateKey)
      .filter((m) => (fType ? categoryOf(m.type) === fType : true))
      .filter((m) =>
        fDomain === "internal" ? !m.type.startsWith("external") : fDomain === "external" ? m.type.startsWith("external") : true,
      )
      .filter((m) =>
        fStatus ? (m.status ?? "scheduled") === fStatus : true,
      )
      .sort((a, b) => a.start - b.start);
    const isThisToday = dateKey === todayKey;
    if (list.length === 0) {
      return (
        <EmptyDay
          filteredOut={filterCount > 0}
          dateLabel={fmtJDate(dateKey, { withYear: false, withWeekday: true })}
          onCreate={onCreate}
        />
      );
    }
    return (
      <>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[16px] font-semibold text-ctext">برنامهٔ روز</h2>
          <span className="num text-[13.5px] font-medium text-cmuted">{toFa(list.length)} رویداد</span>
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
  }, [meetings, todayKey, nowMin, settings.workStart, settings.workEnd, onOpenMeeting, onCreate, onEditMeeting, fType, fDomain, fStatus, filterCount]);

  const navigate = useCallback((dir: "next" | "prev") => {
    if (isAnimating) return;
    const target = addDaysKey(selectedDateRef.current, dir === "next" ? 1 : -1);
    const w = contentRef.current?.offsetWidth ?? 360;

    setIsAnimating(true);
    setPreviewDate(target);

    requestAnimationFrame(() => {
      setDragOffset(dir === "next" ? -w : w);
    });

    window.setTimeout(() => {
      setSelectedDate(target);
      setPreviewDate(null);
      setDragOffset(0);
      setIsAnimating(false);
    }, ANIM_DURATION);
  }, [isAnimating]);

  const goPrev = useCallback(() => navigate("prev"), [navigate]);
  const goNext = useCallback(() => navigate("next"), [navigate]);

  const goToday = useCallback(() => {
    if (isToday) return;
    const dir = selectedDate > todayKey ? "prev" : "next";
    navigate(dir);
  }, [isToday, selectedDate, todayKey, navigate]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (isAnimating) return;

    swipeStartRef.current = { x: e.clientX, y: e.clientY };
    dragOffsetRef.current = 0;
  }, [isAnimating]);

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
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-5">

        {/* Directors quick access card */}
        <button
          onClick={() => setShowDirectors(true)}
          className="mb-5 flex w-full items-center gap-4 rounded-2xl border border-cborder bg-ccard px-4 py-4 text-right transition-all duration-200 active:scale-[0.98] cursor-pointer min-h-[64px]"
          aria-label="ورود به صفحه مدیران کل"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft">
            <Users size={20} className="text-cprimary" strokeWidth={1.8} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ctext">مدیران کل</span>
            <span className="mt-0.5 block text-[14px] font-medium text-cmuted">
              فیلتر تفکیک‌شده رویدادها هر مدیرکل
            </span>
          </div>
          <ChevronLeft size={20} className="shrink-0 text-cmuted" aria-hidden />
        </button>

        {/* Date navigation area */}
        <div className="mt-5">
          {/* Navigation buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={goPrev}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-all duration-200 active:bg-cprimary-soft active:text-ctext cursor-pointer min-h-[48px] min-w-[48px]"
              aria-label="روز قبل"
            >
              <ChevronRight size={22} aria-hidden />
            </button>

            <button
              onClick={() => setFilterOpen(true)}
              className={
                "relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 active:scale-95 cursor-pointer min-h-[48px] min-w-[48px] " +
                (filterCount > 0
                  ? "border-cprimary/60 bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard text-csoft")
              }
              aria-label={"فیلتر پیشرفته" + (filterCount > 0 ? ` — ${filterCount} فیلتر فعال` : "")}
            >
              <SlidersHorizontal size={20} aria-hidden />
              {filterCount > 0 && (
                <span className="num absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-cprimary px-1 text-[11px] font-black text-white">
                  {filterCount}
                </span>
              )}
            </button>

            <div className="flex h-[60px] min-w-0 flex-1 items-center justify-center gap-3 rounded-2xl border border-cborder bg-ccard px-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft">
                <CalendarDays size={18} className="text-cprimary" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold text-ctext">
                  {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
                </span>
                {isToday && (
                  <span className="mt-0.5 block text-[13px] font-medium text-cprimary">امروز</span>
                )}
              </div>
              {isToday && (
                <span className="shrink-0 rounded-full bg-cprimary px-3 py-1.5 text-[13px] font-bold text-white">
                  امروز
                </span>
              )}
            </div>

            <button
              onClick={goNext}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-all duration-200 active:bg-cprimary-soft active:text-ctext cursor-pointer min-h-[48px] min-w-[48px]"
              aria-label="روز بعد"
            >
              <ChevronLeft size={22} aria-hidden />
            </button>
          </div>

          {/* Back to today button */}
          {!isToday && (
            <button
              onClick={goToday}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard px-4 py-3 text-[15px] font-semibold text-cprimary transition-all duration-200 active:bg-cprimary-soft cursor-pointer min-h-[48px]"
              aria-label="بازگشت به امروز"
            >
              <CalendarClock size={16} aria-hidden />
              بازگشت به امروز
            </button>
          )}

          {/* Swipeable day content area */}
          <div
            ref={contentRef}
            className="relative mt-5 overflow-hidden"
            style={{ touchAction: "pan-y" }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            {/* Preview layer (next/prev day) */}
            {previewDate && (
              <div
                className="absolute inset-0"
                style={{
                  transform: `translateX(${previewTransform}px)`,
                  transition: `transform ${ANIM_DURATION}ms ${ANIM_EASING}`,
                  pointerEvents: "none",
                }}
              >
                {renderDay(previewDate)}
              </div>
            )}

            {/* Current layer */}
            <div
              style={{
                transform: `translateX(${dragOffset}px)`,
                transition: isAnimating ? `transform ${ANIM_DURATION}ms ${ANIM_EASING}` : "none",
              }}
            >
              {renderDay(selectedDate)}
            </div>
          </div>
        </div>
      </div>

      {/* FAB - Register new event */}
      <button
        onClick={onCreate}
        className="absolute bottom-24 left-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white shadow-lg transition-all duration-200 active:scale-90 cursor-pointer min-h-[56px] min-w-[56px]"
        aria-label="ثبت رویداد جدید"
      >
        <Plus size={24} strokeWidth={2.5} />
      </button>

      {/* Global search */}
      <SearchScreen
        open={searchOpen}
        meetings={meetings}
        todayKey={todayKey}
        onClose={() => setSearchOpen(false)}
        onOpenMeeting={onOpenMeeting}
      />

      {/* Meeting members sheet */}
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />

      {/* فیلتر پیشرفته — کشویی (Modal) */}
      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title="فیلتر پیشرفته رویدادها">
        <div className="space-y-4 px-4 pb-6 pt-1">
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">نوع رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fType === ""} onClick={() => setFType("")}>همه</Chip>
              {CATEGORIES.map((c) => (
                <Chip key={c.key} selected={fType === c.key} onClick={() => setFType(c.key)}>
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">دامنه رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fDomain === ""} onClick={() => setFDomain("")}>همه</Chip>
              <Chip selected={fDomain === "internal"} onClick={() => setFDomain("internal")}>درون‌سازمانی</Chip>
              <Chip selected={fDomain === "external"} onClick={() => setFDomain("external")}>برون‌سازمانی</Chip>
            </div>
          </div>
          <div>
            <span className="mb-2 block text-[12.5px] font-bold text-cmuted">وضعیت رویداد</span>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              <Chip selected={fStatus === ""} onClick={() => setFStatus("")}>همه</Chip>
              <Chip selected={fStatus === "scheduled"} onClick={() => setFStatus("scheduled")}>تنظیم‌شده</Chip>
              <Chip selected={fStatus === "done"} onClick={() => setFStatus("done")}>انجام شد</Chip>
            </div>
          </div>
          {filterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setFType("");
                setFDomain("");
                setFStatus("");
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard2 text-[15px] font-bold text-csoft transition-colors active:scale-[0.98] cursor-pointer"
            >
              <X size={16} aria-hidden />
              پاک‌کردن همهٔ فیلترها
            </button>
          )}
        </div>
      </Sheet>

      {/* Directors screen */}
      {showDirectors && (
        <div className="absolute inset-0 z-50 bg-cbg">
          <DirectorsScreen onBack={() => setShowDirectors(false)} />
        </div>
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
        "shrink-0 rounded-full border px-4 py-2.5 text-[14px] font-bold transition-all active:scale-95 cursor-pointer min-h-[44px] " +
        (selected
          ? "border-cprimary bg-cprimary text-white"
          : "border-cborder bg-ccard2 text-csoft")
      }
    >
      {children}
    </button>
  );
}

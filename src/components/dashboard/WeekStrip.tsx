"use client";

// نوار هفتهٔ صفحهٔ رویدادها — بازطراحی مدرن اپ موبایل کارساز
//  - شبکهٔ ۷ روزه (شنبه → جمعه) با برچسب ماه و پرش آزاد با تقویم شمسی
//  - نقطه‌های رنگی رویدادهای هر روز (رنگ معنادار نوع رویداد، هم‌راستا با فهرست وب)
//  - «امروز» و «روز انتخاب‌شده» و روزهای دارای رویداد به‌وضوح متمایزند
//  - دکمه‌های هفتهٔ قبل/بعد حذف شد — جابه‌جایی هفته با کشیدن افقی روی نوار:
//      کشیدن به راست = هفتهٔ بعد، کشیدن به چپ = هفتهٔ قبل (هم‌راستا با RTL و ژست روزها)
//  - مسیر دسترس‌پذیر جایگزین ژست: تقویم شمسی (onOpenPicker) + چیپ «امروز»
//  - فقط در DashboardScreen مصرف می‌شود؛ کامپوننت‌های مشترک وب/ادمین دست‌نخورده مانده‌اند
//  - زبان طراحی تخت کارساز: بدون گرادیان، بدون سایه، تاچ تارگت ≥۴۰px

import { useCallback, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { addDaysKey, J_MONTHS, J_WEEKDAYS, J_WEEKDAYS_SHORT, jalaliDow, keyToDate, parseJKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { meetingTone } from "@/lib/constants";

/** آستانهٔ تشخیص کشیدن افقی هفته (px) — بیشتر از ژست روز، چون نوار کوچک‌تر است */
const WEEK_SWIPE_THRESHOLD = 56;

export function WeekStrip({
  todayKey,
  selectedDate,
  isToday,
  meetings,
  onSelect,
  onShiftWeek,
  onOpenPicker,
  onGoToday,
}: {
  todayKey: string;
  selectedDate: string;
  isToday: boolean;
  meetings: Meeting[];
  onSelect: (key: string) => void;
  onShiftWeek: (delta: 1 | -1) => void;
  onOpenPicker: () => void;
  onGoToday: () => void;
}) {
  // هفت روز هفتهٔ انتخاب‌شده — شنبه آغاز هفتهٔ شمسی است
  const days = useMemoDays(selectedDate);

  // برچسب ماه: «مهر ۱۴۰۴» یا هنگام مرز ماه‌ها «مهر – آبان ۱۴۰۴»
  const monthLabel = useMemoMonthLabel(days);

  // نقاط رنگی رویدادهای هر روز — حداکثر ۳ نقطه برای خوانایی
  const dotsByDay = useDotsByDay(meetings);

  // ---------- ژست افقی تعویض هفته ----------
  // تفکیک از ژست محتوای روزها: this handler فقط روی نوار هفته است؛
  // تمایل عمودی (اسکرول صفحه) ژست را لغو می‌کند و لمس ساده تحت آستانه نمی‌گذرد.
  // مقدار جابه‌جایی در ref نگه داشته می‌شود — رویداد pointerup ممکن است پیش از
  // رندر مجدد React برسد و خواندن state در آن لحظه کهنه باشد.
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef(0);
  /** تا چند میلی‌مثانیه بعد از پایان ژست، کلیکِ روی همان خانه خفه شود
   *  (مهلت زمانی — چون ممکن است اصلاً کلیکی صادر نشود و پرچم گیر نکند) */
  const suppressClickUntilRef = useRef(0);
  const [weekDrag, setWeekDrag] = useState(0);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    // خانه‌های روز خودشان button هستند — ژست باید از روی آن‌ها هم شروع شود؛
    // کلیک ناخواستهٔ پس از کشیدن با onClickCapture خفه می‌شود.
    startRef.current = { x: e.clientX, y: e.clientY };
    dragRef.current = 0;
  }, []);

  const onClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (Date.now() < suppressClickUntilRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      startRef.current = null; // اسکرول عمودی بردار — ژست لغو شود
      dragRef.current = 0;
      setWeekDrag(0);
      return;
    }
    // مقاومت بعد از آستانه — حس فیزیکی و جلوگیری از پرش‌های تصادفی
    const abs = Math.abs(dx);
    const resisted = abs > 80 ? 80 + (abs - 80) * 0.3 : abs;
    const v = Math.sign(dx) * resisted;
    dragRef.current = v;
    setWeekDrag(v);
  }, []);

  const finishSwipe = useCallback(() => {
    const dx = dragRef.current;
    startRef.current = null;
    dragRef.current = 0;
    setWeekDrag(0);
    if (Math.abs(dx) < WEEK_SWIPE_THRESHOLD) return;
    suppressClickUntilRef.current = Date.now() + 400; // پایان ژست — کلیکِ بلافاصله نادیده گرفته شود
    // RTL: راست = هفتهٔ بعد، چپ = هفتهٔ قبل — هم‌راستا با ترتیب روزها در گرید
    onShiftWeek(dx > 0 ? 1 : -1);
  }, [onShiftWeek]);

  const cancelSwipe = useCallback(() => {
    startRef.current = null;
    setWeekDrag(0);
  }, []);

  return (
    <div className="rounded-2xl border border-cborder bg-ccard p-3 sm:p-4">
      {/* ردیف ماه + پرش با تقویم + «امروز» — دکمه‌های هفتهٔ قبل/بعد حذف شدند */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><span className="block text-xs font-medium text-cmuted">تقویم هفتگی</span><span className="num mt-1 block truncate text-base font-bold text-ctext">{monthLabel}</span></div>
        {!isToday && (
          <button
            onClick={onGoToday}
            className="shrink-0 cursor-pointer rounded-full bg-cprimary-soft px-3 py-1.5 text-[12.5px] font-extrabold leading-none text-cprimary transition-transform active:scale-95 min-h-[32px]"
            aria-label="بازگشت به امروز"
          >
            امروز
          </button>
        )}
        <button type="button" onClick={() => onShiftWeek(-1)} aria-label="هفتهٔ قبل" className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder text-csoft hover:bg-ccard2"><ChevronRight size={17} /></button>
        <button type="button" onClick={() => onShiftWeek(1)} aria-label="هفتهٔ بعد" className="flex h-11 w-11 items-center justify-center rounded-xl border border-cborder text-csoft hover:bg-ccard2"><ChevronLeft size={17} /></button>
        {/* مسیر دسترس‌پذیر جابه‌جایی هفته برای کسانی که از ژست استفاده نمی‌کنند */}
        <button
          onClick={onOpenPicker}
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors active:bg-cprimary-soft active:text-cprimary"
          aria-label="انتخاب تاریخ با تقویم شمسی — پرش آزاد به هر روز و هفته"
        >
          <CalendarDays size={17} aria-hidden />
        </button>
      </div>

      {/* شبکهٔ ۷ روزه — قابل کشیدن افقی برای تعویض هفته */}
      <div
        className="mt-4 grid grid-cols-7 gap-1 sm:gap-2 transition-transform"
        style={{
          transform: `translateX(${weekDrag}px)`,
          touchAction: "pan-y",
          transitionDuration: weekDrag === 0 ? "180ms" : "0ms",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishSwipe}
        onPointerCancel={cancelSwipe}
        onPointerLeave={cancelSwipe}
        onClickCapture={onClickCapture}
        role="group"
        aria-label="روزهای هفته — برای هفتهٔ بعد به راست و برای هفتهٔ قبل به چپ بکشید"
      >
        {days.map((key) => {
          const j = parseJKey(key);
          const dow = jalaliDow(keyToDate(key));
          const sel = key === selectedDate;
          const today = key === todayKey;
          const dots = dotsByDay.get(key) ?? [];
          return (
            <button
              key={key}
              onClick={() => onSelect(key)}
              aria-pressed={sel}
              aria-label={`${J_WEEKDAYS[dow]} ${toFa(j.jd)} ${J_MONTHS[j.jm - 1]}${today ? " — امروز" : ""}${dots.length ? ` — ${toFa(dots.length)} رویداد` : ""}`}
              className={
                "flex min-h-[72px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border px-0.5 py-2 transition-colors active:scale-95 " +
                (sel
                  ? "border-cprimary bg-cprimary text-white"
                  : today
                    ? "border border-cprimary/45 bg-cprimary-soft text-cprimary"
                    : dow === 6
                      ? "border-transparent bg-ccard2 text-cdanger/80 hover:border-cborder"
                      : "border-transparent bg-ccard2 text-csoft hover:border-cborder")
              }
            >
              <span className={"text-[11px] font-bold leading-none " + (sel ? "text-white/85" : "")}>
                {J_WEEKDAYS_SHORT[dow]}
              </span>
              <span className={"num text-[16px] font-extrabold leading-none " + (sel || today ? "" : dow === 6 ? "" : "text-ctext")}>
                {toFa(j.jd)}
              </span>
              <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                {dots.map((c, i) => (
                  <span key={i} className={"h-1 w-1 rounded-full " + (sel ? "bg-white" : "")} style={sel ? undefined : { background: c }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- هوک‌های محلی کوچک (بدون وابستگی خارجی) ----------

function useMemoDays(selectedDate: string) {
  return useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => addDaysKey(selectedDate, -jalaliDow(keyToDate(selectedDate)) + i)),
    [selectedDate],
  );
}

function useMemoMonthLabel(days: string[]) {
  return useMemo(() => {
    const a = parseJKey(days[0]);
    const b = parseJKey(days[6]);
    if (a.jm === b.jm) return `${J_MONTHS[a.jm - 1]} ${toFa(a.jy)}`;
    if (a.jy === b.jy) return `${J_MONTHS[a.jm - 1]} – ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
    return `${J_MONTHS[a.jm - 1]} ${toFa(a.jy)} – ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
  }, [days]);
}

function useDotsByDay(meetings: Meeting[]) {
  return useMemo(() => {
    const map = new Map<string, string[]>();
    for (const m of meetings) {
      const arr = map.get(m.dateKey) ?? [];
      if (arr.length < 3) arr.push(meetingTone(m.type).color);
      map.set(m.dateKey, arr);
    }
    return map;
  }, [meetings]);
}

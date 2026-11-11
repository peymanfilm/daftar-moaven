"use client";

// برگه انتخاب تاریخ شمسی (باتم‌شیت) + برگه انتخاب ساعت

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ChevronLeft, X, Check, Clock } from "lucide-react";
import { pushBackHandler } from "@/lib/back-handler";
import {
  J_MONTHS,
  J_WEEKDAYS_SHORT,
  dateToKey,
  fmtJFull,
  jalaliMonthLength,
  jalaliDow,
  keyToDate,
  parseJKey,
  toJalali,
  jKey,
} from "@/lib/jalali";
import { toFa, fmtTime, minToClock } from "@/lib/format";

export function Sheet({
  open,
  onClose,
  title,
  children,
  /** ردیف پایین چسبان — دکمه‌های همیشه در دسترس (اعمال/پاک‌کردن و…) */
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  // دکمه بازگشت اندروید: برگهٔ باز اول بسته می‌شود (فقط نیتیو مصرف می‌شود)
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  // قفل اسکرول پس‌زمینه هنگام باز بودن برگه — شیت مودال نباید پشت سرش اسکرول شود
  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "contain";
    return () => {
      body.style.overflow = prevOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal>
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        // جلوگیری از اسکرول/کشیدن ناخواستهٔ پس‌زمینه با لمس روی پس‌زمینهٔ تیره
        onTouchMove={(e) => e.preventDefault()}
      />
      <div
        className="relative mx-auto flex max-h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[1.6rem] border border-b-0 border-cborder"
        style={{
          background: "var(--card)",
          animation: "screen-in .22s ease-out",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div className="flex shrink-0 items-center justify-between px-5 pt-4 pb-3">
          <h3 className="text-[17px] font-bold">{title}</h3>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-ccard2 text-cmuted transition-colors hover:text-ctext min-h-[36px]"
            aria-label="بستن"
          >
            <X size={16} />
          </button>
        </div>
        {/* بدنهٔ ارتفاع‌پذیر — محتوای بلند داخل خود برگه اسکرول می‌شود، نه کل صفحه */}
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          {children}
        </div>
        {footer && (
          <div
            className="shrink-0 border-t border-cborder bg-ccard-solid px-5 pt-2.5"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 10px)" }}
          >
            {footer}
          </div>
        )}
        {!footer && <div className="h-6 shrink-0" />}
      </div>
    </div>
  );
}

export function JalaliDatePicker({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: string; // dateKey
  onChange: (key: string) => void;
}) {
  const todayKey = dateToKey(new Date());
  const init = parseJKey(value);
  const [view, setView] = useState({ jy: init.jy, jm: init.jm });

  const cells = useMemo(() => {
    const len = jalaliMonthLength(view.jy, view.jm);
    const firstDow = jalaliDow(keyToDate(jKey({ jy: view.jy, jm: view.jm, jd: 1 })));
    const arr: (number | null)[] = Array.from({ length: firstDow }, () => null);
    for (let d = 1; d <= len; d++) arr.push(d);
    return arr;
  }, [view]);

  const moveMonth = (delta: number) => {
    let jm = view.jm + delta;
    let jy = view.jy;
    if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    if (jm < 1) {
      jm = 12;
      jy -= 1;
    }
    setView({ jy, jm });
  };

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب تاریخ (تقویم شمسی)">
      <div className="mb-3 flex items-center justify-between rounded-2xl border border-cborder bg-ccard2 px-2 py-2">
        <button
          onClick={() => moveMonth(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه قبل"
        >
          <ChevronRight size={18} />
        </button>
        <div className="text-sm font-bold">
          {J_MONTHS[view.jm - 1]} {toFa(view.jy)}
        </div>
        <button
          onClick={() => moveMonth(1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه بعد"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[12px] font-semibold text-cmuted">
        {J_WEEKDAYS_SHORT.map((w, i) => (
          <div key={w} className={i === 6 ? "text-cdanger/80" : ""}>
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, idx) => {
          if (d === null) return <div key={`e${idx}`} />;
          const key = jKey({ jy: view.jy, jm: view.jm, jd: d });
          const isSel = key === value;
          const isToday = key === todayKey;
          const dow = idx % 7;
          return (
            <button
              key={key}
              onClick={() => {
                onChange(key);
                onClose();
              }}
              className={
                "num relative flex h-10 items-center justify-center rounded-xl text-[15px] font-semibold transition-all active:scale-90 " +
                (isSel
                  ? "bg-cprimary text-white"
                  : isToday
                    ? "border border-cprimary/60 text-cprimary"
                    : dow === 6
                      ? "text-cdanger/70 hover:bg-ccard2"
                      : "text-csoft hover:bg-ccard2")
              }
            >
              {toFa(d)}
              {isToday && !isSel && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-cprimary" />
              )}
            </button>
          );
        })}
      </div>

      <button
        onClick={() => {
          onChange(todayKey);
          onClose();
        }}
        className="mt-4 w-full rounded-xl border border-cborder bg-ccard2 py-2.5 text-xs font-semibold text-csoft transition-colors hover:text-cprimary"
      >
        رفتن به امروز
      </button>
    </Sheet>
  );
}

const WHEEL_ITEM_H = 44; // ارتفاع هر ردیف چرخ (دید چرخ ۲۲۰px = ۵ ردیف، اسپیسر بالا/پایین ۸۸px = (۲۲۰−۴۴)/۲)

/** گرد کردن دقیقه به مضرب ۵، محدود به بازهٔ ۰۰:۰۰ تا ۲۳:۵۵ */
function snap5(min: number): number {
  return Math.min(23 * 60 + 55, Math.max(0, Math.round(min / 5) * 5));
}

/**
 * چرخ عمودی انتخاب به سبک iOS — کاملاً کنترل‌شده با index.
 * منبع حقیقت، عدد دقیقهٔ موقت در والد است؛ چرخ فقط نمایش/اسکرول است.
 */
function Wheel({
  items,
  index,
  onIndexChange,
  label,
  ariaLabel,
}: {
  items: string[];
  index: number;
  onIndexChange: (idx: number) => void;
  label: string;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const idxRef = useRef(index); // آینهٔ ایندکس برای خواندن داخل هندلرها بدون رندر مجدد
  useLayoutEffect(() => {
    idxRef.current = index;
  }, [index]);
  const rafRef = useRef(0);
  const progRef = useRef(false); // اسکرول برنامه‌ای (پریست/الان/کیبورد) در جریان است
  const lastUserRef = useRef(-1e9); // زمان آخرین اسکرولِ کاربر (برای جلوگیری از درگیری با فلینگ)
  const settleRef = useRef<number | undefined>(undefined);

  // باز شدن شیت = مانت چرخ: اسنپ فوری به مقدار اولیه (فقط هنگام مانت؛ exhaustive-deps در پیکربندی خاموش است)
  useLayoutEffect(() => {
    ref.current?.scrollTo({ top: index * WHEEL_ITEM_H, behavior: "instant" });
  }, []);

  // تغییر index از بیرون (پریست/همین حالا/کیبورد): اسکرول نرم به مقصد
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (Math.round(el.scrollTop / WHEEL_ITEM_H) === index) return; // همین حالا وسط است (اسکرول کاربر)
    if (performance.now() - lastUserRef.current < 120) return; // فلینگ کاربر در جریان است؛ دخالت نکن
    progRef.current = true;
    window.clearTimeout(settleRef.current);
    settleRef.current = window.setTimeout(() => {
      progRef.current = false;
    }, 900);
    el.scrollTo({ top: index * WHEEL_ITEM_H, behavior: "smooth" });
  }, [index]);

  // پاک‌سازی هنگام بستن شیت
  useEffect(
    () => () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.clearTimeout(settleRef.current);
    },
    [],
  );

  // گرفتن کنترل توسط کاربر: لغو اسکرول برنامه‌ای
  const stopProgrammatic = () => {
    if (!progRef.current) return;
    progRef.current = false;
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollTop }); // لغو انیمیشن نرم جاری
  };

  // اسکرول → ایندکس ردیف وسط (rAF-throttled)
  const handleScroll = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = ref.current;
      if (!el) return;
      const idx = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_ITEM_H)));
      if (progRef.current) {
        if (idx === idxRef.current) progRef.current = false; // به مقصد رسید
        return; // مقادیر میانیِ اسکرول برنامه‌ای نادیده گرفته می‌شوند
      }
      lastUserRef.current = performance.now();
      if (idx !== idxRef.current) onIndexChange(idx);
    });
  };

  return (
    <div className="flex-1">
      <div className="relative">
        {/* نوار انتخاب وسط — پشت اعداد، بدون گرفتن لمس */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[44px] -translate-y-1/2 rounded-xl border-y border-cprimary/25 bg-cprimary-soft/70" />
        <div
          ref={ref}
          role="listbox"
          aria-label={ariaLabel}
          tabIndex={0}
          onScroll={handleScroll}
          onTouchStart={stopProgrammatic}
          onPointerDown={stopProgrammatic}
          onWheel={stopProgrammatic}
          className="no-scrollbar relative h-[220px] snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none"
        >
          <div aria-hidden className="h-[88px] shrink-0" />
          {items.map((it, i) => {
            const dist = Math.abs(i - index);
            const sel = dist === 0;
            const near = dist === 1;
            return (
              <button
                key={it}
                type="button"
                role="option"
                aria-selected={sel}
                tabIndex={-1}
                onClick={() => {
                  stopProgrammatic();
                  ref.current?.scrollTo({ top: i * WHEEL_ITEM_H, behavior: "smooth" });
                }}
                className={
                  "num flex h-[44px] w-full snap-center items-center justify-center transition-all duration-200 " +
                  (sel
                    ? "scale-105 text-[18.5px] font-extrabold text-ctext"
                    : near
                      ? "text-[17px] font-semibold text-csoft"
                      : "text-[17px] text-cmuted/60")
                }
              >
                {it}
              </button>
            );
          })}
          <div aria-hidden className="h-[88px] shrink-0" />
        </div>
      </div>
      <div className="mt-1.5 text-center text-[12px] font-semibold text-cmuted">{label}</div>
    </div>
  );
}

export function TimePickerSheet({
  open,
  onClose,
  value,
  onChange,
  /** ردیف «پریست‌های پرکاربرد» پایین برگه — در فرم رویداد پنهان می‌شود */
  showPresets = true,
}: {
  open: boolean;
  onClose: () => void;
  value: number; // دقیقه از نیمه‌شب
  onChange: (min: number) => void;
  showPresets?: boolean;
}) {
  const [temp, setTemp] = useState(value);
  // مقدار موقت هر بار که شیت باز می‌شود از value تازه می‌شود؛ فقط «تایید ساعت» کامیت می‌کند
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setTemp(snap5(value));
  }

  const hour = Math.min(23, Math.max(0, Math.floor(temp / 60)));
  const minIdx = Math.min(11, Math.max(0, Math.round((temp % 60) / 5)));

  const hourItems = useMemo(
    () => Array.from({ length: 24 }, (_, h) => toFa(String(h).padStart(2, "0"))),
    [],
  );
  const minItems = useMemo(
    () => Array.from({ length: 12 }, (_, i) => toFa(String(i * 5).padStart(2, "0"))),
    [],
  );
  const presets = useMemo(() => [450, 480, 540, 630, 690, 840, 960], []);

  const setHour = (h: number) => setTemp(Math.min(23, Math.max(0, h)) * 60 + (temp % 60));
  const setMinuteIdx = (idx: number) => setTemp(hour * 60 + Math.min(11, Math.max(0, idx)) * 5);

  const confirm = () => {
    onChange(temp);
    onClose();
  };

  // الان، گرد شده به پایین تا مضرب ۵ دقیقه
  const setNow = () => {
    const d = new Date();
    setTemp(snap5(d.getHours() * 60 + d.getMinutes()));
  };

  // کیبورد: بالا/پایین = دقیقه، چپ/راست = ساعت (چیدمان عددی LTR: راست = جلو)، Enter = تایید
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirm();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setMinuteIdx(minIdx + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setHour(hour + (e.key === "ArrowRight" ? 1 : -1));
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب ساعت">
      {/* پیش‌نمایش زنده */}
      <div className="flex flex-col items-center pb-1">
        <span className="text-[13px] font-semibold text-cmuted">ساعت انتخاب‌شده</span>
        <span className="num text-[34px] font-extrabold leading-tight text-ctext">{fmtTime(temp)}</span>
        <button
          type="button"
          onClick={setNow}
          className="mt-1 flex items-center gap-1 rounded-full bg-cprimary-soft px-3 py-1 text-[13px] font-bold text-cprimary transition-transform active:scale-95"
        >
          <Clock size={12} />
          همین حالا
        </button>
      </div>

      {/* چرخ ساعت و دقیقه — ترتیب فارسی/عددی «HH:MM»: ساعت سمت چپ، دقیقه سمت راست
          (هم‌راستا با پیش‌نمایش بالای شیت؛ dir=ltr ترتیب ستون‌ها را عددی می‌کند) */}
      <div className="mt-2 flex gap-3" dir="ltr" onKeyDown={onKey}>
        <Wheel items={hourItems} index={hour} onIndexChange={setHour} label="ساعت" ariaLabel="ستون ساعت" />
        <Wheel items={minItems} index={minIdx} onIndexChange={setMinuteIdx} label="دقیقه" ariaLabel="ستون دقیقه" />
      </div>

      {/* پریست‌های پرکاربرد — قابل پنهان‌کردن (فرم رویداد بدون این ردیف است) */}
      {showPresets && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {presets.map((p) => {
            const active = p === temp;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setTemp(p)}
                className={
                  "num shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors " +
                  (active
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft")
                }
              >
                {toFa(minToClock(p))}
              </button>
            );
          })}
        </div>
      )}

      {/* تایید — تنها نقطهٔ کامیت مقدار */}
      <button
        type="button"
        onClick={confirm}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-sm font-bold text-white transition-transform active:scale-[0.98]"
      >
        <Check size={16} />
        تایید ساعت
      </button>
    </Sheet>
  );
}

/** برگه انتخاب تاریخ و ساعت برای «پیشنهاد ساعت جایگزین» */
export function AltTimeSheet({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (dateKey: string, start: number) => void;
}) {
  const todayKey = dateToKey(new Date());
  const [dateKey, setDateKey] = useState(todayKey);
  const [start, setStart] = useState(10 * 60);
  const [pickDate, setPickDate] = useState(false);
  const [pickTime, setPickTime] = useState(false);

  return (
    <>
      <Sheet open={open} onClose={onClose} title="پیشنهاد ساعت جایگزین">
        <div className="space-y-3">
          <button
            onClick={() => setPickDate(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-sm font-semibold"
          >
            <span className="text-cmuted">تاریخ پیشنهادی</span>
            <span className="num text-cprimary">
              {(() => {
                const j = toJalali(keyToDate(dateKey));
                return `${toFa(j.jd)} ${J_MONTHS[j.jm - 1]}`;
              })()}
            </span>
          </button>
          <button
            onClick={() => setPickTime(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-sm font-semibold"
          >
            <span className="text-cmuted">ساعت پیشنهادی</span>
            <span className="num text-cprimary">{fmtTime(start)}</span>
          </button>
          <button
            onClick={() => {
              onSubmit(dateKey, start);
              onClose();
            }}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-sm font-bold text-white transition-transform active:scale-[0.98]"
          >
            <Check size={16} />
            ارسال پیشنهاد به فرستنده
          </button>
        </div>
      </Sheet>
      <JalaliDatePicker
        open={pickDate}
        onClose={() => setPickDate(false)}
        value={dateKey}
        onChange={setDateKey}
      />
      <TimePickerSheet
        open={pickTime}
        onClose={() => setPickTime(false)}
        value={start}
        onChange={setStart}
      />
    </>
  );
}

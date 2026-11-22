"use client";

// چرخ عمودی انتخاب به سبک iOS — موتور مشترک برگه‌های ساعت (بازآرایی P3؛ فقط جابجایی)

import { useEffect, useLayoutEffect, useRef } from "react";

export const WHEEL_ITEM_H = 44; // ارتفاع هر ردیف چرخ (دید چرخ ۲۲۰px = ۵ ردیف، اسپیسر بالا/پایین ۸۸px = (۲۲۰−۴۴)/۲)

/** گرد کردن دقیقه به مضرب ۵، محدود به بازهٔ ۰۰:۰۰ تا ۲۳:۵۵ */
export function snap5(min: number): number {
  return Math.min(23 * 60 + 55, Math.max(0, Math.round(min / 5) * 5));
}

/**
 * چرخ عمودی انتخاب به سبک iOS — کاملاً کنترل‌شده با index.
 * منبع حقیقت، عدد دقیقهٔ موقت در والد است؛ چرخ فقط نمایش/اسکرول است.
 */
export function Wheel({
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

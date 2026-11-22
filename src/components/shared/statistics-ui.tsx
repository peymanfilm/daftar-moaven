"use client";

// ============================================================================
// کیت رابط آماری — اجزای مشترک «طراحی قالب»، «ثبت اطلاعات» و «نمای کلی»
//
// چرا جدا: هر سه محیط به همان اجزای پایه نیاز دارند — نوار گام، مسیر پیمایش،
// کارت انتخاب، کارت شاخص و نوار سهم. تکرار آن‌ها ظاهر سه محیط را از هم دور
// می‌کرد و صفحه‌ها تک‌رنگ می‌شدند.
//
// الزامات طراحی که اینجا رعایت شده:
//   • تخت: هیچ سایه یا گرادیانی نیست؛ عمق فقط با border و رنگ نرم.
//   • رنگ از توکن‌های globals.css (--a1..--a5) می‌آید، نه hex در کامپوننت.
//   • RTL و راست‌چین.
//   • انتخاب فعلی علاوه بر رنگ، با متن/علامت مشخص می‌شود (دسترس‌پذیری).
//   • اقلام لمسی دست‌کم ۴۴ پیکسل.
//   • احترام به prefers-reduced-motion (کلاس‌های rise/grow-x در globals.css).
// ============================================================================

import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { toFa } from "@/lib/format";

export const uiField =
  "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext placeholder:text-cmuted focus:outline-none focus-visible:border-cprimary";
export const uiPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-cprimary px-5 text-sm font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-50";
export const uiSecondary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard px-4 text-sm font-bold text-ctext transition-colors hover:border-cprimary disabled:opacity-50";
export const uiQuiet =
  "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-csoft transition-colors hover:text-cprimary disabled:opacity-50";
export const uiCard = "rounded-2xl border border-cborder bg-ccard p-4";
export const uiLabel = "mb-1.5 block text-xs font-bold text-csoft";

// ─── پالت تأکیدی ────────────────────────────────────────────────────────────
// پنج رنگ تخت (آبی، بنفش، کهربایی، صورتی، سبز) برای شکستن تک‌رنگی صفحه.
// هر رنگ سه نقش دارد: متن، زمینهٔ نرم، و لبه — تا روی هر دو تم خوانا بماند.

export type Accent = 1 | 2 | 3 | 4 | 5;

export const ACCENT: Record<
  Accent,
  { text: string; soft: string; border: string; solid: string; bar: string }
> = {
  1: { text: "text-ca1", soft: "bg-ca1-soft", border: "border-ca1-line", solid: "bg-ca1", bar: "bg-ca1" },
  2: { text: "text-ca2", soft: "bg-ca2-soft", border: "border-ca2-line", solid: "bg-ca2", bar: "bg-ca2" },
  3: { text: "text-ca3", soft: "bg-ca3-soft", border: "border-ca3-line", solid: "bg-ca3", bar: "bg-ca3" },
  4: { text: "text-ca4", soft: "bg-ca4-soft", border: "border-ca4-line", solid: "bg-ca4", bar: "bg-ca4" },
  5: { text: "text-ca5", soft: "bg-ca5-soft", border: "border-ca5-line", solid: "bg-ca5", bar: "bg-ca5" },
};

/** چرخش رنگ‌ها بر اساس اندیس — تا کارت‌های هم‌سطح رنگ‌های متفاوت بگیرند */
export const cycleAccent = (index: number): Accent => ((index % 5) + 1) as Accent;

// ─── عدد شمارشی ────────────────────────────────────────────────────────────
// چرا: عدد وقتی از صفر بالا می‌رود، چشم کاربر را به خودش می‌کشد و حس زنده
// بودن داشبورد را می‌سازد. با «کاهش حرکت» بی‌درنگ مقدار نهایی نمایش داده می‌شود.

export function CountUp({
  value,
  duration = 700,
  className = "",
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [shown, setShown] = useState(value);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // کاهش حرکت — پرش به مقدار نهایی در callback (فراخوانی همگام setState در effect مجاز نیست)
      queueMicrotask(() => setShown(value));
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      if (start === null) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  return <span className={`num ${className}`}>{toFa(Math.round(shown))}</span>;
}

/** نوار گام — همیشه می‌گوید کجاییم و چند گام مانده */
export function StepBar({
  steps,
  current,
  onGo,
}: {
  steps: string[];
  current: number;
  onGo?: (index: number) => void;
}) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="گام‌ها">
      {steps.map((title, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={title} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onGo ? () => onGo(index) : undefined}
              disabled={!onGo || index > current}
              aria-current={active ? "step" : undefined}
              className={
                "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors " +
                (onGo && index <= current ? "" : "cursor-default ") +
                (active
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : done
                    ? "border-cborder bg-ccard text-csoft"
                    : "border-cborder bg-ccard text-cmuted")
              }
            >
              <span
                className={
                  "num flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] " +
                  (active
                    ? "bg-cprimary text-white"
                    : done
                      ? "bg-cprimary-soft text-cprimary"
                      : "bg-ccard2 text-cmuted")
                }
              >
                {done ? <Check size={12} aria-hidden /> : toFa(index + 1)}
              </span>
              <span>{title}</span>
            </button>
            {index < steps.length - 1 && <span aria-hidden="true" className="h-px w-3 bg-cborder" />}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * مسیر پیمایش — «پژوهشگران / داخل ایران / غیرفعال».
 *
 * چرا هر بخش دکمه است: کاربر باید بتواند با انتخاب هر بخش مسیر به همان
 * سطح برگردد. اگر مقدار وارد‌شده از بین برود، فراخوان پیش از تغییر هشدار
 * می‌دهد (onNavigate مسئول آن است).
 */
export function Breadcrumb({
  segments,
  onNavigate,
  trailing,
}: {
  segments: { id: string; title: string }[];
  onNavigate?: (index: number) => void;
  trailing?: ReactNode;
}) {
  return (
    <nav aria-label="مسیر انتخاب‌شده" className="flex flex-wrap items-center gap-1">
      {segments.map((segment, index) => {
        const last = index === segments.length - 1;
        return (
          <span key={segment.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={onNavigate ? () => onNavigate(index) : undefined}
              disabled={!onNavigate || last}
              className={
                "min-h-8 rounded-lg px-1.5 text-[13px] leading-6 " +
                (last
                  ? "font-extrabold text-ctext"
                  : "font-bold text-csoft underline decoration-cborder underline-offset-4")
              }
            >
              {segment.title}
            </button>
            {!last && <ChevronLeft size={14} className="text-cmuted" aria-hidden />}
          </span>
        );
      })}
      {trailing}
    </nav>
  );
}

/**
 * کارت انتخاب یک گزینه در مرحلهٔ دسته.
 *
 * چرا دکمهٔ بزرگ و نه منوی کشویی: کاربر باید فقط زیرعنوان‌های مستقیم را
 * ببیند و یکی را انتخاب کند. «چند منوی کشویی با برچسب سطح اول/دوم» طبق
 * درخواست ممنوع است.
 */
export function ChoiceCard({
  title,
  hint,
  selected,
  onClick,
  icon,
}: {
  title: string;
  hint?: string;
  selected?: boolean;
  onClick: () => void;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-start transition-colors " +
        (selected ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary")
      }
    >
      <span className="min-w-0">
        <span className="flex items-center gap-2">
          {icon}
          <span className="block truncate text-sm font-bold text-ctext">{title}</span>
        </span>
        {hint && <span className="mt-0.5 block text-xs font-semibold text-cmuted">{hint}</span>}
      </span>
      <span className="flex shrink-0 items-center gap-2">
        {selected && (
          <span className="text-xs font-bold text-cprimary" aria-hidden="true">
            انتخاب شد
          </span>
        )}
        <ChevronLeft size={16} className="text-cmuted" aria-hidden />
      </span>
    </button>
  );
}

/** هشدار/خطای درون‌خطی — کنار همان موضوع، نه در انتهای صفحه */
export function InlineNotice({
  tone,
  children,
}: {
  tone: "error" | "info" | "success";
  children: ReactNode;
}) {
  const styles =
    tone === "error"
      ? "border-cdanger/40 bg-cdanger/5 text-cdanger"
      : tone === "success"
        ? "border-cprimary/40 bg-cprimary-soft text-cprimary"
        : "border-cborder bg-ccard2 text-csoft";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-xl border px-3 py-2.5 text-[13px] font-semibold leading-6 ${styles}`}
    >
      {children}
    </div>
  );
}

/** حالت خالی با راهنمای اقدام بعدی */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-cborder bg-ccard p-6 text-center">
      <p className="text-sm font-extrabold text-ctext">{title}</p>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] font-semibold leading-6 text-cmuted">{description}</p>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

/** دکمهٔ بازگشت — در RTL فلش راست */
export function BackButton({ onClick, label = "بازگشت" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className={uiQuiet}>
      <ChevronRight size={16} aria-hidden />
      {label}
    </button>
  );
}

/** دکمهٔ ادامه با فلش چپ (پیشروی در RTL) */
export function ContinueButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={uiPrimary}>
      {children}
      <ChevronLeft size={16} aria-hidden />
    </button>
  );
}

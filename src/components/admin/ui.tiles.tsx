"use client";

// کارت‌ها و کاشی‌های داشبورد پنل مدیریت — از ui.tsx جدا شده
// (فقط-جابه‌جایی، بدون تغییر رفتار)

import { ArrowLeft } from "lucide-react";
import { toFa } from "@/lib/format";

// ---------------------------------------------------------------------------
// کارت سنجه (StatTile) — واحد پایهٔ داشبورد پنل
//
// قواعد طراحی اعمال‌شده:
//   • تایپ‌اسکیل ثابت: برچسب ۱۱ / مقدار ۳۰ / راهنما ۱۰٫۵ (مقیاس ۱۲٫۱۴٫۱۶٫۲۴٫۳۲)
//   • ارتفاع حداقلی ۱۰۴px و پدینگ ۱۶ → ریتم فاصله‌گذاری ۸
//   • رنگ فقط از توکن‌ها؛ رنگ معنایی تنها روی عدد و آیکون، نه پس‌زمینهٔ کامل
//   • فوکوس قابل‌مشاهده با outline (بدون سایه — قاعدهٔ Flat پروژه)
//   • تمام کارت کلیک‌پذیر است و aria-label عدد را می‌خواند
// ---------------------------------------------------------------------------

export type TileTone = "primary" | "warn" | "danger" | "success" | "info" | "neutral";

const TILE_TONES: Record<TileTone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 14%, transparent)" },
  danger: { color: "var(--danger)", soft: "color-mix(in srgb, var(--danger) 12%, transparent)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 14%, transparent)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 14%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 12%, transparent)" },
};

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  onClick,
  active = false,
  big = false,
}: {
  label: string;
  value: number | string | undefined;
  hint?: string;
  icon: React.ReactNode;
  tone?: TileTone;
  onClick?: () => void;
  active?: boolean;
  /** مقیاس بزرگ‌تر — فقط برای صفحهٔ اصلی پنل (داشبورد بدون تغییر می‌ماند) */
  big?: boolean;
}) {
  const t = TILE_TONES[tone];
  const shown = value === undefined ? "—" : typeof value === "number" ? toFa(value) : value;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value === undefined ? "در حال بارگذاری" : shown}`}
      aria-pressed={active || undefined}
      className={`flex min-h-[92px] w-full cursor-pointer items-center gap-3 rounded-2xl border bg-ccard p-4 text-right transition-colors ${
        active ? "border-cprimary" : "border-cborder hover:border-cprimary/50"
      } focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary`}
    >
      <span
        className={`flex ${big ? "h-12 w-12" : "h-11 w-11"} shrink-0 items-center justify-center rounded-xl`}
        style={{ background: t.soft, color: t.color }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className={`w-full truncate ${big ? "text-[14px]" : "text-[13px]"} font-bold text-cmuted`}>{label}</span>
        <span className={`num w-full ${big ? "text-[34px]" : "text-[32px]"} font-black leading-[1.15] tracking-tight`} style={{ color: t.color }}>
          {shown}
        </span>
        <span className={`w-full truncate ${big ? "h-4 text-[13px] leading-4" : "h-[14px] text-[12px] leading-[14px]"} text-cmuted`}>
          {hint ?? ""}
        </span>
      </span>
    </button>
  );
}

/** عنوان بخش — سلسله‌مراتب h2/h3 با توضیح کوتاه و اکشن اختیاری */
export function SectionTitle({
  title,
  subtitle,
  action,
  titleClassName,
  subtitleClassName,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  titleClassName?: string;
  subtitleClassName?: string;
}) {
  return (
    <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
      <div className="min-w-0">
        <h2 className={`text-[15.5px] font-extrabold text-ctext ${titleClassName ?? ""}`}>{title}</h2>
        {subtitle && <p className={`mt-0.5 text-[12.5px] text-cmuted ${subtitleClassName ?? ""}`}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** دکمهٔ میان‌بر فشرده — ارتفاع ۴۸px، آیکون ۲۸px، برچسب ۱۱٫۵ */
export function ShortcutTile({
  icon,
  label,
  onClick,
  tone = "primary",
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tone?: TileTone;
}) {
  const t = TILE_TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/50 hover:bg-ccard focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
    >
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
        style={{ background: t.soft, color: t.color }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="truncate text-[13.5px] font-bold text-csoft">{label}</span>
    </button>
  );
}

/** کاشی مربعی دسترسی سریع — مربع، هم‌تراز و با تمایز بصری */
export function QuickTile({
  icon,
  label,
  hint,
  tone = "primary",
  emphasized = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  tone?: TileTone;
  /** دو مدخل پرکاربرد با آیکون توپر و پس‌زمینهٔ نرم برجسته می‌شوند */
  emphasized?: boolean;
  onClick: () => void;
}) {
  const t = TILE_TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={hint ? `${label} — ${hint}` : label}
      style={
        emphasized
          ? { borderColor: `color-mix(in srgb, ${t.color} 45%, transparent)`, background: t.soft }
          : undefined
      }
      className={
        "group flex aspect-square cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border p-2 text-center transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary " +
        (emphasized ? "hover:brightness-110" : "border-cborder bg-ccard2 hover:border-cprimary/50 hover:bg-ccard")
      }
    >
      <span
        className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105"
        style={
          emphasized
            ? { background: t.color, color: "#fff" }
            : { background: t.soft, color: t.color }
        }
        aria-hidden
      >
        {icon}
      </span>
      <span className="line-clamp-2 px-1 text-[14px] font-bold leading-4 text-ctext">{label}</span>
      <span className="num h-3 text-[11.5px] leading-3 text-cmuted">{hint ?? ""}</span>
    </button>
  );
}

/**
 * کاشی بنتو — سه مقیاس برای شکستن یکنواختی
 *
 * مبنا: سبک «Bento Box Grid» از ui-ux-pro-max — کارت‌های ماژولار با اندازه‌های
 * متفاوت (1×1، 2×1، 2×2) و سلسله‌مراتب روشن. تنها انحراف از آن سبک: حذف سایه
 * (قاعدهٔ Flat پروژه) و جایگزینی با border و تُنال رنگی.
 */
export function BentoTile({
  icon,
  label,
  value,
  hint,
  tone = "primary",
  size = "md",
  onClick,
  className = "",
}: {
  icon: React.ReactNode;
  label: string;
  /** عدد بزرگ فقط در کاشی بزرگ */
  value?: number | string;
  hint?: string;
  tone?: TileTone;
  size?: "lg" | "md" | "wide" | "square";
  onClick: () => void;
  className?: string;
}) {
  const t = TILE_TONES[tone];
  const base =
    "group cursor-pointer rounded-2xl border transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary";
  const shell = "border-cborder bg-ccard2 hover:border-cprimary/50 hover:bg-ccard";

  if (size === "lg") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={value === undefined ? label : `${label}: ${typeof value === "number" ? toFa(value) : value}`}
        className={`${base} ${shell} flex flex-col justify-between p-4 text-right ${className}`}
      >
        <span className="flex w-full items-start justify-between gap-2">
          <span
            className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ background: t.soft, color: t.color }}
            aria-hidden
          >
            {icon}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg text-cmuted transition-transform group-hover:-translate-x-0.5" aria-hidden>
            <ArrowLeft size={15} />
          </span>
        </span>
        <span className="mt-2 block">
          {value !== undefined && (
            <span className="num block text-[30px] font-black leading-none" style={{ color: t.color }}>
              {typeof value === "number" ? toFa(value) : value}
            </span>
          )}
          <span className="mt-1 block text-[16px] font-extrabold text-ctext">{label}</span>
          {hint && <span className="num mt-0.5 block truncate text-[13px] text-cmuted">{hint}</span>}
        </span>
      </button>
    );
  }

  if (size === "wide") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`${base} ${shell} flex items-center gap-2.5 px-3.5 py-2.5 text-right ${className}`}
      >
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
          style={{ background: t.soft, color: t.color }}
          aria-hidden
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-csoft">{label}</span>
        {hint && <span className="num shrink-0 text-[12px] text-cmuted">{hint}</span>}
      </button>
    );
  }

  if (size === "square") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={hint ? `${label} — ${hint}` : label}
        className={`${base} ${shell} flex flex-col items-center justify-center gap-2.5 rounded-2xl p-3 text-center ${className}`}
      >
        <span
          className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105"
          style={{ background: t.soft, color: t.color }}
          aria-hidden
        >
          {icon}
        </span>
        <span className="line-clamp-2 text-[14.5px] font-extrabold leading-[1.3] text-ctext">{label}</span>
        {hint && <span className="num text-[12px] leading-none text-cmuted">{hint}</span>}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`${base} ${shell} flex flex-col items-center justify-center gap-1 p-1 text-center ${className}`}
    >
      <span
        className="flex h-7 w-7 items-center justify-center rounded-lg transition-transform group-hover:scale-105"
        style={{ background: t.soft, color: t.color }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="line-clamp-1 px-0.5 text-[12px] font-bold leading-4 text-ctext">{label}</span>
      {hint && <span className="num h-3 text-[10px] leading-3 text-cmuted">{hint}</span>}
    </button>
  );
}

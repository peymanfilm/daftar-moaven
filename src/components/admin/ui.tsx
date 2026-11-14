"use client";

// اجزای مشترک پنل مدیریت — تخت، توکن‌محور و RTL
//
// همهٔ رنگ‌ها از توکن‌های globals.css می‌آیند (بدون hex هاردکد، بدون گرادیان و
// بدون سایه — مطابق قواعد دائمی طراحی پروژه).

import { ArrowLeft, X, Loader2 } from "lucide-react";
import { toFa } from "@/lib/format";
import { pushBackHandler } from "@/lib/back-handler";
import { useEffect } from "react";

export function AdminCard({
  children,
  className = "",
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
} & React.ComponentProps<"section">) {
  return (
    <section className={`rounded-2xl border border-cborder bg-ccard ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
      <div className="min-w-0">
        <h2 className="text-[16px] font-extrabold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-cmuted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

type ButtonTone = "primary" | "ghost" | "danger" | "success";

export function AdminButton({
  children,
  onClick,
  tone = "ghost",
  disabled,
  busy,
  type = "button",
  className = "",
  ...rest
}: {
  children: React.ReactNode;
  onClick?: () => void;
  tone?: ButtonTone;
  disabled?: boolean;
  busy?: boolean;
  type?: "button" | "submit";
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "disabled" | "type" | "className" | "children">) {
  const tones: Record<ButtonTone, string> = {
    primary: "bg-cprimary text-white hover:opacity-90",
    ghost: "border border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 hover:text-cprimary",
    danger: "border border-cdanger/40 bg-cdanger/10 text-cdanger hover:bg-cdanger/15",
    success: "border border-csuccess/40 bg-csuccess/10 text-csuccess hover:bg-csuccess/20",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || busy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[14px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}
      {...rest}
    >
      {busy && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "primary" | "success" | "warn" | "danger";
}) {
  const tones = {
    neutral: "bg-cmuted/15 text-csoft",
    primary: "bg-cprimary-soft text-cprimary",
    success: "bg-csuccess/12 text-csuccess",
    warn: "bg-cwarn/12 text-cwarn",
    danger: "bg-cdanger/12 text-cdanger",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Field({
  label,
  children,
  hint,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-bold text-csoft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] text-cmuted">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-semibold text-ctext outline-none transition-colors placeholder:text-cmuted/70 focus:border-cprimary/60";

export function AdminInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function AdminTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`slim-scroll min-h-[80px] ${inputClass} ${props.className ?? ""}`}
    />
  );
}

export function AdminSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

/** دیالوگ تخت — بدون سایه و بدون گرادیان */
export function AdminDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
  /** نوار اقدامات ثابت زیر محتوای اسکرول‌شونده — دکمه‌های ثبت/انصراف همیشه دیده می‌مانند */
  footer?: React.ReactNode;
}) {
  // دکمهٔ بازگشت اندروید: اول دیالوگ باز بسته می‌شود
  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:items-center" role="dialog" aria-modal>
      <div className="fixed inset-0 bg-black/75" onClick={onClose} />
      <div
        className={`relative my-auto w-full ${wide ? "max-w-3xl 2xl:max-w-4xl" : "max-w-lg"} rounded-2xl border border-cborder bg-ccard-solid`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-cborder px-4 py-3">
          <div className="min-w-0">
            <h3 className="text-[16px] font-extrabold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[13px] text-cmuted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-ctext"
            aria-label="بستن"
          >
            <X size={15} />
          </button>
        </header>
        <div className="slim-scroll max-h-[70dvh] overflow-y-auto px-4 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-cborder px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: React.ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
        {icon}
      </span>
      <p className="text-[15px] font-bold text-csoft">{title}</p>
      {hint && <p className="text-[13px] text-cmuted">{hint}</p>}
    </div>
  );
}

/** پوستهٔ جدول — اسکرول افقی روی صفحه‌های باریک */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="slim-scroll overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-right">{children}</table>
    </div>
  );
}

export function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-cborder px-3 py-2.5 text-[13px] font-bold whitespace-nowrap text-cmuted ${className}`}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className = "",
  ...rest
}: { children: React.ReactNode; className?: string } & React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`border-b border-cborder/60 px-3 py-2.5 text-[14px] font-semibold align-middle ${className}`} {...rest}>
      {children}
    </td>
  );
}

export function AdminPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cborder px-4 py-3">
      <p className="text-[13px] text-cmuted">
        تعداد: {total} مورد — صفحه {safePage} از {pageCount}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه قبل"
        >
          «
        </button>
        {Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
          let p = i + 1;
          if (pageCount > 5) {
            const start = Math.max(1, Math.min(safePage - 2, pageCount - 4));
            p = start + i;
          }
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] rounded-lg px-2 py-1 text-[13px] font-bold transition-colors ${
                safePage === p
                  ? "bg-cprimary text-white"
                  : "border border-cborder bg-ccard2 text-csoft hover:text-cprimary"
              }`}
            >
              {p}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onPageChange(Math.min(pageCount, safePage + 1))}
          disabled={safePage >= pageCount}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary disabled:opacity-40"
          aria-label="صفحه بعد"
        >
          »
        </button>
      </div>
    </div>
  );
}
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

"use client";

// زیرکامپوننت‌های خالص فرم رویداد — از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۱)
import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { ACCENTS, type AccentTone } from "./constants";
/** کارت مرحله — نوار رنگی تأکید در لبه، سربرگ روشن، بدون تاشو (نمایش فقط در مرحلهٔ فعال) */
export function Section({
  id,
  open,
  tone,
  icon,
  title,
  hint,
  status,
  children,
}: {
  id: string;
  open: boolean;
  /** سازگاری با فراخوانی‌های قبلی — دیگر استفاده نمی‌شود */
  onToggle?: () => void;
  tone: AccentTone;
  icon: ReactNode;
  title: string;
  hint?: string;
  status?: string;
  children: ReactNode;
}) {
  if (!open) return null;
  const accent = ACCENTS[tone];
  return (
    <section className="overflow-hidden rounded-2xl border border-cborder bg-ccard shadow-[0_1px_3px_rgba(0,0,0,0.05)]">
      <header className="relative flex items-center gap-3 px-3.5 py-3">
        <span
          className="absolute inset-y-0 start-0 w-[3px]"
          style={{ background: accent.color }}
          aria-hidden
        />
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ background: accent.soft, color: accent.color }}
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[13.5px] font-black text-ctext">{title}</h3>
            {status && (
              <span
                className="max-w-[45%] truncate rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                style={{ background: accent.soft, color: accent.color }}
              >
                {status}
              </span>
            )}
          </div>
          {hint && <p className="mt-0.5 truncate text-[11.5px] font-semibold text-cmuted">{hint}</p>}
        </div>
      </header>
      <div id={`meeting-sec-${id}`} className="space-y-3 border-t border-cborder px-3.5 py-3.5">
        {children}
      </div>
    </section>
  );
}

/** ردیف خلاصه در ستون کنار */
export function SummaryRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-[12px] font-semibold text-csoft">
      <span className="text-cmuted" aria-hidden>
        {icon}
      </span>
      {children}
    </p>
  );
}

/** کلید تعویضی (سوییچ) — دسترس‌پذیر، بدون سایه */
export function ToggleRow({
  checked,
  onChange,
  icon,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: ReactNode;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={
        "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition-colors " +
        (checked ? "border-cprimary/45 bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary/40")
      }
    >
      <span
        className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (checked ? "text-cprimary" : "text-cmuted")}
        style={{ background: "color-mix(in srgb, currentColor 12%, transparent)" }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-ctext">{label}</span>
        {description && <span className="mt-0.5 block text-[11.5px] font-semibold text-cmuted">{description}</span>}
      </span>
      <span
        className={
          "relative h-5 w-9 shrink-0 rounded-full transition-colors " + (checked ? "bg-cprimary" : "bg-cmuted/35")
        }
        aria-hidden
      >
        <span
          className={
            "absolute top-0.5 h-4 w-4 rounded-full bg-ccard-solid transition-all " +
            (checked ? "start-[18px]" : "start-0.5")
          }
        />
      </span>
    </button>
  );
}

/** خطای درون‌فرمی — کنار همان فیلد */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 flex items-start gap-1 text-[11.5px] font-bold text-cdanger">
      <AlertTriangle size={11} className="mt-0.5 shrink-0" aria-hidden />
      {children}
    </p>
  );
}

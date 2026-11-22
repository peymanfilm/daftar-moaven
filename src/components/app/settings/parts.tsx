"use client";

// اجزای نمایشی ردیف/گروه تنظیمات — از SettingsScreen جدا شده (طرح تقسیم، ردیف ۱۲)
import { ChevronLeft } from "lucide-react";
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 mt-4 px-1 text-[11px] font-bold text-cmuted">{children}</p>;
}

/** کارت گروه با ردیف‌های جدا‌شده — کلید خلوت‌ماندن صفحه */
export function Group({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-cborder bg-ccard divide-y divide-cborder">
      {children}
    </div>
  );
}

export function Row({
  icon: Icon,
  tone,
  title,
  sub,
  action,
  onClick,
  danger,
  chevron,
}: {
  icon: React.ElementType;
  tone: string;
  title: string;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  chevron?: boolean;
}) {
  const clickable = !!onClick;
  return (
    <div
      {...(clickable
        ? {
            role: "button" as const,
            tabIndex: 0,
            onClick,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            },
          }
        : {})}
      className={
        "flex min-h-[60px] items-center gap-3 px-3.5 py-2.5 " +
        (clickable
          ? `cursor-pointer transition-colors ${danger ? "hover:bg-cdanger/5" : "hover:bg-ccard2/60"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 focus-visible:ring-inset`
          : "")
      }
      aria-label={clickable ? title : undefined}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ color: danger ? "var(--danger)" : tone, background: danger ? "color-mix(in srgb, var(--danger) 12%, transparent)" : `color-mix(in srgb, ${tone} 13%, transparent)` }}
        aria-hidden
      >
        <Icon size={17} strokeWidth={1.9} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className={"text-[14px] font-extrabold leading-5 " + (danger ? "text-cdanger" : "text-ctext")}>{title}</h3>
        {sub && <p className="mt-0.5 text-[11.5px] font-semibold leading-[1.45] text-cmuted">{sub}</p>}
      </div>
      {action}
      {chevron && <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />}
    </div>
  );
}

/* ---------------- صفحهٔ تنظیمات ---------------- */


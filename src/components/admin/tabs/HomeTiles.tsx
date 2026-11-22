"use client";

// کاشی‌های آمار و میان‌بر صفحهٔ اصلی پنل — از HomeTab جدا شده
// (فقط جابه‌جایی کد بدون تغییر رفتار).

import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { toFa } from "@/lib/format";

type Tone = "primary" | "success" | "warn" | "danger" | "info" | "neutral";

const TONES: Record<Tone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 13%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 13%, transparent)" },
  danger: { color: "var(--danger)", soft: "color-mix(in srgb, var(--danger) 12%, transparent)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 13%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 11%, transparent)" },
};

export function StatTile({
  icon,
  label,
  value,
  hint,
  tone = "neutral",
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: number | string | undefined;
  hint?: string;
  tone?: Tone;
  onClick: () => void;
}) {
  const t = TONES[tone];
  const shown = value === undefined ? "—" : typeof value === "number" ? toFa(value) : value;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[116px] cursor-pointer flex-col rounded-[22px] border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: t.soft, color: t.color }} aria-hidden>
          {icon}
        </span>
        <ArrowLeft size={15} className="text-cmuted opacity-0 transition group-hover:opacity-100" aria-hidden />
      </div>
      <div className="mt-auto">
        <span className="num block text-[36px] font-black leading-none tracking-tight" style={{ color: t.color }}>
          {shown}
        </span>
        <span className="mt-1 block truncate text-[12.5px] font-bold text-csoft">{label}</span>
        <span className="mt-0.5 block truncate text-[11px] text-cmuted">{hint ?? ""}</span>
      </div>
    </button>
  );
}

export function ShortcutChip({
  icon,
  label,
  tone,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tone: Tone;
  onClick: () => void;
}) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-ccard2 px-2.5 py-2 text-right transition-colors hover:bg-ccard2/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: t.soft, color: t.color }} aria-hidden>
        {icon}
      </span>
      <span className="truncate text-[12px] font-bold text-csoft">{label}</span>
    </button>
  );
}

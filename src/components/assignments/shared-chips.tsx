"use client";

// چیپ‌های وضعیت و شاخص KPI — بخش مشترک فهرست تکالیف (استخراج‌شده از shared)

import { toFa } from "@/lib/format";

// ---------------- چیپ وضعیت ----------------

export type ChipTone = "late" | "soon" | "ok" | "warn" | "success" | "danger" | "muted" | "primary";

/** کلاس چیپ برای هر لحن — همیشه همراه متن/نماد استفاده می‌شود (رنگ تنها کافی نیست) */
export function chipToneClass(tone: ChipTone): string {
  switch (tone) {
    case "late":
    case "danger":
      return "bg-cdanger/10 text-cdanger";
    case "soon":
    case "warn":
      return "bg-cwarn/10 text-cwarn";
    case "ok":
    case "success":
      return "bg-csuccess/10 text-csuccess";
    case "primary":
      return "bg-cprimary-soft text-cprimary";
    default:
      return "bg-cmuted/10 text-cmuted";
  }
}

export function StatusChip({ label, tone }: { label: string; tone: ChipTone }) {
  return (
    <span className={"shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold " + chipToneClass(tone)}>
      {label}
    </span>
  );
}

// ---------------- چیپ شاخص قابل‌کلیک (KPI) ----------------

export function KpiChip({
  label,
  count,
  tone = "muted",
  selected,
  onClick,
}: {
  label: string;
  count: number;
  tone?: ChipTone;
  selected?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!selected}
      className={
        "flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-right transition-all active:scale-[0.97] " +
        (selected
          ? "border-cprimary bg-cprimary-soft"
          : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <span className={"num text-[17px] font-extrabold leading-none " + (selected ? "text-cprimary" : toneTextColor(tone))}>
        {toFa(count)}
      </span>
      <span className="text-[12.5px] font-bold leading-4 text-cmuted">{label}</span>
    </button>
  );
}

function toneTextColor(tone: ChipTone): string {
  switch (tone) {
    case "late":
    case "danger":
      return "text-cdanger";
    case "soon":
    case "warn":
      return "text-cwarn";
    case "ok":
    case "success":
      return "text-csuccess";
    case "primary":
      return "text-cprimary";
    default:
      return "text-ctext";
  }
}

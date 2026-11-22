"use client";

// کاشی آمار تب تکالیف — از AssignmentsTab به‌صورت مکانیکی منتقل شده است
// (منطق و شناسه‌ها دست‌خورده).

import { toFa } from "@/lib/format";

export function AnalyticsTile({
  label,
  value,
  tone,
  onClick,
  active,
}: {
  label: string;
  value: number;
  tone: string;
  /** اگر داده شود، کاشی کلیک‌پذیر است و همان فیلتر را اعمال/برداشته می‌کند */
  onClick?: () => void;
  /** حالت فعال — فیلتر متناظر همین کاشی در حال اعمال است */
  active?: boolean;
}) {
  const cls =
    "rounded-2xl border bg-ccard px-4 py-3 text-right transition-colors " +
    (active
      ? "border-cprimary bg-cprimary-soft/50 "
      : onClick
        ? "border-cborder cursor-pointer hover:border-cprimary/50 "
        : "border-cborder ");
  const body = (
    <>
      <p className={`num text-[23px] font-extrabold leading-7 ${tone}`}>{toFa(value)}</p>
      <p className="mt-0.5 text-[12.5px] text-cmuted">
        {label}
        {onClick && <span className="mr-1 text-[11px] font-bold text-cprimary/70">{active ? " — فعال" : " — کلیک"}</span>}
      </p>
    </>
  );
  if (!onClick) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active || undefined}
      aria-label={`${label}: ${toFa(value)} — ${active ? "برای حذف فیلتر بزنید" : "برای اعمال فیلتر بزنید"}`}
      className={cls}
    >
      {body}
    </button>
  );
}

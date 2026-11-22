"use client";

// اتم‌های طراحی صفحهٔ خانه — جدا شده از HomeScreen (جابه‌جایی صرف کد)
// پالت معنایی توکن‌محور، لایهٔ تُنال تخت و دو اتم Kpi و Tile

import { toFa } from "@/lib/format";

/** پالت معنایی توکن‌محور — رنگ‌ها فقط از متغیرهای تم می‌آیند */
export const C = {
  primary: "var(--primary)",
  indigo: "var(--indigo)",
  cyan: "var(--cyan)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
} as const;

/** لایهٔ تُنال تخت: رنگ متن + پس‌زمینهٔ نرمِ هم‌خانواده (بدون hex و سایه) */
export function tonal(color: string): { color: string; background: string } {
  return { color, background: `color-mix(in srgb, ${color} 14%, transparent)` };
}

/** سنجهٔ نبض امروز — خانه‌ای از نوار چهارستونهٔ یک‌کارته؛ رنگ فقط وقتی مقدار > صفر */
export function Kpi({
  label,
  value,
  color,
  onClick,
}: {
  label: string;
  value: number;
  color?: string;
  onClick: () => void;
}) {
  const activeColor = value > 0 && color ? color : undefined;
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1.5 border-r border-cborder px-1 py-2.5 text-center transition-colors first:border-r-0 hover:bg-ccard2/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-cprimary/40 active:scale-[0.98]"
    >
      <span
        className={"num text-[18px] font-extrabold leading-none " + (activeColor ? "" : "text-cmuted")}
        style={activeColor ? { color: activeColor } : undefined}
      >
        {toFa(value)}
      </span>
      <span className="text-[10.5px] font-bold leading-[1.35] text-cmuted">{label}</span>
    </button>
  );
}

/** کاشی لانچر ماژول — آیکن تُنال مربع‌گرد + نشان تعداد در گوشه */
export function Tile({
  title,
  icon: Icon,
  color,
  badge,
  onClick,
}: {
  title: string;
  icon: React.ElementType;
  color: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={`ورود به ${title}`}
      className="flex h-[92px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard px-2 transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      <span className="relative flex h-11 w-11 items-center justify-center rounded-xl" style={tonal(color)}>
        <Icon size={20} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10.5px] font-bold text-white"
            style={{ background: color }}
          >
            {toFa(badge > 9 ? "۹+" : badge)}
          </span>
        )}
      </span>
      <span className="w-full truncate text-center text-[13px] font-bold text-ctext">{title}</span>
    </button>
  );
}

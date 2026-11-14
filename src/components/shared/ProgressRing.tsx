"use client";

// حلقهٔ پیشرفت (Progress Ring) — مشترک میان اپ موبایل و پنل وب
//  - SVG دونات با strokeDasharray/offset؛ شروع از بالای حلقه (چرخش ۹۰-)
//  - عدد درصد در مرکز با فونت num — رنگ تنها شاخص نیست (قاعدهٔ اسکیل)
//  - انتقال نرم تغییر درصد؛ حالت کامل = سبز موفقیت، بقیه = رنگ اصلی تم

import { toFa } from "@/lib/format";

export function ProgressRing({
  value,
  size = 72,
  stroke = 8,
}: {
  /** درصد پیشرفت — ۰ تا ۱۰۰ (خارج از بازه مهار می‌شود) */
  value: number;
  size?: number;
  stroke?: number;
}) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - pct / 100);
  const color = pct >= 100 ? "var(--success)" : "var(--primary)";

  return (
    <span
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`پیشرفت ${toFa(pct)} درصد`}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--muted)"
          strokeOpacity={0.22}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span
        className="num absolute font-black leading-none text-ctext"
        style={{ fontSize: Math.max(13, size * 0.23) }}
      >
        ٪{toFa(pct)}
      </span>
    </span>
  );
}

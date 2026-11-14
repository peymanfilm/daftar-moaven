"use client";

// نمودارهای داشبورد وب — تخت و توکن‌محور، بدون کتابخانهٔ جدید
//  • DonutChart — SVG دونات وضعیت‌ها با راهنمای کناری
//  • TrendColumns — ستون‌های جفت روند هفتگی (ثبت در برابر خاتمه) با برچسب مقدار
//  • MetricBar — ردیف میلهٔ افقی با درصد
// همهٔ رنگ‌ها از متغیرهای تم می‌آیند؛ هیچ رنگ hex مستقیمی در این فایل نیست.

import { toFa } from "@/lib/format";

/** یک قطعهٔ دونات — رنگ از متغیر تم (مثل var(--primary)) */
export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

/** دونات SVG — وقتی کل صفر است، حلقهٔ خنثا با پیام «داده‌ای نیست» رندر می‌شود */
export function DonutChart({
  segments,
  size = 168,
  thickness = 22,
  centerSub,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  /** زیرنویس مرکز — پیش‌فرض بدون زیرنویس */
  centerSub?: string;
}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  // شروع از بالای دایره و پیمایش در جهت RTL (ساعت‌گرد از پایین نگاه)
  let offset = 0;
  const shown = segments.filter((s) => s.value > 0);

  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--card-2)" strokeWidth={thickness} />
          {total > 0 &&
            shown.map((s) => {
              const frac = s.value / total;
              const len = frac * c;
              const el = (
                <circle
                  key={s.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${len} ${c - len}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="num text-[24px] font-black leading-none text-ctext">{toFa(total)}</span>
          {centerSub && <span className="mt-0.5 text-[11px] font-bold text-cmuted">{centerSub}</span>}
        </div>
      </div>
      <ul className="min-w-[150px] space-y-2">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate font-bold text-csoft">{s.label}</span>
            <span className="num shrink-0 font-extrabold text-ctext">{toFa(s.value)}</span>
            <span className="num w-10 shrink-0 text-left text-[11.5px] text-cmuted">
              {total > 0 ? `${toFa(Math.round((s.value / total) * 100))}٪` : "—"}
            </span>
          </li>
        ))}
        {total === 0 && <li className="text-[12.5px] text-cmuted">هنوز داده‌ای ثبت نشده است</li>}
      </ul>
    </div>
  );
}

/** ستون جفت روند — برچسب مقدار فقط برای مقدار بزرگ‌تر از صفر؛ حداقل ارتفاع میله ۴px */
function PairColumn({ value, max, color, title }: { value: number; max: number; color: string; title: string }) {
  const h = value > 0 ? Math.max((value / max) * 96, 4) : 0;
  return (
    <div className="flex h-full w-4 flex-col items-center justify-end gap-1" title={title}>
      {value > 0 && (
        <>
          <span className="num text-[10px] font-extrabold leading-none text-cmuted">{toFa(value)}</span>
          <span className="w-full rounded-t-[5px] transition-[height] duration-500" style={{ height: h, background: color }} />
        </>
      )}
    </div>
  );
}

/** نمودار روند هفتگی — ثبت (بنفش) در برابر خاتمه (سبز) + برچسب بازهٔ شمسی زیر هر ستون */
export function TrendColumns({
  weeks,
}: {
  weeks: { from: string; to: string; created: number; closed: number }[];
}) {
  const max = Math.max(1, ...weeks.flatMap((w) => [w.created, w.closed]));
  const label = (w: { from: string; to: string }) => `${toFa(w.from.slice(5).replace("-", "/"))} تا ${toFa(w.to.slice(5).replace("-", "/"))}`;
  return (
    <div>
      <div className="flex items-end justify-between gap-1.5">
        {weeks.map((w) => (
          <div key={w.from} className="flex min-w-0 flex-1 flex-col items-center">
            <div className="flex h-[104px] w-full items-end justify-center gap-1">
              <PairColumn value={w.created} max={max} color="var(--indigo)" title={`ثبت: ${toFa(w.created)}`} />
              <PairColumn value={w.closed} max={max} color="var(--success)" title={`خاتمه: ${toFa(w.closed)}`} />
            </div>
            <span className="num mt-1.5 whitespace-nowrap text-[9.5px] font-bold text-cmuted">{label(w)}</span>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex items-center justify-center gap-5 text-[12px] font-bold text-cmuted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--indigo)" }} aria-hidden /> ثبت تکلیف
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--success)" }} aria-hidden /> خاتمه و بایگانی
        </span>
      </div>
    </div>
  );
}

/** ردیف میلهٔ افقی — برچسب + مقدار + درصد از کل */
export function MetricBar({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  /** مبنای درصد — اگر داده نشود، ۱۰۰ فرض می‌شود (نسبی) */
  total?: number;
  color: string;
}) {
  const base = total ?? 100;
  const pct = base > 0 ? Math.round((value / base) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
        <span className="min-w-0 truncate font-bold text-csoft">{label}</span>
        <span className="num shrink-0 text-cmuted">
          {toFa(value)}
          {total !== undefined && total > 0 ? ` · ${toFa(pct)}٪` : ""}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-ccard2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

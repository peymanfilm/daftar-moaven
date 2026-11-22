"use client";

// اجزای نمایشی داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم، ردیف ۹)
import { CheckCircle2 } from "lucide-react";
import { fmtTime, toFa } from "@/lib/format";
import { meetingTone } from "@/lib/constants";
import { MEETING_STATUS_META, type Meeting } from "@/lib/types";
import { C, tonal, type ReportRowData } from "./constants";

/** کاشی شاخص کلان — وقتی مقدار صفر است، با رنگ خنثی و آرام رندر می‌شود */
export function KpiTile({
  icon: Icon,
  label,
  value,
  color,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  color: string;
  onClick: () => void;
}) {
  const c = value === 0 ? C.muted : color;
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[92px] cursor-pointer flex-col items-start justify-between rounded-2xl border border-cborder bg-ccard p-3 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(c)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <span className="num text-[22px] font-extrabold leading-none" style={{ color: c }}>
        {toFa(value)}
      </span>
      <span className="num w-full truncate text-[11.5px] font-bold text-cmuted">{label}</span>
    </button>
  );
}

/** سرصفحهٔ بخش: آیکون تُنال کوچک + عنوان + زیرعنوان اختیاری */
export function SectionHead({
  icon: Icon,
  color,
  title,
  subtitle,
}: {
  icon: React.ElementType;
  color: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(color)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <h2 className="truncate text-[14.5px] font-extrabold leading-5 text-ctext">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[11.5px] leading-4 text-cmuted">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/** ردیف رویداد پیش‌رو: ساعت + نقطهٔ رنگی نوع + عنوان + برچسب وضعیت (در صورت برگزاری) */
export function EventRow({ m, onClick }: { m: Meeting; onClick: () => void }) {
  const tone = meetingTone(m.type);
  const settled = m.status === "done" || m.status === "cancelled";
  return (
    <li>
      <button
        onClick={onClick}
        className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
      >
        <span className="num w-12 shrink-0 text-[12.5px] font-extrabold text-csoft">{fmtTime(m.start)}</span>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone.color }} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ctext">{m.title}</span>
        {settled && m.status && (
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={tonal(m.status === "done" ? C.success : C.danger)}
          >
            {MEETING_STATUS_META[m.status].short}
          </span>
        )}
      </button>
    </li>
  );
}

/** ردیف گزارش مدیریتی — نقطهٔ رنگی شدت + عنوان + متادیتا + نشان روز */
function ReportRow({
  title,
  meta,
  chip,
  dotColor,
  onClick,
}: {
  title: string;
  meta: string;
  chip: { text: string; tone: string } | null;
  dotColor: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        onClick={onClick}
        aria-label={`${title} — ${meta}${chip ? ` (${chip.text})` : ""}`}
        className="flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
      >
        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: dotColor }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-ctext">{title}</span>
          <span className="block truncate text-[11px] text-cmuted">{meta}</span>
        </span>
        {chip && (
          <span
            className="num shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold"
            style={tonal(chip.tone)}
          >
            {chip.text}
          </span>
        )}
      </button>
    </li>
  );
}

/** سربرگ یک گزارش مدیریتی موبایل — آیکن تُنال + عنوان + شمارنده + زیرعنوان */
export function ReportHead({
  icon: Icon,
  color,
  title,
  subtitle,
  count,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  subtitle: string;
  count: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(color)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold leading-5 text-ctext">
          <span className="truncate">{title}</span>
          {count > 0 && (
            <span className="num shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-black" style={tonal(color)}>
              {toFa(count)}
            </span>
          )}
        </h2>
        <p className="mt-0.5 truncate text-[11px] leading-4 text-cmuted">{subtitle}</p>
      </div>
    </div>
  );
}

/** کارت یک گزارش مدیریتی موبایل — فهرست وضعیت اولویت‌دار با نشان شدت (بدون نمودار) */
export function ReportSection({
  icon,
  color,
  title,
  subtitle,
  rows,
  onOpen,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  subtitle: string;
  rows: ReportRowData[];
  onOpen: () => void;
}) {
  return (
    <section className="rounded-2xl border border-cborder bg-ccard p-4">
      <ReportHead icon={icon} color={color} title={title} subtitle={subtitle} count={rows.length} />
      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-ccard2 px-3 py-2.5 text-[12px] font-bold text-cmuted">
          <CheckCircle2 size={13} style={{ color: C.success }} aria-hidden />
          موردی نیست — وضعیت مطلوب
        </p>
      ) : (
        <ul className="mt-1.5 space-y-0.5">
          {rows.map((r) => (
            <ReportRow key={r.id} title={r.title} meta={r.meta} chip={r.chip} dotColor={color} onClick={onOpen} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** ردیف میلهٔ افقی — برچسب + مقدار + درصد اختیاری */
export function BarRow({
  label,
  value,
  total,
  color,
  onClick,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  onClick?: () => void;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const body = (
    <>
      <span className="w-[76px] shrink-0 truncate text-right text-[12.5px] font-bold text-ctext">{label}</span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ccard2">
        <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </span>
      <span className="num w-8 shrink-0 text-left text-[12.5px] font-extrabold text-csoft">{toFa(value)}</span>
    </>
  );
  if (!onClick) {
    return <div className="flex min-h-[36px] items-center gap-2 px-1">{body}</div>;
  }
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      {body}
    </button>
  );
}


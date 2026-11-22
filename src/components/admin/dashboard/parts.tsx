"use client";

// اجزای نمایشی کارت‌های گزارش داشبورد — از DashboardTab جدا شده (طرح تقسیم، ردیف ۸)
import { CheckCircle2, ChevronLeft } from "lucide-react";
import { toFa } from "@/lib/format";
import { AdminButton, AdminCard } from "../ui";
/** سنجهٔ کوچک سه‌ستونه — مقدار بزرگ + برچسب */
export function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
      <p className={`num text-[18px] font-extrabold ${tone}`}>{value}</p>
      <p className="mt-0.5 text-[11.5px] text-cmuted">{label}</p>
    </div>
  );
}

/** ردیف متنی ترکیب — برچسب در یک سمت، اعداد در سمت دیگر (بدون میله و نمودار) */
export function TextStatRow({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-cborder/60 pb-1.5 last:border-0">
      <span className="text-[13px] font-bold text-csoft">{label}</span>
      <span className="num shrink-0 text-[12.5px] font-extrabold text-ctext">{detail}</span>
    </div>
  );
}

/** نشان شدت ردیف گزارش — چیپ تُنال کوتاه */
function DayChip({ text, tone }: { text: string; tone: string }) {
  return (
    <span
      className="num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
      style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
    >
      {text}
    </span>
  );
}

/**
 * کارت گزارش مدیریتی — فهرست وضعیت اولویت‌دار (الگوی Data-Dense Dashboard از
 * UI/UX Pro Max: به‌جای نمودار تزئینی، «تشخیص فوری وضعیت» با آیکن تُنال، نشان
 * شدت و ردیف‌های متراکم با هایلایت شناور؛ حاشیهٔ شروع هر ردیف رنگ وضعیت کارت است).
 */
export function ReportCard({
  icon: Icon,
  tone,
  title,
  subtitle,
  rows,
  chipFor,
  onOpen,
}: {
  icon: React.ElementType;
  tone: string;
  title: string;
  subtitle: string;
  rows: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
  chipFor?: (row: { id: string; title: string; executor: string; days: number | null; meta?: string }) => { text: string; tone: string } | null;
  onOpen: () => void;
}) {
  return (
    <AdminCard>
      <div className="border-b border-cborder px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)`, color: tone }}
            aria-hidden
          >
            <Icon size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ctext">
              {title}
              {rows.length > 0 && (
                <span
                  className="num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black"
                  role="status"
                  style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
                >
                  {toFa(rows.length)}
                </span>
              )}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-cmuted">{subtitle}</p>
          </div>
          <AdminButton tone="ghost" onClick={onOpen}>
            مشاهده
            <ChevronLeft size={13} />
          </AdminButton>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="flex items-center justify-center gap-1.5 px-4 py-6 text-center text-[13px] font-bold text-cmuted">
          <CheckCircle2 size={14} className="text-csuccess" aria-hidden />
          موردی نیست — وضعیت مطلوب
        </p>
      ) : (
        <ul className="divide-y divide-cborder/60 px-2 py-1.5">
          {rows.map((r) => {
            const chip = chipFor?.(r) ?? null;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={onOpen}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-right transition-colors hover:bg-ccard2/70"
                  aria-label={`${r.title} — ${r.executor}`}
                >
                  <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: tone }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-ctext">{r.title}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-cmuted">
                      {r.executor}
                      {r.meta ? ` · ${r.meta}` : ""}
                    </span>
                  </span>
                  {chip && <DayChip text={chip.text} tone={chip.tone} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </AdminCard>
  );
}

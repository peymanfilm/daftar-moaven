"use client";

// زیرمؤلفه‌های پنل «تحلیل» — کارت KPI و بخش‌های گزارش
// (جابه‌جایی‌شده از AnalyticsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import type { ReactNode } from "react";
import { toFa } from "@/lib/format";
import type { Person } from "@/lib/types";
import type { ReportMetrics, DgResponsiveness } from "@/lib/assignment-metrics";

/** عدد اعشاری با ممیز فارسی: 3.5 → «۳٫۵» */
function faDec(x: number): string {
  return toFa(x.toFixed(1)).replace(".", "٫");
}

/** کارت KPI — با onClick دکمهٔ ناوبری است، بدون آن عدد ساده (غیرقابل کلیک) */
export function KpiCard({
  label,
  count,
  countClass,
  sub,
  onClick,
  ariaLabel,
}: {
  label: string;
  count: number;
  countClass?: string;
  sub?: ReactNode;
  onClick?: () => void;
  ariaLabel: string;
}) {
  const cls =
    "flex min-h-[96px] flex-col items-start justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 p-3.5 text-right";
  const body = (
    <>
      <span className={"num text-[30px] font-extrabold leading-none " + (countClass ?? "text-ctext")}>
        {toFa(count)}
      </span>
      <span className="text-[12px] font-bold leading-4 text-cmuted">{label}</span>
      {sub}
    </>
  );
  if (!onClick) {
    return (
      <div className={cls} role="group" aria-label={ariaLabel}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cls + " transition-colors hover:border-cprimary/40"}
    >
      {body}
    </button>
  );
}

/** بخش «کیفیت تکمیل» — با پایهٔ صریح و محدودیت صادقانه */
export function AnalyticsQualitySection({
  m,
  closedDelay,
  openLate,
}: {
  m: ReportMetrics;
  closedDelay: { base: number; avg: number | null };
  openLate: number;
}) {
  const onTimePct =
    m.onTimeBase > 0 && m.onTimeCompleted != null
      ? Math.round((m.onTimeCompleted / m.onTimeBase) * 100)
      : null;
  return (
    <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">کیفیت تکمیل</h3>

      {/* نرخ تکمیل در موعد — مبنای محاسبه: خاتمه‌یافته‌های دارای تاریخ خاتمه */}
      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-bold text-csoft">نرخ تکمیل در موعد</span>
          {onTimePct != null ? (
            <span className="num text-[24px] font-extrabold leading-none text-ctext">٪{toFa(onTimePct)}</span>
          ) : (
            <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
          )}
        </div>
        {onTimePct != null && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-cmuted/20">
            <div
              className="h-full rounded-full bg-cprimary"
              style={{ width: `${Math.min(100, Math.max(0, onTimePct))}%` }}
            />
          </div>
        )}
        <p className="num mt-1.5 text-[11px] text-cmuted">
          از {toFa(m.onTimeBase)} خاتمه‌یافته با تاریخ خاتمه
          {m.onTimeCompleted != null ? ` (${toFa(m.onTimeCompleted)} مورد در موعد)` : ""}
        </p>
        <p className="mt-1 text-[11px] leading-5 text-cmuted">
          محدودیت: مقایسه بر پایهٔ مهلت نهایی انجام می‌شود؛ تاریخچهٔ تغییر مهلت (تمدید) نگهداری نمی‌شود.
        </p>
      </div>

      {/* میانگین تأخیر ثبت‌شدهٔ خاتمه‌یافته‌ها */}
      <div className="mt-3 border-t border-cborder/60 pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-bold text-csoft">میانگین تأخیر خاتمه‌یافته‌ها</span>
          {closedDelay.avg != null ? (
            <span className="num text-[20px] font-extrabold leading-none text-ctext">
              {faDec(closedDelay.avg)} روز
            </span>
          ) : (
            <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
          )}
        </div>
        <p className="num mt-1 text-[11px] text-cmuted">از {toFa(closedDelay.base)} رکورد دارای ثبت تأخیر</p>
      </div>

      {/* شاخص جدای «اقلام باز» — با یادآوری تفاوتش با تأخیرِ خاتمه‌یافته‌ها */}
      <div className="mt-3 border-t border-cborder/60 pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-bold text-csoft">تأخیرِ اقلام باز</span>
          <span
            className={
              "num text-[20px] font-extrabold leading-none " + (openLate > 0 ? "text-cdanger" : "text-ctext")
            }
          >
            {toFa(openLate)}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-cmuted">
          شاخصی جدا از تأخیرِ خاتمه‌یافته‌ها — وضعیت جاری اقلام باز است، نه سابقهٔ خاتمه‌ها.
        </p>
      </div>
    </section>
  );
}

/** بخش «پاسخ‌گویی مکاتبات» — پاسخ‌دادن با خاتمهٔ تکلیف یکی نیست */
export function AnalyticsCorrReplySection({
  m,
  corr,
  goNote,
}: {
  m: ReportMetrics;
  corr: { awaiting: number; late: number };
  goNote: (rf: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">پاسخ‌گویی مکاتبات</h3>

      {/* بی‌پاسخ = نیازمند پاسخِ بدون پاسخ ثبت‌شده (در انتظار + تأخیر) */}
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-bold text-csoft">بی‌پاسخ (نیازمند پاسخ، بدون پاسخ)</span>
        <span
          className={
            "num text-[24px] font-extrabold leading-none " + (m.corrNoReply > 0 ? "text-cdanger" : "text-ctext")
          }
        >
          {toFa(m.corrNoReply)}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => goNote("awaiting")}
          aria-label={`در انتظار پاسخ در موعد: ${toFa(corr.awaiting)} — نمایش در فهرست مکاتبات`}
          className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12px] font-bold text-ctext transition-colors hover:border-cprimary/40"
        >
          در انتظار (در موعد)
          <span className="num text-cwarn">{toFa(corr.awaiting)}</span>
        </button>
        <button
          type="button"
          onClick={() => goNote("late")}
          aria-label={`تأخیر در پاسخ: ${toFa(corr.late)} — نمایش در فهرست مکاتبات`}
          className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-cdanger/30 bg-cdanger/10 px-3 py-1.5 text-[12px] font-bold text-cdanger transition-colors hover:border-cdanger/50"
        >
          تأخیر در پاسخ
          <span className="num">{toFa(corr.late)}</span>
        </button>
      </div>

      {/* میانگین روز تا اولین پاسخ — فقط پاسخ‌های ثبت‌شده وارد میانگین می‌شوند */}
      <div className="mt-3 border-t border-cborder/60 pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-bold text-csoft">میانگین روز تا اولین پاسخ</span>
          {m.avgDaysToFirstReply != null ? (
            <span className="num text-[20px] font-extrabold leading-none text-ctext">
              {faDec(m.avgDaysToFirstReply)} روز
            </span>
          ) : (
            <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
          )}
        </div>
        <p className="num mt-1 text-[11px] leading-5 text-cmuted">
          از {toFa(m.replyBase)} پاسخ ثبت‌شده
          {m.replyBase === 0 ? " — پاسخ ثبت‌نشده وارد میانگین نمی‌شود" : ""}
        </p>
      </div>

      <p className="mt-3 text-[11px] leading-5 text-cmuted">
        فقط مکاتبات نیازمند پاسخ شمرده می‌شوند؛ مکاتبهٔ بی‌نیاز از پاسخ تأخیردار نیست.
      </p>
    </section>
  );
}

/** بخش «وضعیت مدیرکل‌ها» — درصد با پایهٔ «باز»؛ ردیف‌ها به کارتابل فعالِ همان مدیرکل می‌روند */
export function AnalyticsDgStatusSection({
  dgRows,
  personById,
  goDg,
}: {
  dgRows: DgResponsiveness[];
  personById: (id: string) => Person;
  goDg: (id: string) => void;
}) {
  return (
    <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">وضعیت مدیرکل‌ها</h3>
      {dgRows.length === 0 ? (
        <p className="py-6 text-center text-[12.5px] text-cmuted">
          هنوز تکلیفی ثبت و ارجاع نشده است؛ این جدول با نخستین ارجاع ساخته می‌شود.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_48px_40px_40px_60px] gap-1 px-1 pb-1.5 text-[10.5px] font-bold leading-4 text-cmuted">
            <span>مدیرکل</span>
            <span className="text-center">ارجاع‌شده</span>
            <span className="text-center">باز</span>
            <span className="text-center">تأخیر</span>
            <span className="text-center">٪ از باز</span>
          </div>
          <div className="overflow-hidden rounded-xl border border-cborder">
            {dgRows.map((row, i) => {
              const p = personById(row.id);
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => goDg(row.id)}
                  aria-label={`تکالیف ${p.name} — ارجاع‌شده: ${toFa(row.total)}، باز: ${toFa(row.open)}، تأخیر: ${toFa(row.late)} — نمایش کارتابل فعال این مدیرکل`}
                  className={
                    "grid min-h-[44px] w-full grid-cols-[minmax(0,1fr)_48px_40px_40px_60px] items-center gap-1 px-2.5 py-1.5 text-right transition-colors hover:bg-ccard " +
                    (i > 0 ? "border-t border-cborder/60" : "")
                  }
                >
                  <span className="truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                  <span className="num text-center text-[12.5px] text-cmuted">{toFa(row.total)}</span>
                  <span className="num text-center text-[12.5px] text-ctext">{toFa(row.open)}</span>
                  <span
                    className={
                      "num text-center text-[12.5px] font-bold " + (row.late > 0 ? "text-cdanger" : "text-cmuted")
                    }
                  >
                    {toFa(row.late)}
                  </span>
                  <span className="num text-center text-[12.5px] font-bold text-ctext">
                    {row.latePct != null ? `٪${toFa(row.latePct)}` : "—"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-5 text-cmuted">
            درصدها با پایهٔ «باز» محاسبه می‌شوند؛ کنار درصد، تعداد ملاک است.
          </p>
        </>
      )}
    </section>
  );
}

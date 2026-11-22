"use client";

// بخش‌های گزارش اختصاصی پنجرهٔ «ابلاغیه‌ها» — زیرمؤلفه‌های خودکفا
// (جابه‌جایی‌شده از CircularsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { toFa } from "@/lib/format";
import type { Person } from "@/lib/types";

/** گزارش اقدام مخاطبان */
export function CircularAudienceReport({
  actionByPerson,
}: {
  actionByPerson: { id: string; name: string; total: number; done: number }[];
}) {
  return (
    <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">گزارش اقدام مخاطبان</h3>
      <p className="mt-0.5 text-[11.5px] text-cmuted">در همین فهرست فیلترشده — مبنا: هر مخاطب در هر ابلاغیه</p>
      <div className="mt-2 space-y-1.5">
        {actionByPerson.slice(0, 8).map((row) => (
          <div key={row.id} className="flex items-center gap-2">
            <span className="w-28 shrink-0 truncate text-[12px] font-bold text-ctext">{row.name}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
              <span className="block h-full rounded-full bg-csuccess" style={{ width: `${(row.done / row.total) * 100}%` }} />
            </span>
            <span className="num w-16 shrink-0 text-left text-[11.5px] font-bold text-cmuted">
              {toFa(row.done)}/{toFa(row.total)} اقدام
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** توزیع بر اساس مسئول ارسال */
export function CircularSenderReport({
  bySender,
  maxSender,
  personById,
  onPick,
}: {
  bySender: { id: string; count: number }[];
  maxSender: number;
  personById: (id: string) => Person;
  onPick: (dgId: string) => void;
}) {
  return (
    <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">توزیع بر اساس مسئول ارسال</h3>
      {bySender.length === 0 ? (
        <p className="py-3 text-center text-[12.5px] text-cmuted">داده‌ای برای نمایش نیست</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {bySender.slice(0, 6).map((row) => (
            <button key={row.id} type="button" onClick={() => onPick(row.id)} className="flex w-full items-center gap-2 text-right">
              <span className="w-24 shrink-0 truncate text-[12px] font-bold text-ctext">{personById(row.id).name}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                <span className="block h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxSender) * 100}%` }} />
              </span>
              <span className="num w-5 shrink-0 text-left text-[11.5px] font-bold text-cmuted">{toFa(row.count)}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** روند ثبت و تکمیل — ۶ هفته اخیر */
export function CircularTrendReport({
  trend,
  maxTrend,
}: {
  trend: { label: string; regs: number; completed: number }[];
  maxTrend: number;
}) {
  return (
    <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">روند ثبت و تکمیل — ۶ هفته اخیر</h3>
      <div className="mt-3 flex items-end gap-3">
        {trend.map((t) => (
          <div key={t.label} className="flex flex-1 flex-col items-center">
            <span className="num h-5 text-[12.5px] font-extrabold text-ctext">
              {toFa(t.regs)}/{toFa(t.completed)}
            </span>
            <div className="flex h-24 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، تکمیل: ${t.completed} — ${t.label}`}>
              <span className="w-full rounded-t-md bg-cprimary" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              <span className="w-full rounded-t-md bg-csuccess" style={{ height: `${Math.max((t.completed / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
            </div>
            <span className="mt-1.5 text-center text-[11px] leading-4 text-cmuted">{t.label}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-cmuted">
        <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت ابلاغیه</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> تکمیل</span>
      </div>
    </section>
  );
}

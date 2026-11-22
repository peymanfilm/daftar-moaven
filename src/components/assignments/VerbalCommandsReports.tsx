"use client";

// بخش‌های گزارش اختصاصی پنجرهٔ «دستورات شفاهی» — زیرمؤلفه‌های خودکفا
// (جابه‌جایی‌شده از VerbalCommandsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { toFa } from "@/lib/format";
import type { Person } from "@/lib/types";

/** میانگین زمان رسیدگی */
export function VerbalAvgHandlingSection({ avgHandling }: { avgHandling: number | null }) {
  return (
    <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">میانگین زمان رسیدگی</h3>
      <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
        مبنای محاسبه: دستورهای خاتمه‌یافتهٔ همین فهرست؛ فاصلهٔ تاریخ صدور تا خاتمه. رکورد بدون تاریخ خاتمه وارد محاسبه نمی‌شود.
      </p>
      <p className="num mt-2 text-[22px] font-extrabold text-ctext">
        {avgHandling != null ? `${toFa(avgHandling)} روز` : "دادهٔ کافی نیست"}
      </p>
    </section>
  );
}

/** توزیع بر اساس مسئول اجرا */
export function VerbalOwnerSection({
  byOwner,
  maxOwner,
  personById,
  onPick,
}: {
  byOwner: { id: string; count: number }[];
  maxOwner: number;
  personById: (id: string) => Person;
  onPick: (dgId: string) => void;
}) {
  return (
    <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
      <h3 className="text-[14px] font-extrabold">توزیع بر اساس مسئول اجرا</h3>
      {byOwner.length === 0 ? (
        <p className="py-3 text-center text-[12.5px] text-cmuted">داده‌ای برای نمایش نیست</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {byOwner.slice(0, 6).map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={() => onPick(row.id)}
              className="flex w-full items-center gap-2 text-right"
            >
              <span className="w-24 shrink-0 truncate text-[12px] font-bold text-ctext">{personById(row.id).name}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                <span className="block h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxOwner) * 100}%` }} />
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
export function VerbalTrendSection({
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
        <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت دستور</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> تکمیل</span>
      </div>
    </section>
  );
}

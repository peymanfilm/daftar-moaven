"use client";

// تب «عملکرد» داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم).
// فقط نمایش است؛ داده‌ها از مؤلفهٔ اصلی با همان نام‌های محلی قبلی می‌آیند.

import { Archive, CheckCircle2, Users } from "lucide-react";
import { toFa } from "@/lib/format";
import type { Assignment } from "@/lib/types";
import { Avatar } from "../Avatar";
import { C, tonal } from "./constants";
import type { PerfRow } from "./data";
import { SectionHead } from "./parts";

type PerfTabProps = {
  onTimeOverall: number | null;
  assignments: Assignment[];
  perf: PerfRow[];
};

export function PerfTab({ onTimeOverall, assignments, perf }: PerfTabProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-cborder bg-ccard p-3.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(C.success)}>
            <CheckCircle2 size={14} strokeWidth={2} />
          </span>
          <p className="num mt-2 text-[22px] font-extrabold leading-none text-csuccess">
            {onTimeOverall === null ? "—" : `${toFa(onTimeOverall)}٪`}
          </p>
          <p className="mt-1 text-[11.5px] font-bold text-cmuted">نرخ تحقق به‌موقع کل</p>
        </div>
        <div className="rounded-2xl border border-cborder bg-ccard p-3.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(C.cyan)}>
            <Archive size={14} strokeWidth={2} />
          </span>
          <p className="num mt-2 text-[22px] font-extrabold leading-none text-ctext">
            {toFa(assignments.filter((a) => a.status === "archived").length)}
          </p>
          <p className="mt-1 text-[11.5px] font-bold text-cmuted">تکلیف خاتمه‌یافته</p>
        </div>
      </div>

      <section className="rounded-2xl border border-cborder bg-ccard p-4">
        <SectionHead icon={Users} color={C.cyan} title="بار کاری مجریان" subtitle="فعال، تأخیردار و خاتمه‌یافتهٔ هر مسئول" />
        {perf.length === 0 ? (
          <p className="py-3 text-center text-[12.5px] text-cmuted">تکلیفی برای نمایش بار کاری وجود ندارد.</p>
        ) : (
          <ul className="mt-2.5 space-y-2.5">
            {perf.map((row) => {
              const maxActive = Math.max(1, ...perf.map((x) => x.active));
              const pct = Math.round((row.active / maxActive) * 100);
              return (
                <li key={row.id} className="flex items-start gap-2.5">
                  <Avatar name={row.name} color={row.color} src={row.photo} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-[13px] font-bold text-ctext">{row.name}</span>
                      <span className="num shrink-0 text-[12.5px] font-extrabold text-cprimary">{toFa(row.active)} فعال</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: C.primary }} />
                    </div>
                    <div className="num mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-cmuted">
                      {row.overdue > 0 && (
                        <span className="text-cdanger">تأخیردار {toFa(row.overdue)}</span>
                      )}
                      <span>خاتمه‌یافته {toFa(row.archived)}</span>
                      {row.onTimeRate !== null && (
                        <span style={{ color: row.onTimeRate >= 80 ? C.success : row.onTimeRate >= 50 ? C.warn : C.danger }}>
                          تحقق {toFa(row.onTimeRate)}٪
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

"use client";

import { CalendarDays, ListChecks } from "lucide-react";
import { ProgressRing } from "@/components/shared/ProgressRing";
import type { Assignment } from "@/lib/types";

export function ExpectedActionSection({ a }: { a: Assignment }) {
  return (
    <>
        {/* شرح اقدام مورد انتظار */}
        <section className="glass-card px-4 py-3.5">
          <label className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
            <ListChecks size={15} className="text-cprimary" />
            شرح اقدام مورد انتظار معاونت
          </label>
          <p className="whitespace-pre-line text-[14.5px] leading-6 text-csoft">{a.expectedAction}</p>
        </section>
    </>
  );
}

export function ProgressSection({ a }: { a: Assignment }) {
  return (
    <>
        {/* پیشرفت جاری و آخرین اقدام ثبت‌شده — پیشرفت به‌صورت حلقهٔ دایره‌ای */}
        <section className="glass-card px-4 py-3.5">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex items-center gap-2 text-[14.5px] font-bold">
              <CalendarDays size={15} className="text-cprimary" />
              پیشرفت ثبت‌شده
            </span>
          </div>
          <div className="flex items-center gap-3.5">
            <ProgressRing value={a.progress} size={78} stroke={8} />
            <div className="min-w-0 flex-1">
              <div className="rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                <span className="text-[12px] text-cmuted">آخرین اقدام ثبت‌شده</span>
                <p className="mt-0.5 text-[14px] font-semibold leading-5">{a.lastAction}</p>
              </div>
              {a.defectNote && (
                <div className="mt-2 rounded-xl border border-cdanger/30 bg-cdanger/10 px-3.5 py-2.5">
                  <span className="text-[12px] font-bold text-cdanger">نقص اعلام‌شده در رد اختتام</span>
                  <p className="mt-0.5 text-[14px] font-semibold leading-5 text-cdanger">{a.defectNote}</p>
                </div>
              )}
            </div>
          </div>
        </section>
    </>
  );
}

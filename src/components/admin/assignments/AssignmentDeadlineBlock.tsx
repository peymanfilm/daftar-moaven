"use client";

// بخش مهلت اقدام — گزینه‌های سریع + تاریخ/ساعت در یک باکس فشرده؛ جدا شده از
// CreateAssignmentDialog به‌صورت مکانیکی (فقط جابجایی کد). state در فایل اصلی می‌ماند.

import { type Dispatch, type SetStateAction } from "react";
import { CalendarDays } from "lucide-react";
import { fmtJFull } from "@/lib/jalali";
import { TimeField } from "../TimeField";
import { dateButtonClass, labelCls } from "./create/form-classes";

export function AssignmentDeadlineBlock({
  deadlineQuick,
  quickDeadline,
  applyQuickDeadline,
  setPickDeadlineDate,
  deadlineDate,
  deadlineTime,
  setDeadlineTime,
}: {
  deadlineQuick: { label: string; key: string }[];
  quickDeadline: string | null;
  applyQuickDeadline: (label: string) => void;
  setPickDeadlineDate: Dispatch<SetStateAction<boolean>>;
  deadlineDate: string;
  deadlineTime: string;
  setDeadlineTime: Dispatch<SetStateAction<string>>;
}) {
  return (
    <div className="rounded-2xl border border-cborder bg-ccard px-3.5 py-3">
      <span className={labelCls}>مهلت اقدام</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="گزینه‌های سریع مهلت">
        {deadlineQuick.map((o) => {
          const on = quickDeadline === o.label;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={on}
              onClick={() => applyQuickDeadline(o.label)}
              className={
                "min-h-[32px] cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-bold transition-colors " +
                (on
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPickDeadlineDate(true)}
          className={dateButtonClass}
          aria-haspopup="dialog"
          aria-label="تاریخ مهلت اقدام"
        >
          <span className="text-cmuted">
            <CalendarDays size={14} className="text-cprimary" />
          </span>
          <span className="num truncate text-[12.5px] font-bold">{fmtJFull(deadlineDate)}</span>
        </button>
        <TimeField value={deadlineTime} onChange={setDeadlineTime} ariaLabel="ساعت مهلت اقدام" />
      </div>
      <p className="mt-2 text-[12px] leading-5 text-cmuted">
        گزینه‌های سریع نسبت به تاریخ سند محاسبه می‌شوند؛ موعد پیگیری همان تاریخ مهلت است.
      </p>
    </div>
  );
}

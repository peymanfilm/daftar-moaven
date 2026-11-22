"use client";

// بخش‌های «درجه اهمیت»، «مهلت اقدام» و «شرح اقدام مورد انتظار» فرم ثبت دستور
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { CalendarClock, Clock, ListChecks } from "lucide-react";
import { fmtJFull } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import type { Importance } from "@/lib/types";
import { IMPORTANCE_STYLE } from "@/lib/constants";
import { quickDeadlineKey } from "./new/doc-types";
import type { QuickDeadlineOption } from "./new-assignment-meta";

export function ImportanceSection({
  importance,
  setImportance,
}: {
  importance: Importance;
  setImportance: Dispatch<SetStateAction<Importance>>;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <label className="mb-2.5 text-[14.5px] font-bold">درجه اهمیت:</label>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(IMPORTANCE_STYLE) as Importance[]).map((k) => {
          const st = IMPORTANCE_STYLE[k];
          const sel = importance === k;
          return (
            <button
              key={k}
              onClick={() => setImportance(k)}
              aria-pressed={sel}
              className={
                "min-h-[40px] rounded-full px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                (sel ? "text-white" : "")
              }
              style={sel ? { background: st.color } : { background: st.soft, color: st.color }}
            >
              {st.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DeadlineSection({
  deadlineQuick,
  quickDeadline,
  setQuickDeadline,
  regDateKey,
  setDeadlineDateKey,
  setFollowUpDateKey,
  deadlineDateKey,
  setPickDeadlineDate,
  deadlineMin,
  setPickDeadlineTime,
  errors,
  clearError,
}: {
  deadlineQuick: QuickDeadlineOption[];
  quickDeadline: string | null;
  setQuickDeadline: Dispatch<SetStateAction<string | null>>;
  regDateKey: string;
  setDeadlineDateKey: Dispatch<SetStateAction<string>>;
  setFollowUpDateKey: Dispatch<SetStateAction<string>>;
  deadlineDateKey: string;
  setPickDeadlineDate: Dispatch<SetStateAction<boolean>>;
  deadlineMin: number;
  setPickDeadlineTime: Dispatch<SetStateAction<boolean>>;
  errors: Record<string, string>;
  clearError: (key: string) => void;
}) {
  /** گزینهٔ سریع مهلت — نسبت به تاریخ سند محاسبه می‌شود؛ انتخاب گزینه «چسبنده» است و
   * با تغییر تاریخ سند، مهلت و موعد پیگیری خودکار جابه‌جا می‌شوند.
   * لمس دوبارهٔ همان گزینه انتخاب را برمی‌دارد. */
  const applyQuickDeadline = (label: string) => {
    if (quickDeadline === label) {
      setQuickDeadline(null);
      return;
    }
    const key = quickDeadlineKey(label, regDateKey);
    setQuickDeadline(label);
    setDeadlineDateKey(key);
    setFollowUpDateKey(key);
    clearError("deadlineDateKey");
  };

  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2.5 flex items-center gap-2 text-[14.5px] font-bold">
        <CalendarClock size={15} className="text-cprimary" aria-hidden />
        مهلت اقدام
        <span className="text-cdanger" aria-hidden>*</span>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="گزینه‌های سریع مهلت">
        {deadlineQuick.map((o) => {
          const sel = quickDeadline === o.label;
          return (
            <button
              key={o.label}
              onClick={() => applyQuickDeadline(o.label)}
              aria-pressed={sel}
              className={
                "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setPickDeadlineDate(true)}
          className={
            "num flex items-center gap-1.5 rounded-full border bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:text-cprimary " +
            (errors.deadlineDateKey
              ? "border-cdanger/60 hover:border-cdanger/50"
              : "border-cborder hover:border-cprimary/50")
          }
        >
          <CalendarClock size={14} className="text-cprimary" aria-hidden />
          {fmtJFull(deadlineDateKey)}
        </button>
        <button
          onClick={() => setPickDeadlineTime(true)}
          className="num flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary"
        >
          <Clock size={14} className="text-cprimary" aria-hidden />
          ساعت {fmtTime(deadlineMin)}
        </button>
      </div>
      {errors.deadlineDateKey && (
        <p role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
          {errors.deadlineDateKey}
        </p>
      )}
      <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
        گزینه‌های سریع نسبت به تاریخ سند محاسبه می‌شوند؛ موعد پیگیری همان تاریخ مهلت است.
      </p>
    </section>
  );
}

export function ExpectedActionSection({
  expectedAction,
  setExpectedAction,
  clearError,
  errors,
}: {
  expectedAction: string;
  setExpectedAction: Dispatch<SetStateAction<string>>;
  clearError: (key: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <label htmlFor="f-action" className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
        <ListChecks size={15} className="text-cprimary" aria-hidden />
        شرح اقدام مورد انتظار معاونت
        <span className="text-cdanger" aria-hidden>*</span>
        <span className="text-[11.5px] font-bold text-cdanger">ضروری</span>
      </label>
      <textarea
        id="f-action"
        value={expectedAction}
        onChange={(e) => {
          setExpectedAction(e.target.value);
          clearError("expectedAction");
        }}
        aria-invalid={Boolean(errors.expectedAction)}
        aria-describedby={errors.expectedAction ? "err-action" : undefined}
        className={
          "min-h-28 w-full resize-none rounded-2xl border bg-ccard2 px-3.5 py-3 text-[15px] leading-6 outline-none transition-colors placeholder:text-cmuted " +
          (errors.expectedAction ? "border-cdanger/60" : "border-cborder focus:border-cprimary/60")
        }
        placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
      />
      {errors.expectedAction && (
        <p id="err-action" role="alert" className="mt-1.5 text-[11.5px] font-bold text-cdanger">
          {errors.expectedAction}
        </p>
      )}
    </section>
  );
}

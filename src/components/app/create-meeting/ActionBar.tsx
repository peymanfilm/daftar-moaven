"use client";

// نوار اقدام ثابت ویزارد — از CreateMeetingScreen جدا شده (بخش نوار اقدام)
import { CheckCircle2, ChevronRight } from "lucide-react";
import { fmtTime } from "@/lib/format";
import type { WizardCtl } from "./useCreateMeeting";

export function ActionBar({
  isLast,
  step,
  stepOk,
  busy,
  c,
  goPrev,
  goNext,
  submit,
  onDone,
}: {
  isLast: boolean;
  step: number;
  stepOk: boolean[];
  busy: boolean;
  c: WizardCtl;
  goPrev: () => void;
  goNext: () => void;
  submit: () => void;
  onDone: () => void;
}) {
  return (
    <>
      {/* ===== نوار اقدام ثابت — در جریان flex، هرگز روی محتوا نمی‌افتد ===== */}
      <div
        className="shrink-0 border-t border-cborder bg-cbg px-4 pt-2.5"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
      >
        {!isLast && stepOk[step] && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-csuccess">
            این مرحله کامل است — به مرحلهٔ بعد بروید
          </p>
        )}
        {!isLast && !stepOk[step] && step > 0 && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-cmuted">{c.blockReason ?? "فیلدهای الزامی این مرحله را کامل کنید"}</p>
        )}
        {isLast && c.blockReason && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-cmuted">{c.blockReason}</p>
        )}
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={goPrev}
              className="flex min-h-[50px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 px-4 text-[14.5px] font-extrabold text-csoft transition-transform active:scale-[0.98]"
              aria-label="مرحلهٔ قبل"
            >
              <ChevronRight size={16} aria-hidden />
              قبلی
            </button>
          ) : (
            <button
              type="button"
              onClick={onDone}
              className="flex min-h-[50px] shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-cborder bg-ccard2 px-4 text-[14.5px] font-extrabold text-csoft transition-transform active:scale-[0.98]"
            >
              انصراف
            </button>
          )}
          {!isLast ? (
            <button
              type="button"
              onClick={goNext}
              className="flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-cprimary px-4 text-[16px] font-extrabold text-white transition-transform active:scale-[0.99]"
            >
              مرحلهٔ بعد
              <span aria-hidden>←</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={!c.canSubmit || busy}
              className={
                "flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-extrabold text-white transition-transform active:scale-[0.99] " +
                (c.canSubmit && !busy ? "cursor-pointer bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
              }
              aria-busy={busy}
            >
              <CheckCircle2 size={17} aria-hidden />
              {busy ? "در حال ثبت…" : c.editing ? "ذخیرهٔ تغییرات" : "ثبت رویداد در تقویم"}
              {!busy && (
                <span className="num text-[13px] font-bold opacity-80">
                  {fmtTime(c.start)}–{fmtTime(c.end)}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

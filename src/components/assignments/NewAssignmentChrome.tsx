"use client";

// پوستهٔ فرم «ثبت و ارجاع دستور جدید» — هدر، خلاصهٔ خطای فوکوس‌پذیر و نوار دکمهٔ ثبت ثابت
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { RefObject } from "react";
import { ChevronRight, Send } from "lucide-react";
import type { Assignment } from "@/lib/types";

export function NewAssignmentHeader({
  onDone,
  editing,
}: {
  onDone: () => void;
  editing: Assignment | undefined;
}) {
  return (
    <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
      <button
        onClick={onDone}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
        aria-label="بازگشت"
      >
        <ChevronRight size={18} />
      </button>
      <div className="min-w-0">
        <h1 className="truncate text-[17px] font-extrabold">{editing ? "ویرایش دستور" : "ثبت و ارجاع دستور جدید"}</h1>
        <p className="truncate text-[12px] text-cmuted">{editing ? "ویرایش تکلیف ثبت‌شده" : "فرم ثبت و صدور دستور / نامه"}</p>
      </div>
    </header>
  );
}

export function ErrorSummary({
  errors,
  errorSummaryRef,
}: {
  errors: Record<string, string>;
  errorSummaryRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div
      ref={errorSummaryRef}
      tabIndex={-1}
      role="alert"
      className="rounded-2xl border border-cdanger/50 bg-cdanger/5 px-4 py-3 outline-none"
    >
      <p className="text-[13.5px] font-extrabold text-cdanger">ثبت دستور ناقص است:</p>
      <ul className="mt-1 space-y-0.5">
        {Object.entries(errors).map(([k, msg]) => (
          <li key={k} className="text-[12.5px] font-bold text-cdanger">
            {msg}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SubmitBar({
  submit,
  canSubmit,
  sending,
  editing = false,
}: {
  submit: () => void;
  canSubmit: boolean;
  sending: boolean;
  editing?: boolean;
}) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg/95 px-4 pt-3 backdrop-blur-xl"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)" }}
    >
      <button
        onClick={submit}
        disabled={!canSubmit || sending}
        className={
          "flex w-full items-center justify-center gap-2.5 rounded-2xl py-3.5 text-[16px] font-extrabold text-white transition-transform active:scale-[0.98] " +
          (canSubmit && !sending ? "bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
        }
      >
        <Send size={17} className="-scale-x-100" aria-hidden />
        {editing ? "ذخیرهٔ تغییرات" : "ثبت و ابلاغ دستور به کارتابل مدیران"}
      </button>
    </div>
  );
}

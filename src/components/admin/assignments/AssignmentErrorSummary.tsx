"use client";

// خلاصهٔ خطای فوکوس‌پذیر فرم تکلیف — جدا شده از CreateAssignmentDialog به‌صورت
// مکانیکی (فقط جابجایی کد). شرط نمایش و state در فایل اصلی می‌ماند.

import { type RefObject } from "react";

export function AssignmentErrorSummary({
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
      className="mb-4 rounded-xl border border-cdanger/50 bg-cdanger/5 px-3.5 py-2.5 outline-none"
    >
      <p className="text-[13px] font-extrabold text-cdanger">ثبت تکلیف ناقص است:</p>
      <ul className="mt-1 space-y-0.5">
        {Object.entries(errors).map(([k, msg]) => (
          <li key={k}>
            <a
              href={k === "mainDgIds" ? "#f-mainDgIds" : `#f-${k}`}
              className="text-[12.5px] font-bold text-cdanger underline underline-offset-2"
            >
              {msg}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

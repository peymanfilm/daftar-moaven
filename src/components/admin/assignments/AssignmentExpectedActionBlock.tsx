"use client";

// بلوک شرح اقدام مورد انتظار — در هر دو ستون‌چینشی انتهای ستون اصلی؛
// جدا شده از CreateAssignmentDialog به‌صورت مکانیکی (فقط جابجایی کد).
// state در CreateAssignmentDialog می‌ماند؛ setterها با همان نام محلی قبلی پاس می‌شوند.

import { type Dispatch, type SetStateAction } from "react";
import { AdminTextarea } from "../ui";
import { errCls, labelCls } from "./create/form-classes";

export function AssignmentExpectedActionBlock({
  expectedAction,
  setExpectedAction,
  errors,
  clearError,
}: {
  expectedAction: string;
  setExpectedAction: Dispatch<SetStateAction<string>>;
  errors: Record<string, string>;
  clearError: (key: string) => void;
}) {
  return (
    <div>
      <label htmlFor="f-action" className={labelCls}>
        شرح اقدام مورد انتظار <span className="text-cdanger" aria-hidden>*</span>
      </label>
      <AdminTextarea
        id="f-action"
        value={expectedAction}
        onChange={(e) => {
          setExpectedAction(e.target.value);
          clearError("expectedAction");
        }}
        rows={3}
        aria-invalid={Boolean(errors.expectedAction)}
        aria-describedby={errors.expectedAction ? "err-action" : undefined}
        className={errors.expectedAction ? "border-cdanger/60" : ""}
        placeholder="اقدام مشخص، خروجی مورد انتظار و محدوده پاسخگویی اداره کل مجری را شرح دهید..."
      />
      {errors.expectedAction && (
        <p id="err-action" role="alert" className={errCls}>
          {errors.expectedAction}
        </p>
      )}
    </div>
  );
}

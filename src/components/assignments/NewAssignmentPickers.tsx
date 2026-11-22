"use client";

// برگه‌های انتخاب تاریخ/ساعت فرم ثبت دستور — چهار برگهٔ JalaliDatePicker و TimePickerSheet
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { JalaliDatePicker, TimePickerSheet } from "@/components/app/Pickers";
import { quickDeadlineKey } from "./new/doc-types";

export function NewAssignmentPickers({
  pickRegDate,
  setPickRegDate,
  regDateKey,
  setRegDateKey,
  quickDeadline,
  setQuickDeadline,
  setDeadlineDateKey,
  setFollowUpDateKey,
  pickDeadlineDate,
  setPickDeadlineDate,
  deadlineDateKey,
  pickDeadlineTime,
  setPickDeadlineTime,
  deadlineMin,
  setDeadlineMin,
  pickOrderTime,
  setPickOrderTime,
  orderMin,
  setOrderMin,
  clearError,
}: {
  pickRegDate: boolean;
  setPickRegDate: Dispatch<SetStateAction<boolean>>;
  regDateKey: string;
  setRegDateKey: Dispatch<SetStateAction<string>>;
  quickDeadline: string | null;
  setQuickDeadline: Dispatch<SetStateAction<string | null>>;
  setDeadlineDateKey: Dispatch<SetStateAction<string>>;
  setFollowUpDateKey: Dispatch<SetStateAction<string>>;
  pickDeadlineDate: boolean;
  setPickDeadlineDate: Dispatch<SetStateAction<boolean>>;
  deadlineDateKey: string;
  pickDeadlineTime: boolean;
  setPickDeadlineTime: Dispatch<SetStateAction<boolean>>;
  deadlineMin: number;
  setDeadlineMin: Dispatch<SetStateAction<number>>;
  pickOrderTime: boolean;
  setPickOrderTime: Dispatch<SetStateAction<boolean>>;
  orderMin: number;
  setOrderMin: Dispatch<SetStateAction<number>>;
  clearError: (key: string) => void;
}) {
  return (
    <>
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDateKey}
        onChange={(k) => {
          setRegDateKey(k);
          // با تغییر تاریخ سند، گزینهٔ سریع فعال دوباره اعمال می‌شود (۳ روز = ۳ روز بعد از تاریخ جدید)
          if (quickDeadline) {
            const key = quickDeadlineKey(quickDeadline, k);
            setDeadlineDateKey(key);
            setFollowUpDateKey(key);
          }
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDateKey}
        onChange={(k) => {
          // تاریخ دلخواه مهلت — از حالت گزینهٔ سریع خارج می‌شود؛ موعد پیگیری همگام می‌ماند
          setDeadlineDateKey(k);
          setFollowUpDateKey(k);
          setQuickDeadline(null);
          clearError("deadlineDateKey");
        }}
      />
      <TimePickerSheet
        open={pickDeadlineTime}
        onClose={() => setPickDeadlineTime(false)}
        value={deadlineMin}
        onChange={setDeadlineMin}
      />
      <TimePickerSheet
        open={pickOrderTime}
        onClose={() => setPickOrderTime(false)}
        value={orderMin}
        onChange={setOrderMin}
      />
    </>
  );
}

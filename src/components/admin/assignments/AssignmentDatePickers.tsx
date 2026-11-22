"use client";

// دو برگهٔ انتخاب تاریخ دیالوگ تکلیف (تاریخ سند + تاریخ مهلت) — جدا شده از
// CreateAssignmentDialog به‌صورت مکانیکی (فقط جابجایی کد). state در فایل اصلی می‌ماند.

import { type Dispatch, type SetStateAction } from "react";
import { JalaliDatePicker } from "@/components/app/Pickers";
import { quickDeadlineKey } from "./create/doc-types";

export function AssignmentDatePickers({
  pickRegDate,
  setPickRegDate,
  regDate,
  setRegDate,
  quickDeadline,
  setDeadlineDate,
  setQuickDeadline,
  pickDeadlineDate,
  setPickDeadlineDate,
  deadlineDate,
}: {
  pickRegDate: boolean;
  setPickRegDate: Dispatch<SetStateAction<boolean>>;
  regDate: string;
  setRegDate: Dispatch<SetStateAction<string>>;
  quickDeadline: string | null;
  setDeadlineDate: Dispatch<SetStateAction<string>>;
  setQuickDeadline: Dispatch<SetStateAction<string | null>>;
  pickDeadlineDate: boolean;
  setPickDeadlineDate: Dispatch<SetStateAction<boolean>>;
  deadlineDate: string;
}) {
  return (
    <>
      <JalaliDatePicker
        open={pickRegDate}
        onClose={() => setPickRegDate(false)}
        value={regDate}
        onChange={(k) => {
          setRegDate(k);
          // با تغییر تاریخ سند، گزینهٔ سریع فعال دوباره اعمال می‌شود (۳ روز = ۳ روز بعد از تاریخ جدید)
          if (quickDeadline) setDeadlineDate(quickDeadlineKey(quickDeadline, k));
          setPickRegDate(false);
        }}
      />
      <JalaliDatePicker
        open={pickDeadlineDate}
        onClose={() => setPickDeadlineDate(false)}
        value={deadlineDate}
        onChange={(k) => {
          // تاریخ دلخواه مهلت — از حالت گزینهٔ سریع خارج می‌شود
          setDeadlineDate(k);
          setQuickDeadline(null);
          setPickDeadlineDate(false);
        }}
      />
    </>
  );
}

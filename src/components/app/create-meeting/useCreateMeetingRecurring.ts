"use client";

// منطق تکرار رویداد (هفتگی/ماهانه) — جدایش از useCreateMeeting (فقط جابجایی کد)
import { useState } from "react";
import type { Meeting } from "@/lib/types";
import { addDaysKey, jalaliDow, keyToDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";

export function useCreateMeetingRecurring(
  editing: Meeting | undefined,
  dateKey: string,
) {
  const [isRecurring, setIsRecurring] = useState(!!editing?.recurring);
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(editing?.recurring?.pattern ?? "weekly");
  const [recurDays, setRecurDays] = useState<number[]>(editing?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState<number | undefined>(editing?.recurring?.dayOfMonth);
  const [recurEndDateKey, setRecurEndDateKey] = useState(editing?.recurring?.endDateKey ?? "");

  const toggleRecurring = (v: boolean) => {
    setIsRecurring(v);
    if (!v) return;
    if (recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(dateKey))]);
    if (!recurEndDateKey) setRecurEndDateKey(addDaysKey(dateKey, 30));
  };

  const recurringConfig: Meeting["recurring"] | undefined = isRecurring
    ? recurPattern === "weekly"
      ? { pattern: "weekly", daysOfWeek: recurDays, endDateKey: recurEndDateKey || undefined }
      : { pattern: "monthly", dayOfMonth: recurDayOfMonth, endDateKey: recurEndDateKey || undefined }
    : undefined;

  const recurSummary = !isRecurring
    ? ""
    : recurPattern === "weekly"
      ? "هفتگی • " + (recurDays.length
          ? recurDays.map((d) => ["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنج‌شنبه","جمعه"][d]).join("، ")
          : "بدون روز انتخاب‌شده")
      : "ماهانه • روز " + (recurDayOfMonth ? toFa(recurDayOfMonth) : "—");

  return {
    isRecurring, setIsRecurring, recurPattern, setRecurPattern,
    recurDays, setRecurDays, recurDayOfMonth, setRecurDayOfMonth,
    recurEndDateKey, setRecurEndDateKey, toggleRecurring, recurringConfig, recurSummary,
  };
}

"use client";

// فرادادهٔ پنجرهٔ «مصوبات» — ثابت‌ها، برچسب‌ها و کمکی‌های خالص
// (جابه‌جایی‌شده از CouncilsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { diffDaysKeys, parseJKey } from "@/lib/jalali";
import type { Assignment } from "@/lib/types";
import { deadlineInfo } from "@/lib/deadlines";

export type Period = "week" | "month" | "quarter" | "all";
export type StateFilter = "all" | "open" | "done" | "late";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

/** وضعیت کلی مصوبه: باز/در حال اجرا، تکمیل‌شده، دارای تأخیر (محاسبه‌ای از مهلت) */
export type CouncilState = "open" | "done" | "late";
export function councilStateOf(a: Assignment, now: Date): CouncilState {
  if (a.status === "archived") return "done";
  const m = deadlineInfo(a, now);
  return m.tone === "late" ? "late" : "open";
}

/** آیا تاریخ ثبت در بازهٔ انتخابی است؟ (همه = بدون محدودیت) */
export function inPeriod(a: Assignment, period: Period, todayKey: string): boolean {
  if (period === "all") return true;
  if (period === "week") {
    const d = diffDaysKeys(a.regDateKey, todayKey);
    return d >= -6 && d <= 0;
  }
  const reg = parseJKey(a.regDateKey);
  const now = parseJKey(todayKey);
  if (period === "month") return reg.jy === now.jy && reg.jm === now.jm;
  const cur = now.jy * 12 + (now.jm - 1);
  const r = reg.jy * 12 + (reg.jm - 1);
  return r <= cur && r >= cur - 2;
}

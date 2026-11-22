"use client";

// فرادادهٔ پنجرهٔ «دستورات شفاهی» — ثابت‌ها، برچسب‌ها و کمکیِ خالص بازهٔ زمانی
// (جابه‌جایی‌شده از VerbalCommandsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { diffDaysKeys, parseJKey } from "@/lib/jalali";
import type { Assignment } from "@/lib/types";

export type Period = "week" | "month" | "quarter" | "all";
export type StateFilter = "all" | "open" | "in_progress" | "completed" | "late";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

export const STATE_FILTERS: { key: Exclude<StateFilter, "all">; label: string; tone: "warn" | "primary" | "success" | "late" }[] = [
  { key: "open", label: "باز", tone: "warn" },
  { key: "in_progress", label: "در حال انجام", tone: "primary" },
  { key: "completed", label: "تکمیل‌شده", tone: "success" },
  { key: "late", label: "دارای تأخیر", tone: "late" },
];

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

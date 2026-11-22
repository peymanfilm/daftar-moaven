"use client";

// فرادادهٔ پنجرهٔ «مکاتبات» — ثابت‌ها، برچسب‌ها و کمکیِ خالص بازهٔ زمانی
// (جابه‌جایی‌شده از CorrespondencePane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { diffDaysKeys, parseJKey } from "@/lib/jalali";
import type { CorrReplyState, Assignment } from "@/lib/types";
import type { ChipTone } from "./shared";

export type Period = "week" | "month" | "quarter" | "all";

export const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

export const REPLY_STATES: { key: CorrReplyState; label: string; tone: ChipTone }[] = [
  { key: "awaiting", label: "در انتظار پاسخ", tone: "warn" },
  { key: "late", label: "تأخیر در پاسخ", tone: "late" },
  { key: "answered", label: "پاسخ‌داده‌شده", tone: "success" },
  { key: "none", label: "بی‌نیاز از پاسخ", tone: "muted" },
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

export type ReplyFilter = "all" | CorrReplyState;

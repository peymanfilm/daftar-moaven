// تاریخ‌نمایش مشترک بخش‌های «مستندات» و «پیگیری‌ها» تکالیف (استخراج‌شده از AssignmentExtras)

import { dateToKey, fmtJDate } from "@/lib/jalali";

export function faDate(ts: number): string {
  return fmtJDate(dateToKey(new Date(ts)));
}

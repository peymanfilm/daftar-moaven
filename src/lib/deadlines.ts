// منطق مهلت تکالیف — تنها مرجع (قبلاً در ActivePane/ArchivePane/ApprovalsPane/AnalyticsPane تکرار شده بود)
import type { Assignment } from "./types";
import { dateToKey, diffDaysKeys } from "./jalali";
import { toFaDigits } from "./digits";
import { MINUTES_PER_DAY } from "./constants";

export type DeadlineTone = "ok" | "soon" | "late";

type DeadlineInput = Pick<Assignment, "deadlineDateKey" | "deadlineMin">;

/** دقیقهٔ باقی‌مانده تا مهلت (منفی = تاخیر) */
export function minutesToDeadline(a: DeadlineInput, now: Date): number {
  const days = diffDaysKeys(a.deadlineDateKey, dateToKey(now)); // مثبت = مهلت در آینده
  return days * MINUTES_PER_DAY + (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
}

/** برچسب فارسی مهلت: «۳ روز و ۴ ساعت مانده» / «۱۴ ساعت مانده» / «۲ روز تاخیر» */
export function deadlineInfo(a: DeadlineInput, now: Date): { text: string; tone: DeadlineTone } {
  const diffMin = minutesToDeadline(a, now);
  if (diffMin < 0) {
    const over = -diffMin;
    // تاخیر: روزِ جاریِ تاخیر شمرده می‌شود (سقف) — مثال: «۲ روز تاخیر»
    if (over >= MINUTES_PER_DAY) return { text: `${toFaDigits(Math.ceil(over / MINUTES_PER_DAY))} روز تاخیر`, tone: "late" };
    return { text: `${toFaDigits(Math.max(1, Math.ceil(over / 60)))} ساعت تاخیر`, tone: "late" };
  }
  const days = Math.floor(diffMin / MINUTES_PER_DAY);
  const hours = Math.floor((diffMin % MINUTES_PER_DAY) / 60);
  if (days >= 1) {
    return {
      text:
        hours >= 1
          ? `${toFaDigits(days)} روز و ${toFaDigits(hours)} ساعت مانده`
          : `${toFaDigits(days)} روز مانده`,
      tone: "ok",
    };
  }
  return { text: `${toFaDigits(Math.max(1, hours))} ساعت مانده`, tone: "soon" };
}

export function deadlineChipClass(tone: DeadlineTone): string {
  if (tone === "late") return "bg-cdanger/10 text-cdanger";
  if (tone === "soon") return "bg-cwarn/10 text-cwarn";
  return "bg-csuccess/10 text-csuccess";
}

/** آیا تکلیف نیازمند تصمیم دبیرخانه است (تمدید یا اختتام)؟ */
export function needsDecision(status: Assignment["status"]): boolean {
  return status === "awaiting_ext" || status === "awaiting_closure";
}

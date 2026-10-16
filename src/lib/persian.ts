// ابزارهایnormalize‌سازی متن فارسی و قالب‌بندی تاریخ — مرجع واحد کل پروژه
import { toEnDigits } from "./digits";
import { fmtJDate } from "./jalali";

/**
 * نر막‌سازی متن فارسی برای جستجو و مقایسه:
 * - ارقام فارسی/عربی → لاتین
 * - ي/ى → ی، ك → ک
 * - نیم‌فاصله → فاصله
 * - حروف کوچک و trim
 */
export function norm(s: string): string {
  return toEnDigits(s)
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .toLowerCase()
    .trim();
}

/** تاریخ شمسی کوتاه «۳ آبان» (بدون سال) */
export function jD(key: string): string {
  return fmtJDate(key, { withYear: false });
}

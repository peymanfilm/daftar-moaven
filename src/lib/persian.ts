// ابزارهایnormalize‌سازی متن فارسی و قالب‌بندی تاریخ — مرجع واحد کل پروژه
import { toEnDigits } from "./digits";
import { fmtJDate } from "./jalali";

/**
 * نرمال‌سازی متن فارسی برای جستجو و مقایسه:
 * - ارقام فارسی/عربی → لاتین
 * - ي/ى/ئ → ی، ك → ک
 * - أ/إ/آ/ٱ → ا، ة → ه، ؤ → و، ء → حذف
 * - نیم‌فاصله → فاصله
 * - حروف کوچک و trim
 *
 * این تابع مرجع جستجو/مقایسه در کل پروژه است؛ نگاشت‌های جدید فقط «تجمعی»
 * اضافه می‌شوند و نام/امضای تابع تغییر نمی‌کند تا فراخوان‌های فعلی سالم بمانند.
 */
export function norm(s: string): string {
  return toEnDigits(s)
    .replace(/[يىئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ء/g, "")
    .replace(/\u200c/g, " ")
    .toLowerCase()
    .trim();
}

/** تاریخ شمسی کوتاه «۳ آبان» (بدون سال) */
export function jD(key: string): string {
  return fmtJDate(key, { withYear: false });
}

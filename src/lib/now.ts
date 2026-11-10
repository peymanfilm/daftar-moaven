// «الان» پین‌شده به منطقهٔ زمانی سازمان (Asia/Tehran)
// ----------------------------------------------------------
// رویدادها با دقیقهٔ شبانه‌روزی تهران مقایسه می‌شوند؛ اما تا پیش از این،
// «الان» از ساعت دستگاه خوانده می‌شد (getHours محلی). روی گوشی‌هایی که
// منطقهٔ زمانی‌شان تهران نیست (یا ساعت دستی تنظیم شده) خط «الان» و
// وضعیت «در جریان» چند ساعت خطا داشت. با Intl، زمان به‌صورت قطعی از
// منطقهٔ زمانی تهران استخراج می‌شود — مستقل از تنظیمات دستگاه.

import { dateToKey } from "./jalali";

export const APP_TIMEZONE = "Asia/Tehran";

/**
 * دقیقهٔ فعلی روز (۰..۱۴۳۹) در منطقهٔ زمانی داده‌شده — پیش‌فرض تهران.
 * اگر Intl در دسترس نبود، به ساعت محلی دستگاه برمی‌گردد (fallback امن).
 */
export function minutesInDay(date: Date = new Date(), tz: string = APP_TIMEZONE): number {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    }).formatToParts(date);
    const h = Number(parts.find((p) => p.type === "hour")?.value);
    const m = Number(parts.find((p) => p.type === "minute")?.value);
    if (Number.isFinite(h) && Number.isFinite(m)) return (h % 24) * 60 + m;
  } catch {
    /* fallback زیر */
  }
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * کلید جلالی «امروز» (jy-jm-jd) در منطقهٔ زمانی داده‌شده — پیش‌فرض تهران.
 * مرز نیمه‌شب «امروز» هم با تقویم تهران یکی می‌ماند، نه با ساعت دستگاه.
 */
export function dayKeyInTz(date: Date = new Date(), tz: string = APP_TIMEZONE): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const y = Number(parts.find((p) => p.type === "year")?.value);
    const mo = Number(parts.find((p) => p.type === "month")?.value);
    const d = Number(parts.find((p) => p.type === "day")?.value);
    // ساخت Date محلی از اجزای دقیق تهران → تبدیل جلالی بدون خطای منطقهٔ زمانی
    if (Number.isFinite(y) && Number.isFinite(mo) && Number.isFinite(d)) {
      return dateToKey(new Date(y, mo - 1, d));
    }
  } catch {
    /* fallback زیر */
  }
  return dateToKey(date);
}

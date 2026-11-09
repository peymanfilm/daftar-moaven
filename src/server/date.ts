// مرز تبدیل تاریخ — دیتابیس میلادی است، قرارداد API با کلاینت «dateKey شمسی»
//
// همهٔ endpointها تاریخ را به‌صورت رشتهٔ شمسی «1404-07-23» می‌گیرند و می‌دهند
// (همان قراردادی که کلاینت از قبل با آن کار می‌کند) و فقط در همین لایه
// به Date میلادی برای ذخیره تبدیل می‌شود. این کار مهاجرت کلاینت را کم‌هزینه می‌کند.

import { dateToKey, keyToDate, parseJKey } from "@/lib/jalali";

/** تاریخ شمسی «1404-07-23» → Date میلادی در UTC (فقط روز، بدون زمان) */
export function keyToDateUTC(key: string): Date {
  const { jy, jm, jd } = parseJKey(key);
  const g = keyToDate(`${jy}-${String(jm).padStart(2, "0")}-${String(jd).padStart(2, "0")}`);
  return new Date(Date.UTC(g.getFullYear(), g.getMonth(), g.getDate()));
}

/**
 * Date میلادی → تاریخ شمسی «1404-07-23».
 * Prisma برای @db.Date مقدار را در UTC با زمان 00:00 برمی‌گرداند؛ پس اجزای
 * UTC همان «روز» ذخیره‌شده‌اند و با ظهر محلی به toJalali داده می‌شوند.
 */
export function dateUTCToKey(date: Date | null | undefined): string | null {
  if (!date) return null;
  const local = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12);
  return dateToKey(local);
}

/**
 * امروز به‌صورت dateKey شمسی در منطقهٔ زمانی سامانه.
 * سرور ممکن است UTC باشد؛ پس منطقهٔ زمانی از APP_TIMEZONE خوانده می‌شود
 * (پیش‌فرض Asia/Tehran) تا «امروز» با تقویم کاربر یکی باشد.
 */
const TIMEZONE = process.env.APP_TIMEZONE?.trim() || "Asia/Tehran";

/**
 * آفست منطقهٔ زمانی سامانه بر حسب دقیقه (ایران UTC+03:30 — از ۱۴۰۱ ساعت تابستانی ندارد).
 * برای محاسبهٔ timestamp واقعی «تاریخ + دقیقه از نیمه‌شب» سمت سرور.
 */
const TZ_OFFSET_MIN = 210;

/** timestamp شروع رویداد (UTC) — معادل همان «meetingStartMs» سمت کلاینت در منطقهٔ زمانی سامانه */
export function meetingStartUTC(dateKey: string, startMin: number): Date {
  return new Date(keyToDateUTC(dateKey).getTime() + (startMin - TZ_OFFSET_MIN) * 60000);
}

export function todayKey(now: Date = new Date()): string {
  // اجزای تاریخ را در منطقهٔ زمانی سامانه استخراج می‌کنیم (نه ساعت محلی سرور)
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const local = new Date(get("year"), get("month") - 1, get("day"), 12);
  return dateToKey(local);
}

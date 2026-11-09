// ابزارهای قالب‌بندی فارسی: اعداد، زمان، مدت

import { keyToDate, toJalali } from "./jalali";
import { toFaDigits, toEnDigits } from "./digits";

export const toFa = toFaDigits;
export { toEnDigits };

/**
 * تعداد روزهای ماموریت — روز شروع و روز پایان هر دو حساب می‌شوند
 * (ماموریت یک‌روزه = ۱ روز). در خروجی داده‌ها و گزارش‌ها شفاف نمایش داده می‌شود.
 */
export function missionDayCount(startDateKey: string, endDateKey: string): number {
  if (!startDateKey || !endDateKey) return 0;
  const a = keyToDate(startDateKey).getTime();
  const b = keyToDate(endDateKey).getTime();
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
}

/** دقیقه از نیمه‌شب -> ۱۰:۳۰ */
export function fmtTime(min: number): string {
  const m = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${toFa(h)}:${toFa(String(mm).padStart(2, "0"))}`;
}

/** نمایش ساعت به انگلیسی برای input (۱۰:۳۰ -> 10:30) */
export function minToClock(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function clockToMin(clock: string): number {
  // ارقام فارسی/عربی و فاصله‌های احتمالی هم پذیرفته می‌شوند (ورودی‌های غیرلاتین قدیمی)
  const [hs, ms] = toEnDigits(clock).trim().split(":");
  const h = parseInt(hs, 10);
  if (!Number.isFinite(h)) return NaN;
  const m = parseInt(ms ?? "0", 10);
  return h * 60 + (Number.isFinite(m) ? m : 0);
}

/** مدت: ۹۰ دقیقه -> «۱ ساعت و ۳۰ دقیقه» */
export function fmtDuration(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h && mm) return `${toFa(h)} ساعت و ${toFa(mm)} دقیقه`;
  if (h) return `${toFa(h)} ساعت`;
  return `${toFa(mm)} دقیقه`;
}

/** شمارشگر معکوس ۰۰:۲۸:۴۵ */
export function fmtCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${toFa(String(h).padStart(2, "0"))}:${toFa(String(m).padStart(2, "0"))}:${toFa(
    String(s).padStart(2, "0"),
  )}`;
}

/**
 * شمارش معکوس بلند برای رویدادهای روزهای آینده — روزها را هم در می‌آورد.
 * مثال: «۳ روز و ۰۵:۳۰:۱۲» یا برای همین امروز فقط «۰۵:۳۰:۱۲».
 * مبنای محاسبه باید تایم‌استمپ واقعی رویداد (dateKey + ساعت شروع) باشد، نه امروز.
 */
export function fmtCountdownLong(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const clock = `${toFa(String(h).padStart(2, "0"))}:${toFa(String(m).padStart(2, "0"))}:${toFa(
    String(s).padStart(2, "0"),
  )}`;
  return days > 0 ? `${toFa(days)} روز و ${clock}` : clock;
}

/** زمان جاری ۱۰:۲۴ */
export function fmtNow(date: Date): string {
  return fmtTime(date.getHours() * 60 + date.getMinutes());
}

/** مهر تاریخی ۱۴۰۴/۰۷/۲۳ ۱۶:۴۰ */
export function fmtStamp(ts: number): string {
  const d = new Date(ts);
  const j = toJalali(d);
  return `${toFa(j.jy)}/${toFa(String(j.jm).padStart(2, "0"))}/${toFa(String(j.jd).padStart(2, "0"))} ${fmtTime(
    d.getHours() * 60 + d.getMinutes(),
  )}`;
}

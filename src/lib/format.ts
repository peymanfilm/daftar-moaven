// ابزارهای قالب‌بندی فارسی: اعداد، زمان، مدت

import { toJalali } from "./jalali";

export function toFa(input: number | string): string {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  return String(input).replace(/[0-9]/g, (d) => fa[Number(d)]);
}

export function toEnDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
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
  const [h, m] = clock.split(":").map((x) => parseInt(x, 10));
  return h * 60 + (m || 0);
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

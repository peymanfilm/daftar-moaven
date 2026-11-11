// ---------------------------------------------
// تقویم شمسی (جلالی) - تبدیل و ابزارهای کمکی
// الگوریتم استاندارد تبدیل جلالی <-> میلادی
// ---------------------------------------------

import { toFaDigits as faDigits } from "./digits";

export interface JDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

function div(a: number, b: number): number {
  return Math.trunc(a / b); // مهم: ترونکاسیون (مطابق jalaali-js)، نه floor
}
function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

export function toJalali(date: Date): JDate {
  return d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
}

export function toGregorian(jy: number, jm: number, jd: number): Date {
  const g = d2g(j2d(jy, jm, jd));
  return new Date(g.gy, g.gm - 1, g.gd);
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return jalCal(jy).leap === 0 ? 30 : 29;
}

export function isJalaliLeap(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

// ---------------- نام‌ها ----------------

export const J_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

/** روزهای هفته از شنبه */
export const J_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];
export const J_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/** ایندکس روز هفته شمسی: 0=شنبه ... 6=جمعه */
export function jalaliDow(date: Date): number {
  return (date.getDay() + 1) % 7;
}

// ---------------- کلید تاریخ ----------------

export function jKey(d: JDate): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.jy}-${p(d.jm)}-${p(d.jd)}`;
}

export function parseJKey(key: string): JDate {
  const [jy, jm, jd] = key.split("-").map((x) => parseInt(x, 10));
  return { jy, jm, jd };
}

export function dateToKey(date: Date): string {
  return jKey(toJalali(date));
}

export function keyToDate(key: string): Date {
  const d = parseJKey(key);
  return toGregorian(d.jy, d.jm, d.jd);
}

export function addDaysKey(key: string, days: number): string {
  const d = keyToDate(key);
  d.setDate(d.getDate() + days);
  return dateToKey(d);
}

/**
 * افزودن n ماه تقویمی شمسی به یک dateKey — نه ۳۰ روز ثابت.
 * روزِ خارج از طول ماه مقصد (مثل ۳۱ مرداد → شهریور) به پایان همان ماه گیر می‌افتد.
 */
export function addMonthsKey(key: string, months: number): string {
  const d = parseJKey(key);
  const total = d.jy * 12 + (d.jm - 1) + months;
  const jy = Math.floor(total / 12);
  const jm = (((total % 12) + 12) % 12) + 1;
  const jd = Math.min(d.jd, jalaliMonthLength(jy, jm));
  return jKey({ jy, jm, jd });
}

/**
 * timestamp شروع یک رویداد به وقت محلی — مرجع واحد گیت‌های زمانی UI
 * (مثل دکمهٔ «انجام شد» که فقط بعد از فرا رسیدن وقت شروع ظاهر می‌شود)
 */
export function meetingStartMs(dateKey: string, startMin: number): number {
  const d = keyToDate(dateKey);
  d.setHours(Math.floor(startMin / 60), startMin % 60, 0, 0);
  return d.getTime();
}

/** آیا وقت شروع رویداد فرا رسیده است؟ (حتی چند لحظه بعد از شروع) */
export function startReached(dateKey: string, startMin: number, nowMs: number): boolean {
  return meetingStartMs(dateKey, startMin) <= nowMs;
}

export function diffDaysKeys(a: string, b: string): number {
  const ms = keyToDate(a).getTime() - keyToDate(b).getTime();
  return Math.round(ms / 86400000);
}

// ---------------- قالب‌بندی ----------------

export function fmtJDate(key: string, opts?: { withYear?: boolean; withWeekday?: boolean }): string {
  const d = parseJKey(key);
  const base = `${faDigits(d.jd)} ${J_MONTHS[d.jm - 1]}`;
  const withYear = opts?.withYear !== false;
  const wd = opts?.withWeekday ? `${J_WEEKDAYS[jalaliDow(keyToDate(key))]} ` : "";
  return `${wd}${base}${withYear ? ` ${faDigits(d.jy)}` : ""}`;
}

export function fmtJFull(key: string): string {
  const d = parseJKey(key);
  return `${J_WEEKDAYS[jalaliDow(keyToDate(key))]} ${faDigits(d.jd)} ${J_MONTHS[d.jm - 1]} ${faDigits(d.jy)}`;
}

/** قالب رسمی و خوانای فارسی با ویرگول — مثال: «یکشنبه، ۲۵ مرداد ۱۴۰۲»
 *  مطابق دستورالعمل، فرم‌های ثبت/ویرایش رویداد از این قالب استفاده می‌کنند. */
export function fmtJDateLong(key: string): string {
  const d = parseJKey(key);
  return `${J_WEEKDAYS[jalaliDow(keyToDate(key))]}، ${faDigits(d.jd)} ${J_MONTHS[d.jm - 1]} ${faDigits(d.jy)}`;
}

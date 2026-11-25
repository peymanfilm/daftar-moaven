// ورود انبوه تکالیف از اکسل — بخش تجزیه: ستون‌های قالب، نرمال‌سازی متن فارسی،
// تاریخ/ساعت شمسی، نام‌ها و تطبیق هدر.
// (بخشی از assignment-import — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)
// ساخت payload ردیف در build.ts و ترکیب در index.ts است.

import { addDaysKey, addMonthsKey, jalaliMonthLength } from "@/lib/jalali";
import type { Importance } from "@/lib/types";

/** حداقل شکل کاربر برای تطبیق نام مجریان — هم ServerUser (وب) هم SafeUser (سرور) */
export interface ServerUserLike {
  id: string;
  name: string;
  roleTitle: string;
  userRole: string;
  deleted?: boolean;
}

/** کلیدهای استاندارد ستون‌های قالب — کلید JSON ردیف‌ها در ارسال به سرور همین‌ها هستند */
export const IMPORT_COLS = {
  type: "نوع تکلیف",
  subject: "موضوع",
  session: "عنوان جلسه",
  text: "متن مصوبه",
  action: "شرح اقدام مورد انتظار",
  letterNo: "شماره سند",
  regDate: "تاریخ سند",
  deadlineDate: "مهلت اقدام",
  deadlineTime: "ساعت مهلت",
  executors: "مجریان",
  cc: "رونوشت‌ها",
  importance: "اهمیت",
  steps: "مراحل اجرا",
  sender: "فرستنده نامه",
  issuer: "صادرکننده ابلاغیه",
  place: "محل دستور",
  orderTime: "ساعت دستور",
  director: "اداره کل",
  clause: "متن بند",
} as const;

export type ImportRowKey = keyof typeof IMPORT_COLS;
export type ImportRow = Partial<Record<ImportRowKey, string>>;

/** مترادف‌های پذیرفته‌شدهٔ هر ستون — تطبیق هدر اکسل با نرمال‌سازی ی/ک و فاصله */
const HEADER_ALIASES: Record<ImportRowKey, string[]> = {
  type: ["نوع تکلیف", "نوع سند", "نوع", "دسته"],
  subject: ["موضوع", "موضوع تکلیف", "موضوع مصوبه", "موضوع ابلاغیه", "عنوان تکلیف", "عنوان"],
  // قالب قدیمی «عنوان جلسه / موضوع» هم پذیرفته می‌شود تا فایل‌های قبلی بی‌دردسر بخوانند
  session: ["عنوان جلسه", "جلسه", "رویداد", "عنوان جلسه / موضوع"],
  text: ["متن مصوبه", "متن", "شرح مصوبه", "بند مصوبه"],
  action: ["شرح اقدام مورد انتظار", "شرح اقدام", "اقدام مورد انتظار", "اقدام"],
  letterNo: ["شماره سند", "شماره", "شماره نامه", "شماره مصوبه"],
  regDate: ["تاریخ سند", "تاریخ سند (تصویب)", "تاریخ تصویب", "تاریخ مصوبه", "تاریخ ابلاغ", "تاریخ"],
  deadlineDate: ["مهلت اقدام", "مهلت", "تاریخ مهلت", "ددلاین"],
  deadlineTime: ["ساعت مهلت", "ساعت", "زمان مهلت"],
  executors: ["مجریان", "مجری", "مسئول اجرا", "مسئولان اجرا"],
  cc: ["رونوشت‌ها", "رونوشت", "رونوشتها", "کاربرونوشت"],
  importance: ["اهمیت", "اولویت", "فوریت"],
  steps: ["مراحل اجرا", "مراحل", "گام‌ها", "مراحل اجرای مصوبه"],
  sender: ["فرستنده نامه", "فرستنده"],
  issuer: ["صادرکننده ابلاغیه", "صادرکننده", "مرجع صدور"],
  place: ["محل دستور", "محل صدور دستور", "محل صدور"],
  orderTime: ["ساعت دستور", "ساعت صدور دستور"],
  director: ["اداره کل", "مدیرکل", "اداره کل مرتبط", "مدیرکل مسئول"],
  clause: ["متن بند", "بند", "متن بند ابلاغیه", "شرح بند"],
};

// ---------------- نرمال‌سازی متن ----------------

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** ارقام فارسی/عربی → لاتین + یکدست‌سازی ی/ک عربی + جمع‌کردن فاصله‌ها */
export function normalizeFa(s: string): string {
  let out = "";
  for (const ch of s ?? "") {
    const fi = FA_DIGITS.indexOf(ch);
    const ai = AR_DIGITS.indexOf(ch);
    if (fi >= 0) out += String(fi);
    else if (ai >= 0) out += String(ai);
    else if (ch === "ي") out += "ی";
    else if (ch === "ك") out += "ک";
    else if (ch === "\u200c") out += "\u200c"; // نیم‌فاصله حفظ می‌شود
    else out += ch;
  }
  return out.trim().replace(/[ \t]+/g, " ");
}

function normKey(s: string): string {
  return normalizeFa(s).replace(/[\s_]+/g, "").replace(/[«»"']/g, "");
}

// ---------------- نوع سند ----------------

export type ImportDocType = "council" | "note" | "memo" | "verbal";

/** نوع تکلیف از متن ستون — «مکاتبات، مصوبه، ابلاغیه، دستور شفاهی» و مترادف‌ها */
export function mapDocType(raw: string): ImportDocType | null | "empty" {
  const k = normKey(raw);
  if (!k) return "empty";
  if (["مصوبه", "مصوبات", "شورا", "council"].includes(k)) return "council";
  if (["مکاتبات", "مکاتبه", "نامه", "نامهها", "نامهاداری", "note"].includes(k)) return "note";
  if (["ابلاغیه", "ابلاغیهها", "ابلاغ", "circular", "memo"].includes(k)) return "memo";
  if (["دستورشفاهی", "شفاهی", "دستور", "verbal"].includes(k)) return "verbal";
  return null;
}

// ---------------- تاریخ شمسی ----------------

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * تاریخ شمسی مطلق — قالب آزاد ۱۴۰۵/۰۸/۲۴ یا ۱۴۰۵-۸-۲ یا ۱۴۰۵.۸.۲۴
 * خروجی: dateKey استاندارد ۱۴۰۵-۰۸-۲۴ | null (نامعتبر) | "empty"
 */
export function parseJalaliDate(raw: string): string | null | "empty" {
  const s = normalizeFa(raw).replace(/[٫.]/g, "/");
  if (!s) return "empty";
  const m = s.match(/^(\d{3,4})[/\-\s](\d{1,2})[/\-\s](\d{1,2})$/);
  if (!m) return null;
  const jy = Number(m[1]);
  const jm = Number(m[2]);
  const jd = Number(m[3]);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12) return null;
  if (jd < 1 || jd > jalaliMonthLength(jy, jm)) return null;
  return `${jy}-${pad2(jm)}-${pad2(jd)}`;
}

/**
 * مهلت اقدام — تاریخ مطلق شمسی یا نسبی نسبت به تاریخ سند (مثل گزینه‌های سریع فرم):
 * «۳ روز»، «۲ هفته»، «۱ ماه»، «۷ روز بعد»، «۱ هفته پس از سند»…
 */
export function parseDeadline(raw: string, regKey: string): string | null | "empty" {
  const s = normalizeFa(raw);
  if (!s) return "empty";
  const rel = s.match(/^(\d{1,3})\s*(روز|هفته|ماه)\s*(بعد|پس)?\s*(از)?\s*(سند|تصویب|مصوبه)?$/);
  if (rel) {
    const n = Math.min(365, Number(rel[1]));
    if (rel[2] === "روز") return addDaysKey(regKey, n);
    if (rel[2] === "هفته") return addDaysKey(regKey, n * 7);
    return addMonthsKey(regKey, Math.min(24, n));
  }
  return parseJalaliDate(s);
}

/** ساعت — «۹:۳۰»، «09:30»، «۹» | خروجی: دقیقه از نیمه‌شب */
export function parseClock(raw: string): number | null | "empty" {
  const s = normalizeFa(raw);
  if (!s) return "empty";
  const m = s.match(/^(\d{1,2})(?:[:٫.\s](\d{1,2}))?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

// ---------------- نام‌ها و اهمیت ----------------

/** جداسازی فهرست نام‌ها — «،» یا «,» یا «؛» یا «;» یا خط جدید */
export function splitNames(raw: string): string[] {
  return normalizeFa(raw)
    .split(/[،,؛;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** جداسازی مراحل اجرا — «،» یا «|» یا خط جدید */
export function splitSteps(raw: string): string[] {
  return normalizeFa(raw)
    .split(/[،,؛;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** اهمیت — برچسب‌های فرم (عادی/فوری/آنی و حائز اهمیت) + مترادف‌های رایج | خالی → عادی */
export function mapImportance(raw: string): Importance | null | "empty" {
  const s = normalizeFa(raw);
  if (!s) return "empty";
  const k = normKey(s);
  if (["عادی", "معمولی", "normal"].includes(k)) return "normal";
  if (["فوری", "مهم", "urgent", "important"].includes(k)) return "urgent";
  if (["آنیواهائزاهمیت", "آنیوحائزاهمیت", "حائزاهمیت", "بحرانی", "بسیارفوری", "critical"].includes(k)) return "critical";
  return null;
}

// ---------------- تطبیق مجریان ----------------

export interface ResolvedNames {
  ids: string[];
  missing: string[];
}

/**
 * نام → شناسهٔ کاربر (هم‌سو با فهرست مجریان فرم):
 *  ۱) تطبیق دقیق سمت سازمانی (roleTitle) روی مدیرکل‌های فعال
 *  ۲) «دفتر» → کاربر مسئول دفتر معاونت
 *  ۳) تطبیق دقیق نام کاربر (مدیرکل/دفتر)
 */
export function resolveNames(names: string[], users: ServerUserLike[]): ResolvedNames {
  const directors = users.filter((u) => u.userRole === "director" && !u.deleted);
  const office = users.find((u) => u.userRole === "secretary" && !u.deleted);
  const ids: string[] = [];
  const missing: string[] = [];
  for (const raw of names) {
    const name = normalizeFa(raw);
    const byTitle = directors.find((u) => normalizeFa(u.roleTitle) === name);
    const byName = users.find(
      (u) => !u.deleted && (u.userRole === "director" || u.userRole === "secretary") && normalizeFa(u.name) === name,
    );
    const hit = name === "دفتر" && office ? office : byTitle ?? byName;
    if (hit && !ids.includes(hit.id)) ids.push(hit.id);
    else if (!hit) missing.push(raw.trim());
  }
  return { ids, missing };
}

// ---------------- تطبیق هدر اکسل ----------------

/** نگهداشت هدرها با بهترین مترادف؛ خروجی: کلید ستون → شاخص */
export function matchHeaders(headerCells: string[]): Partial<Record<ImportRowKey, number>> {
  const idx: Partial<Record<ImportRowKey, number>> = {};
  headerCells.forEach((cell, i) => {
    const k = normKey(cell);
    if (!k) return;
    for (const [key, aliases] of Object.entries(HEADER_ALIASES) as [ImportRowKey, string[]][]) {
      if (idx[key] !== undefined) continue;
      if (aliases.some((a) => normKey(a) === k)) idx[key] = i;
    }
  });
  return idx;
}

/** حداقل ستون‌های شناخته‌شده برای پذیرفتن یک شیت به‌عنوان جدول تکالیف */
export const MIN_MATCHED_HEADERS = 4;

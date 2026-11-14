// ورود انبوه تکالیف از فایل اکسل — کتابخانهٔ مشترک کلاینت (پیش‌نمایش) و سرور (اعتبارسنجی نهایی)
//
// نگاشت ستون‌های قالب به payload «تکلیف» برای هر ۴ نوع سند — دقیقاً هم‌سو با فرم‌های
// «تکلیف جدید» (CreateAssignmentDialog وب و NewAssignmentOverlay موبایل):
//  • نوع تکلیف → docType (مکاتبات، مصوبه، ابلاغیه، دستور شفاهی) — خالی = مصوبه (قالب قدیمی)
//  • موضوع → عنوان تکلیف؛ در مصوبه اگر پر شود council.subject هم می‌گیرد و عنوان کارتابل می‌شود
//  • عنوان جلسه → docContext + council.authority مصوبه (مرجع تصویب = عنوان جلسه)
//  • فرستنده/صادرکننده/محل دستور → docContext مکاتبه/ابلاغیه/دستور شفاهی
//  • تاریخ سند → regDate (+ council.adoptedDateKey و circular.publishDateKey و verbal.issueDateKey)
//  • مجریان/رونوشت → نام‌ها به شناسهٔ کاربر (سمت مدیرکل‌ها با match روی roleTitle، «دفتر» روی مسئول دفتر)
//  • مهلت → تاریخ شمسی مطلق یا نسبی («۳ روز»، «۲ هفته»، «۱ ماه» — نسبت به تاریخ سند)
//  • مراحل اجرا → council.steps (جداشده با «،» یا «|») — فقط مصوبه
//
// اعداد فارسی/عربی همه‌جا پذیرفته می‌شوند؛ جداکنندهٔ تاریخ / - . آزاد است.

import { addDaysKey, addMonthsKey, fmtJDate, jalaliMonthLength } from "@/lib/jalali";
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
} as const;

export type ImportRowKey = keyof typeof IMPORT_COLS;
export type ImportRow = Partial<Record<ImportRowKey, string>>;

/** مترادف‌های پذیرفته‌شدهٔ هر ستون — تطبیق هدر اکسل با نرمال‌سازی ی/ک و فاصله */
const HEADER_ALIASES: Record<ImportRowKey, string[]> = {
  type: ["نوع تکلیف", "نوع سند", "نوع", "دسته"],
  subject: ["موضوع", "موضوع تکلیف", "موضوع مصوبه", "عنوان تکلیف", "عنوان"],
  // قالب قدیمی «عنوان جلسه / موضوع» هم پذیرفته می‌شود تا فایل‌های قبلی بی‌دردسر بخوانند
  session: ["عنوان جلسه", "جلسه", "رویداد", "عنوان جلسه / موضوع"],
  text: ["متن مصوبه", "متن", "شرح مصوبه", "بند مصوبه"],
  action: ["شرح اقدام مورد انتظار", "شرح اقدام", "اقدام مورد انتظار", "اقدام"],
  letterNo: ["شماره سند", "شماره", "شماره نامه", "شماره مصوبه"],
  regDate: ["تاریخ سند", "تاریخ سند (تصویب)", "تاریخ تصویب", "تاریخ"],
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

// ---------------- ساخت payload ردیف ----------------

const DEFAULT_DEADLINE_MIN = 12 * 60; // ۱۲:۰۰ — پیش‌فرض فرم
const DEFAULT_ORDER_MIN = 10 * 60; // ۱۰:۰۰ — پیش‌فرض ساعت دستور شفاهی در فرم

/** payload هم‌شکل ورودی فرم «تکلیف جدید» — مستقیم به createAssignment می‌رود */
export interface ImportPayload {
  docType: ImportDocType;
  letterNo: string;
  regDate: string;
  title: string;
  mainDgIds: string[];
  importance: Importance;
  deadlineDate: string;
  deadlineMin: number;
  expectedAction: string;
  cc: string[];
  docContext?: string;
  orderMin?: number;
  council?: {
    subject?: string;
    text: string;
    adoptedDateKey: string;
    authority: string;
    steps: { id: string; title: string; done: boolean }[];
  };
  corr?: { sender: string; receiver: string; corrKind: "incoming"; needsReply: boolean };
  circular?: {
    description: string;
    publishDateKey: string;
    source: string;
    needsAction: boolean;
    recipients: { personId: string; ackStatus: "not_acknowledged" }[];
  };
  verbal?: {
    issuerLabel: string;
    issuerPersonId?: string;
    receiverLabel: string;
    receiverPersonId?: string;
    issueDateKey: string;
    issueTime: number;
  };
  followUpDate: string;
  followUpLabel: string;
}

export interface RowBuildResult {
  ok: boolean;
  errors: string[];
  payload?: ImportPayload;
}

/**
 * یک ردیف قالب → payload تکلیف (هر ۴ نوع سند) | خطاهای فارسی ردیف.
 * مقصد خطا: نمایش در پیش‌نمایش (کلاینت) و اعتبارسنجی نهایی (سرور) — منطق یکسان.
 */
export function buildRowPayload(row: ImportRow, users: ServerUserLike[]): RowBuildResult {
  const errors: string[] = [];
  const val = (k: ImportRowKey) => normalizeFa(row[k] ?? "");

  // نوع سند — خالی یعنی مصوبه (سازگاری با قالب قدیمی «ورود مصوبات»)
  const docTypeRaw = mapDocType(val("type"));
  if (docTypeRaw === null) {
    errors.push("نوع تکلیف نامعتبر است (مکاتبات، مصوبه، ابلاغیه، دستور شفاهی)");
    return { ok: false, errors };
  }
  const docType: ImportDocType = docTypeRaw === "empty" ? "council" : docTypeRaw;

  // شرح اقدام، تاریخ سند و مهلت در همهٔ انواع مشترک‌اند
  const expectedAction = val("action");
  if (expectedAction.length < 2) errors.push("شرح اقدام مورد انتظار وارد نشده است");

  const regKey = parseJalaliDate(val("regDate"));
  if (regKey === "empty") errors.push("تاریخ سند وارد نشده است");
  else if (regKey === null) errors.push("قالب تاریخ سند نامعتبر است (نمونهٔ درست: ۱۴۰۵/۰۸/۲۴)");

  const deadline = parseDeadline(val("deadlineDate"), regKey && regKey !== "empty" ? regKey : "1405-01-01");
  if (deadline === "empty") errors.push("مهلت اقدام وارد نشده است");
  else if (deadline === null) errors.push("مهلت نامعتبر است (تاریخ شمسی مثل ۱۴۰۵/۰۹/۰۱ یا نسبی مثل «۳ روز»)");

  // ساعت مهلت و اهمیت «پیش‌فرض» دارند — خالی بودن خطا نیست (هم‌سو با فرم ثبت دستی)
  const deadlineMinRaw = parseClock(val("deadlineTime"));
  const deadlineMin = deadlineMinRaw === "empty" ? DEFAULT_DEADLINE_MIN : deadlineMinRaw;
  if (deadlineMinRaw === null) errors.push("ساعت مهلت نامعتبر است (نمونهٔ درست: ۱۲:۰۰)");

  const importanceRaw = mapImportance(val("importance"));
  const importance = importanceRaw === "empty" ? "normal" : importanceRaw;
  if (importanceRaw === null) errors.push("اهمیت نامعتبر است (عادی، فوری، آنی و حائز اهمیت)");

  const execNames = splitNames(val("executors"));
  if (execNames.length === 0) errors.push("حداقل یک مجری وارد کنید");
  const execRes = resolveNames(execNames, users);
  if (execNames.length > 0 && execRes.missing.length > 0) {
    errors.push(`این مجری‌ها در فهرست مدیران کل/دفتر یافت نشدند: ${execRes.missing.join("، ")}`);
  }

  const ccNames = splitNames(val("cc"));
  const ccRes = resolveNames(ccNames, users);
  if (ccNames.length > 0 && ccRes.missing.length > 0) {
    errors.push(`این رونوشت‌ها یافت نشدند: ${ccRes.missing.join("، ")}`);
  }

  if (regKey === null || regKey === "empty" || deadline === null || deadline === "empty" || deadlineMin === null || importance === null) {
    return { ok: false, errors };
  }

  // عنوان و مشخصات نوع‌محور
  const subjectVal = val("subject");
  const sessionVal = val("session");
  let title = "";
  let docContext: string | undefined;
  let payload: ImportPayload;

  if (docType === "council") {
    if (subjectVal.length < 2 && sessionVal.length < 2) errors.push("موضوع یا عنوان جلسه وارد نشده است");
    const councilText = val("text");
    if (councilText.length > 4000) errors.push("متن مصوبه حداکثر ۴۰۰۰ نویسه است");
    const steps = splitSteps(val("steps"));
    if (steps.length > 50) errors.push("حداکثر ۵۰ مرحلهٔ اجرا مجاز است");
    title = subjectVal || sessionVal;
    docContext = sessionVal || subjectVal;
    if (errors.length > 0) return { ok: false, errors };
    payload = {
      docType,
      letterNo: val("letterNo") || "—",
      regDate: regKey,
      title,
      mainDgIds: execRes.ids,
      importance,
      deadlineDate: deadline,
      deadlineMin,
      expectedAction,
      cc: ccRes.ids,
      ...(docContext ? { docContext } : {}),
      council: {
        ...(subjectVal ? { subject: subjectVal } : {}),
        text: councilText,
        adoptedDateKey: regKey,
        authority: sessionVal || subjectVal,
        steps: steps.map((t, i) => ({ id: `s${i + 1}`, title: t, done: false })),
      },
      followUpDate: deadline,
      followUpLabel: `پاسخ تا ${fmtJDate(deadline)}`,
    };
  } else if (docType === "note") {
    if (subjectVal.length < 2) errors.push("موضوع تکلیف وارد نشده است");
    const sender = val("sender");
    if (errors.length > 0) return { ok: false, errors };
    title = subjectVal;
    docContext = sender || undefined;
    payload = {
      docType,
      letterNo: val("letterNo") || "—",
      regDate: regKey,
      title,
      mainDgIds: execRes.ids,
      importance,
      deadlineDate: deadline,
      deadlineMin,
      expectedAction,
      cc: ccRes.ids,
      ...(docContext ? { docContext } : {}),
      corr: { sender, receiver: "", corrKind: "incoming", needsReply: false },
      followUpDate: deadline,
      followUpLabel: `پاسخ تا ${fmtJDate(deadline)}`,
    };
  } else if (docType === "memo") {
    if (subjectVal.length < 2) errors.push("موضوع تکلیف وارد نشده است");
    const issuer = val("issuer");
    if (errors.length > 0) return { ok: false, errors };
    title = subjectVal;
    docContext = issuer || undefined;
    payload = {
      docType,
      letterNo: val("letterNo") || "—",
      regDate: regKey,
      title,
      mainDgIds: execRes.ids,
      importance,
      deadlineDate: deadline,
      deadlineMin,
      expectedAction,
      cc: ccRes.ids,
      ...(docContext ? { docContext } : {}),
      circular: {
        description: subjectVal,
        publishDateKey: regKey,
        source: issuer || "دبیرخانه معاونت",
        needsAction: true,
        recipients: ccRes.ids.map((personId) => ({ personId, ackStatus: "not_acknowledged" as const })),
      },
      followUpDate: deadline,
      followUpLabel: `پاسخ تا ${fmtJDate(deadline)}`,
    };
  } else {
    // verbal — دستور شفاهی
    if (subjectVal.length < 2) errors.push("موضوع تکلیف وارد نشده است");
    const orderMinRaw = parseClock(val("orderTime"));
    if (orderMinRaw === null) errors.push("ساعت دستور نامعتبر است (نمونهٔ درست: ۱۰:۰۰)");
    const place = val("place");
    if (errors.length > 0 || orderMinRaw === null) return { ok: false, errors };
    const orderMin = orderMinRaw === "empty" ? DEFAULT_ORDER_MIN : orderMinRaw;
    title = subjectVal;
    docContext = place || undefined;
    const boss = users.find((u) => u.userRole === "boss" && !u.deleted);
    const labelOf = (id: string) => {
      const u = users.find((x) => x.id === id);
      if (!u) return "—";
      return u.userRole === "secretary" ? "دفتر" : u.roleTitle || u.name;
    };
    payload = {
      docType,
      letterNo: "—",
      regDate: regKey,
      title,
      mainDgIds: execRes.ids,
      importance,
      deadlineDate: deadline,
      deadlineMin,
      expectedAction,
      cc: ccRes.ids,
      ...(docContext ? { docContext } : {}),
      orderMin,
      verbal: {
        issuerLabel: boss?.roleTitle ?? "رئیس سازمان",
        ...(boss ? { issuerPersonId: boss.id } : {}),
        receiverLabel: execRes.ids.map(labelOf).join("، ") || "—",
        receiverPersonId: execRes.ids[0],
        issueDateKey: regKey,
        issueTime: orderMin,
      },
      followUpDate: deadline,
      followUpLabel: `پاسخ تا ${fmtJDate(deadline)}`,
    };
  }

  return { ok: true, errors: [], payload };
}

// ورود انبوه تکالیف از اکسل — بخش ساخت: تبدیل ردیف نرمال‌شده به payload تکلیف
// برای هر ۴ نوع سند (مصوبه، مکاتبه، ابلاغیه، دستور شفاهی) با خطاهای فارسی.
// (بخشی از assignment-import — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)
// تجزیهٔ متن/هدر در parse.ts و ترکیب در index.ts است.

import { fmtJDate } from "@/lib/jalali";
import type { Importance } from "@/lib/types";
import {
  type ImportDocType,
  type ImportRow,
  type ImportRowKey,
  type ServerUserLike,
  mapDocType,
  mapImportance,
  normalizeFa,
  parseClock,
  parseDeadline,
  parseJalaliDate,
  resolveNames,
  splitNames,
  splitSteps,
} from "./parse";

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

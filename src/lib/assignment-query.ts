"use client";

// زیرساخت مشترک پرس‌وجوی تکالیف (مرحله ۴)
// توابع خالص و بدون وابستگی به رابط — در نمای «فعال» و «آرشیو» استفاده می‌شود و
// در صورت اتصال آینده به سرور (اعمال واقعی مجوزها) قابل استفاده در سمت سرور است.

import { CORR_REPLY_LABEL, type Assignment, type AssignmentStatus, type CorrReplyState, type CouncilInfo, type DocType, type Importance, type CircularInfo, type CircularStatus, type CircularAckStatus, type CircularRecipient, type VerbalInfo } from "./types";
import { personById } from "./data";
import { diffDaysKeys, dateToKey } from "./jalali";
import { toEnDigits } from "./format";

/** نرمال‌سازی جستجو: ارقام فارسی/عربی → انگلیسی، ي/ك فارسی، حذف نیم‌فاصله، حروف کوچک */
export function norm(s: string): string {
  return toEnDigits(s)
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, " ")
    .toLowerCase()
    .trim();
}

export type DeadlineState = "late" | "soon" | "ok";

/** وضعیت موعد از موعد و «اکنون» محاسبه می‌شود (بدون ورود دستی) */
export function deadlineStateOf(a: Assignment, now: Date, soonWithinMin = 72 * 60): DeadlineState {
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
    (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  if (diffMin < 0) return "late";
  if (diffMin <= soonWithinMin) return "soon";
  return "ok";
}

export interface AssignmentQuery {
  /** متن آزاد: عنوان، شماره، شرح، مجری */
  q?: string;
  /** نوع پرونده */
  docType?: DocType | null;
  /** مدیرکل مجری اصلی */
  mainDgId?: string | null;
  /** وضعیت چرخه (آرایه‌ای: هرکدام کافی است) */
  status?: AssignmentStatus[] | null;
  /** اولویت درجه اهمیت (آرایه‌ای: هرکدام کافی است) */
  importance?: Importance[] | null;
  /** بازه زمانی موعد (شامل از/تا) */
  deadlineFrom?: string | null;
  deadlineTo?: string | null;
  /** شامل بایگانی‌شده‌ها؟ (پیش‌فرض: فقط مختومه‌نشده) */
  includeArchived?: boolean;
  /** فقط دارای تاخیر (محاسبه‌ای از موعد، بدون ورود دستی) */
  late?: boolean;
  /** فقط نزدیک به موعد */
  soonWithinMin?: number | null;
}

/**
 * وضعیت پاسخ‌گویی مکاتبه — کاملاً محاسبه‌ای از خود داده:
 * «دارای تاخیر» فقط برای مکاتبات نیازمند پاسخ با موعد پاسخ‌گذشته و بدون پاسخ ثبت‌شده.
 * مکاتبات بی‌نیاز از پاسخ هرگز تاخیردار محسوب نمی‌شوند.
 */
export function corrReplyStateOf(a: Assignment, now: Date): CorrReplyState {
  const c = a.corr;
  if (!c || a.docType !== "note") return "none";
  if (!c.needsReply) return "none";
  if (c.replyDateKey || (c.replyNote && c.replyNote.trim() !== "")) return "answered";
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
    (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  return diffMin < 0 ? "late" : "awaiting";
}

/**
 * درصد پیشرفت مصوبه از مراحل اجرا — منبع واحد نمایش همان a.progress است تا در صفحات مختلف درصد متناقض دیده نشود.
 * null یعنی مرحلی تعریف نشده و پیشرفت به روش عادی (کنترل دستی مجری) باقی می‌ماند.
 */
export function councilProgressFromSteps(council: CouncilInfo | undefined): number | null {
  const steps = council?.steps ?? [];
  if (steps.length === 0) return null;
  const done = steps.filter((s) => s.done).length;
  return Math.round((done / steps.length) * 100);
}

/** برچسب فارسی وضعیت پاسخ‌گویی یک تکلیفِ مکاتبه */
export function corrReplyLabel(a: Assignment, now: Date): string {
  return CORR_REPLY_LABEL[corrReplyStateOf(a, now)];
}

/** اعمال همهٔ فیلترها و جستجو روی فهرست تکالیف */
export function queryAssignments(list: Assignment[], q0: AssignmentQuery, now: Date): Assignment[] {
  const nq = norm(q0.q ?? "");
  return list.filter((a) => {
    if (!q0.includeArchived && a.status === "archived") return false;
    if (q0.docType && a.docType !== q0.docType) return false;
    if (q0.mainDgId && !(a.mainDgIds ?? [a.mainDgId]).includes(q0.mainDgId)) return false;
    if (q0.status && !q0.status.includes(a.status)) return false;
    if (q0.importance && !q0.importance.includes(a.importance)) return false;
    if (q0.deadlineFrom && diffDaysKeys(a.deadlineDateKey, q0.deadlineFrom) < 0) return false;
    if (q0.deadlineTo && diffDaysKeys(a.deadlineDateKey, q0.deadlineTo) > 0) return false;
    const st = deadlineStateOf(a, now, q0.soonWithinMin ?? 72 * 60);
    if (q0.late && st !== "late") return false;
    if (q0.soonWithinMin != null && st !== "soon") return false;
    if (nq) {
      // جست‌وجو در نام همهٔ مجریان — نام زمان ثبت برای مجری حذف‌شده هم پوشش داده می‌شود
      const dgSearch =
        (a.mainDgNames ?? []).filter(Boolean).join(" ") || personById(a.mainDgId).name;
      const hay = norm(
        `${a.title} ${a.letterNo} ${a.expectedAction} ${dgSearch} ${
          a.corr ? `${a.corr.sender} ${a.corr.receiver}` : ""
        } ${a.council?.text ?? ""} ${a.council?.authority ?? ""} ${a.council?.obstacles ?? ""} ${
          a.circular ? `${a.circular.description} ${a.circular.source}` : ""
        } ${verbalSearchText(a)}`,
      );
      if (!hay.includes(nq)) return false;
    }
    return true;
  });
}

export type AssignmentSort = "deadline" | "importance" | "newest" | "progress";

/** مرتب‌سازی: نزدیک‌ترین مهلت، بالاترین اهمیت، جدیدترین ثبت، بیشترین پیشرفت */
export function sortAssignments(list: Assignment[], by: AssignmentSort, now: Date): Assignment[] {
  const arr = [...list];
  const overdueMin = (a: Assignment) =>
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
    (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  const impRank: Record<Importance, number> = { critical: 2, urgent: 1, normal: 0 };
  switch (by) {
    case "deadline":
      return arr.sort((a, b) => overdueMin(a) - overdueMin(b));
    case "importance":
      return arr.sort(
        (a, b) => impRank[b.importance] - impRank[a.importance] || overdueMin(a) - overdueMin(b),
      );
    case "newest":
      return arr.sort((a, b) => b.createdAt - a.createdAt);
    case "progress":
      return arr.sort((a, b) => b.progress - a.progress);
  }
}

/** فهرست نتیجهٔ پرس‌وجوی کامل (فیلتر + جستجو + مرتب‌سازی) — الگوی واحد برای هر دو نما */
export function runAssignmentQuery(
  list: Assignment[],
  q: AssignmentQuery,
  sort: AssignmentSort,
  now: Date,
): Assignment[] {
  return sortAssignments(queryAssignments(list, q, now), sort, now);
}

// ==================== ابلاغیه‌ها ====================

/**
 * وضعیت کلی ابلاغیه — منبع واحد برای فهرست، شاخص‌ها و گزارش‌ها تا در همهٔ صفحات
 * یکسان دیده شود:
 *  - completed: تکلیف خاتمه‌یافته یا تکمهٔ تکمیل ثبت شده یا همهٔ مخاطبان رؤیت/رد کرده‌اند
 *  - in_progress: دست‌کم یک مخاطب رؤیت کرده اما همه رؤیت/رد نشده‌اند
 *  - pending: هیچ رؤیتی ثبت نشده
 */
export function circularStatusOf(a: Assignment, now?: Date): CircularStatus {
  const c = a.circular;
  if (!c) return "pending";
  if (a.status === "archived") return "completed";
  if (c.completionDateKey) return "completed";
  const recs = c.recipients ?? [];
  if (recs.length > 0 && recs.every((r) => r.ackStatus === "acknowledged" || r.ackStatus === "declined")) {
    return "completed";
  }
  const anyAck = recs.some((r) => r.ackStatus === "acknowledged" || r.ackStatus === "declined");
  // مهلت‌گذشته و آمار صفر رؤیت = همچنان در انتظار (نه late؛ late در ایستگاه موعد تکلیف دیده می‌شود)
  return anyAck ? "in_progress" : "pending";
}

/** شمارش رؤیت‌های یک ابلاغیه — منبع واحد نمایش در کارت‌ها و جدول */
export function circularAckCounts(a: Assignment): { total: number; acknowledged: number; declined: number } {
  const recs = a.circular?.recipients ?? [];
  let acknowledged = 0;
  let declined = 0;
  for (const r of recs) {
    if (r.ackStatus === "acknowledged") acknowledged += 1;
    else if (r.ackStatus === "declined") declined += 1;
  }
  return { total: recs.length, acknowledged, declined };
}

/** درصد پیشرفت ابلاغیه از نسبت رؤیت‌ها — null یعنی مخاطبی ثبت نشده */
export function circularProgressFromRecipients(recs: CircularRecipient[] | undefined): number | null {
  if (!recs || recs.length === 0) return null;
  const done = recs.filter((r) => r.ackStatus === "acknowledged" || r.ackStatus === "declined").length;
  return Math.round((done / recs.length) * 100);
}

/** برچسب وضعیت رؤیت یک مخاطب برای نمایش در چیپ‌ها */
export function circularAckLabelOf(r: CircularRecipient): string {
  return r.ackStatus === "acknowledged" ? "رؤیت‌شده" : r.ackStatus === "declined" ? "رد‌شده" : "در انتظار";
}

// ==================== دستور شفاهی ====================

export type VerbalState = "open" | "in_progress" | "completed" | "late";

/** وضعیت دستور شفاهی — مشتق از ثبت‌شدن نتیجه/خاتمه و موعد تکلیف */
export function verbalStateOf(a: Assignment, now?: Date): VerbalState {
  const v = a.verbal;
  if (a.status === "archived") return "completed";
  if (v?.completionDateKey && v.executionResult) return "completed";
  if (v?.executionResult && v.executionResult.trim() !== "") return "in_progress";
  const t = now ?? new Date();
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(t)) * 1440 +
    (a.deadlineMin - (t.getHours() * 60 + t.getMinutes()));
  return diffMin < 0 ? "late" : "open";
}

/** میانگین زمان حل دستورات شفاهی کامل‌شده (روز) — از اختتام تا ثبت */
export function averageHandlingDaysForVerbal(list: Assignment[]): number | null {
  const closed = list.filter(
    (a) => a.docType === "verbal" && a.status === "archived" && a.closedDateKey,
  );
  if (closed.length === 0) return null;
  // مبنای محاسبه: تاریخ صدور دستور (و اگر نبود، تاریخ ثبت) تا تاریخ خاتمه؛
  // فقط رکوردهایی که هر دو تاریخ را دارند وارد محاسبه می‌شوند.
  const totalDays = closed.reduce((sum, a) => {
    const startKey = a.verbal?.issueDateKey ?? a.regDateKey;
    return sum + Math.max(diffDaysKeys(a.closedDateKey!, startKey), 0);
  }, 0);
  return Math.round((totalDays / closed.length) * 10) / 10;
}

/** فیلد جستجوی متن دستور شفاهی برای هم‌راستایی جستجوی عمومی */
export function verbalSearchText(a: Assignment): string {
  const v = a.verbal;
  if (!v) return "";
  return `${v.issuerLabel} ${v.receiverLabel}`;
}

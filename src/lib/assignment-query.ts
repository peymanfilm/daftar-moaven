"use client";

// زیرساخت مشترک پرس‌وجوی تکالیف (مرحله ۴)
// توابع خالص و بدون وابستگی به رابط — در نمای «فعال» و «آرشیو» استفاده می‌شود و
// در صورت اتصال آینده به سرور (اعمال واقعی مجوزها) قابل استفاده در سمت سرور است.

import { CORR_REPLY_LABEL, type Assignment, type AssignmentStatus, type CorrReplyState, type CouncilInfo, type CircularInfo, type CircularStatus, type DocType, type Importance } from "./types";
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

/**
 * وضعیت کلی ابلاغیه: pending=در انتظار رؤیت، in_progress=تکیه‌فからないけど行われている，completed=تکمیل‌شده
 * محاسبه می‌شود: اگر همه‌ی مخاطبان رؤیت کرده‌اند و نتیجه ثبت شده، completed است.
 * اگر حداقل یک مخاطب رؤیت کرده، in_progress؛ در غیر این صورت pending.
 * ابلاغیه‌های بدون مخاطب مشخص، وضعیت رؤیت ندارند.
 */
export function circularStatusOf(a: Assignment, now: Date): CircularStatus {
  const c = a.circular;
  if (!c || !c.recipients || c.recipients.length === 0) {
    // اگر مخاطبی مشخص نشده، وضعیت رؤیت Rosen
    return "pending";
  }
  const anyAckStatus = c.recipients.map((r) => r.ackStatus);
  // اگر همه مخاطبان رؤیت یا رد کرده‌اند و نتیجه ثبت شده
  const allDone = anyAckStatus.every((s) => s === "acknowledged" || s === "declined");
  if (allDone && c.completionDateKey) {
    return "completed";
  }
  // اگر حداقل یک مخاطب رؤیت کرده
  if (anyAckStatus.some((s) => s === "acknowledged" || s === "declined")) {
    return "in_progress";
  }
  return "pending";
}

/**
 * درصد پیشرفت ابلاغیه بر اساس رؤیت مخاطبان
 * محاسبه می‌شود: درصد مخاطبان که رؤیت یا رد کرده‌اند.
 * اگر مخاطبی مشخص نشده باشد، پیشرفت ۰ است.
 */
export function circularProgressFromRecipients(circular: CircularInfo | undefined): number {
  if (!circular || !circular.recipients || circular.recipients.length === 0) return 0;
  const acknowledged = circular.recipients.filter(
    (r) => r.ackStatus === "acknowledged" || r.ackStatus === "declined",
  ).length;
  return Math.round((acknowledged / circular.recipients.length) * 100);
}

/** ویزیت بازگشایی */
export function isCircularAcknowledged(a: Assignment): boolean {
  if (!a.circular || !a.circular.recipients) return false;
  return a.circular.recipients.some((r) => r.ackStatus === "acknowledged");
}

/** شمارنده رؤیت‌شده/رد‌شده */
export function circularAckCounts(a: Assignment): { acknowledged: number; declined: number; total: number } {
  if (!a.circular || !a.circular.recipients) return { acknowledged: 0, declined: 0, total: 0 };
  const acknowledged = a.circular.recipients.filter((r) => r.ackStatus === "acknowledged").length;
  const declined = a.circular.recipients.filter((r) => r.ackStatus === "declined").length;
  return { acknowledged, declined, total: a.circular.recipients.length };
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
    if (q0.mainDgId && a.mainDgId !== q0.mainDgId) return false;
    if (q0.status && !q0.status.includes(a.status)) return false;
    if (q0.importance && !q0.importance.includes(a.importance)) return false;
    if (q0.deadlineFrom && diffDaysKeys(a.deadlineDateKey, q0.deadlineFrom) < 0) return false;
    if (q0.deadlineTo && diffDaysKeys(a.deadlineDateKey, q0.deadlineTo) > 0) return false;
    const st = deadlineStateOf(a, now, q0.soonWithinMin ?? 72 * 60);
    if (q0.late && st !== "late") return false;
    if (q0.soonWithinMin != null && st !== "soon") return false;
    if (nq) {
      const hay = norm(
        `${a.title} ${a.letterNo} ${a.expectedAction} ${personById(a.mainDgId).name} ${
          a.corr ? `${a.corr.sender} ${a.corr.receiver}` : ""
        } ${a.council?.text ?? ""} ${a.council?.authority ?? ""} ${a.council?.obstacles ?? ""}`,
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

/** وضعیت کلی دستور شفاهی: باز، در حال انجام، انجام‌شده، دارای تأخیر
 * محاسبه می‌شود: اگر موعد گذشته باشد و وضعیت不再是 archived باشد hasLate=true.
 * archived => completed (حتی اگر مهلت گذشته باشد، دستور انجام‌شده است).
 * در غیر این صورت: diffMin<0 => late، progress>0 => in_progress، else open. */
export function verbalStateOf(a: Assignment, now: Date): "open" | "in_progress" | "completed" | "late" {
  if (a.status === "archived") return "completed";
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
    (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  if (diffMin < 0) return "late";
  if (a.progress > 0) return "in_progress";
  return "open";
}

/** میانگین زمان رسیدگی به دستورات شفاهی تکمل‌شده (از تاریخ صدور تا تاریخ closures).
 * فقط رکوردهایی که دارای issueDateKey و closedDateKey معتبر باشند وارد محاسبه می‌شوند.
 * 결과입니다 null اگر هیچ‌کدام 유효하지 نباشند. */
export function averageHandlingDaysForVerbal(list: Assignment[], now: Date): number | null {
  const days = list
    .filter((a) => a.docType === "verbal" && a.status === "archived" && a.verbal?.issueDateKey && a.closedDateKey)
    .map((a) => diffDaysKeys(a.closedDateKey!, a.verbal!.issueDateKey!));
  if (days.length === 0) return null;
  return Math.round((days.reduce((s, v) => s + v, 0) / days.length) * 10) / 10;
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

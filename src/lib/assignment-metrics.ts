"use client";

// شاخص‌های مدیریتی تکالیف — منبع واحد حقیقت برای هاب، کاشی‌ها، خلاصهٔ مدیریتی و گزارش
//
// قواعد دقت (مطابق مدل واقعی داده):
//  • «تأخیر» فقط وقتی معنا دارد که تکلیف باز باشد و مهلت گذشته باشد؛ هر نوع سند
//    قاعدهٔ خودش را دارد (مکاتبهٔ بی‌نیاز از پاسخ هرگز تأخیردار نیست، ابلاغیهٔ
//    اطلاع‌رسانی هرگز تأخیردار نیست، مصوبه/دستور شفاهی با گذشتن مهلت تأخیردارند).
//  • «باز» یعنی خاتمه‌نیافته (status !== archived و در ابلاغیه/دستور شفاهی معادل
//    وضعیت مشتق‌شدهٔ «تکمیل‌شده» هم نیست).
//  • «در انتظار تصمیم» یعنی awaiting_ext یا awaiting_closure (نیازمند تصمیم دفتر/معاون).
//  • هیچ عددی از دادهٔ غایب ساخته نمی‌شود؛ نبودِ داده یعنی نبودِ شاخص.

import type { Assignment, DocType } from "./types";
import { corrReplyStateOf, circularStatusOf, verbalStateOf } from "./assignment-query";
import { minutesToDeadline } from "./deadlines";
import { dateToKey, diffDaysKeys } from "./jalali";

/** وضعیت «تأخیر» هر نوع سند — دقیقاً همان قواعد پن‌های اختصاصی، فقط یک‌جا جمع شده */
export function isLate(a: Assignment, now: Date): boolean {
  if (a.status === "archived") return false;
  switch (a.docType) {
    case "note":
      // فقط مکاتبهٔ نیازمند پاسخِ بی‌پاسخِ مهلت‌گذشته
      return corrReplyStateOf(a, now) === "late";
    case "memo":
      // فقط ابلاغیهٔ اقدام‌دارِ خاتمه‌نیافتهٔ مهلت‌گذشته
      return (
        a.circular?.needsAction !== false &&
        !a.circular?.completionDateKey &&
        minutesToDeadline(a, now) < 0
      );
    case "council":
    case "verbal": {
      // مصوبه: باز و مهلت‌گذشته — دستور شفاهی: بدون نتیجهٔ ثبت‌شده و مهلت‌گذشته
      const v = verbalStateOf(a, now);
      return a.docType === "council" ? minutesToDeadline(a, now) < 0 : v === "late";
    }
    default:
      return minutesToDeadline(a, now) < 0;
  }
}

/** آیا تکلیف «باز» است؟ (خاتمه‌نشده به معنای واقعی هر نوع سند) */
export function isOpen(a: Assignment, now: Date): boolean {
  if (a.status !== "archived") {
    if (a.docType === "memo") return circularStatusOf(a, now) !== "completed";
    if (a.docType === "verbal") return verbalStateOf(a, now) !== "completed";
    return true;
  }
  return false;
}

export interface DocTypeMetrics {
  /** کل رکوردهای این نوع (شامل بایگانی) */
  total: number;
  /** باز (خاتمه‌نیافته) */
  open: number;
  /** دارای تأخیر واقعی طبق قاعدهٔ همان نوع */
  late: number;
  /** خاتمه‌یافته/بایگانی‌شده */
  completed: number;
}

/** شاخص‌های یک نوع سند — پایهٔ کاشی‌های هاب */
export function docTypeMetrics(list: Assignment[], now: Date, docType: DocType): DocTypeMetrics {
  let open = 0;
  let late = 0;
  let completed = 0;
  for (const a of list) {
    if (a.docType !== docType) continue;
    if (a.status === "archived") completed += 1;
    else if (isOpen(a, now)) open += 1;
    if (isLate(a, now)) late += 1;
  }
  return { total: open + completed, open, late, completed };
}

/** نزدیک به مهلت: باز، بدون تأخیر و کمتر از ۷۲ ساعت تا موعد */
export function isDueSoon(a: Assignment, now: Date, withinMin = 72 * 60): boolean {
  if (a.status === "archived") return false;
  const m = minutesToDeadline(a, now);
  return m >= 0 && m <= withinMin;
}

export interface HubSummary {
  /** نیازمند تصمیم دفتر/معاون (تمدید یا اختتام) */
  needsDecision: number;
  /** مجموع تأخیرهای واقعی هر چهار نوع */
  lateTotal: number;
  /** باز و نزدیک به مهلت (۷۲ ساعت) — بدون تأخیر */
  dueSoon: number;
  /** مکاتبات در انتظار پاسخ (نیازمند پاسخ، بدون پاسخ، مهلت نگذشته) */
  corrAwaiting: number;
  /** ابلاغیه‌هایی که کاربر جاری باید رؤیت کند */
  memoNeedsMyAck: number;
}

export function hubSummary(
  list: Assignment[],
  now: Date,
  meId: string | null,
): HubSummary {
  let needsDecision = 0;
  let lateTotal = 0;
  let dueSoon = 0;
  let corrAwaiting = 0;
  let memoNeedsMyAck = 0;
  for (const a of list) {
    if (a.status === "awaiting_ext" || a.status === "awaiting_closure") needsDecision += 1;
    if (isLate(a, now)) lateTotal += 1;
    else if (isDueSoon(a, now)) dueSoon += 1;
    if (a.docType === "note" && corrReplyStateOf(a, now) === "awaiting") corrAwaiting += 1;
    if (a.docType === "memo" && meId && a.status !== "archived") {
      const mine = a.circular?.recipients.find((r) => r.personId === meId);
      if (mine && mine.ackStatus === "not_acknowledged") memoNeedsMyAck += 1;
    }
  }
  return { needsDecision, lateTotal, dueSoon, corrAwaiting, memoNeedsMyAck };
}

export interface DgResponsiveness {
  id: string;
  /** کل تکالیف ارجاع‌شده به این مدیرکل (همهٔ وضعیت‌ها، شامل بایگانی) */
  total: number;
  open: number;
  late: number;
  /** درصد تأخیر — همیشه همراه total/open نمایش داده شود (پایه) */
  latePct: number | null;
}

/** وضعیت پاسخ‌گویی به تفکیک مجری — بر اساس تکالیفِ ارجاع‌شدهٔ واقعی؛ تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود */
export function dgResponsiveness(list: Assignment[], now: Date): DgResponsiveness[] {
  const map = new Map<string, { total: number; open: number; late: number }>();
  for (const a of list) {
    const ids = a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId];
    for (const id of new Set(ids)) {
      const cur = map.get(id) ?? { total: 0, open: 0, late: 0 };
      cur.total += 1;
      if (isOpen(a, now)) cur.open += 1;
      if (isLate(a, now)) cur.late += 1;
      map.set(id, cur);
    }
  }
  return [...map.entries()]
    .map(([id, v]) => ({
      id,
      total: v.total,
      open: v.open,
      late: v.late,
      // درصد فقط با پایهٔ معنادار؛ تکلیفِ باز مبنای درصٔ تأخیر است نه کل
      latePct: v.open > 0 ? Math.round((v.late / v.open) * 100) : null,
    }))
    .sort((x, y) => y.late - x.late || y.open - x.open);
}

// ---------------- شاخص‌های گزارش مدیریتی (با تعریف صریح) ----------------

export interface ReportMetrics {
  /** کل رکوردها (شامل بایگانی) */
  total: number;
  open: number;
  late: number;
  /** بازِ بدون تأخیر و نزدیک به مهلت (۷۲ ساعت) */
  dueSoon: number;
  completed: number;
  /** در انتظار تصمیم (تمدید/اختتام) */
  awaitingDecision: number;
  /**
   * نرخ تکمیل در موعد — مبنای محاسبه: فقط خاتمه‌یافته‌هایی که closedDateKey دارند.
   * «در موعد» یعنی تاریخ خاتمه ≤ مهلت. رکوردهای بدون تاریخ خاتمه وارد محاسبه نمی‌شوند.
   * محدودیت صادقانه: اگر مهلت پس از تمدید تغییر کرده باشد، مقایسه با مهلتِ نهایی انجام می‌شود
   * (تاریخچهٔ مهلت نگهداری نمی‌شود) — این محدودیت در رابط کاربری ذکر می‌شود.
   */
  onTimeCompleted: number | null;
  onTimeBase: number;
  /**
   * میانگین روز تا اولین پاسخ مکاتبات — مبنای محاسبه: فقط مکاتبات نیازمند پاسخ که
   * replyDateKey دارند (پاسخ − تاریخ ثبت). رکورد بدون پاسخ وارد میانگین نمی‌شود.
   */
  avgDaysToFirstReply: number | null;
  replyBase: number;
  /** مکاتبات نیازمند پاسخِ بی‌پاسخ (هر وضعیتی — تأخیردار یا نه) */
  corrNoReply: number;
}

export function reportMetrics(list: Assignment[], now: Date): ReportMetrics {
  const todayKey = dateToKey(now);
  let total = 0;
  let open = 0;
  let late = 0;
  let dueSoon = 0;
  let completed = 0;
  let awaitingDecision = 0;
  let onTimeCompleted = 0;
  let onTimeBase = 0;
  let replySumDays = 0;
  let replyBase = 0;
  let corrNoReply = 0;

  for (const a of list) {
    total += 1;
    if (a.status === "awaiting_ext" || a.status === "awaiting_closure") awaitingDecision += 1;
    if (a.status === "archived") completed += 1;
    else if (isOpen(a, now)) {
      open += 1;
      if (isDueSoon(a, now)) dueSoon += 1;
    }
    if (isLate(a, now)) late += 1;

    // نرخ تکمیل در موعد — فقط خاتمه‌یافته با تاریخ خاتمهٔ مشخص
    if (a.status === "archived" && a.closedDateKey) {
      onTimeBase += 1;
      if (diffDaysKeys(a.closedDateKey, a.deadlineDateKey) <= 0) onTimeCompleted += 1;
    }

    // پاسخ مکاتبات
    if (a.docType === "note" && a.corr?.needsReply) {
      if (a.corr.replyDateKey) {
        replyBase += 1;
        const d = diffDaysKeys(a.corr.replyDateKey, a.regDateKey);
        if (d >= 0) replySumDays += d;
      } else {
        corrNoReply += 1;
      }
    }
  }
  void todayKey;

  return {
    total,
    open,
    late,
    dueSoon,
    completed,
    awaitingDecision,
    onTimeCompleted: onTimeBase > 0 ? onTimeCompleted : null,
    onTimeBase,
    avgDaysToFirstReply: replyBase > 0 ? Math.round((replySumDays / replyBase) * 10) / 10 : null,
    replyBase,
    corrNoReply,
  };
}

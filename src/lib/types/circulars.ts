// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// ابلاغیه: مخاطب‌ها، وضعیت رؤیت/اقدام و برچسب‌ها

import type { CouncilStep } from "./assignment";

// ==================== ابلاغیه (با مخاطب‌ها و وضعیت رؤیت) ====================

/** وضعیت یک مخاطب ابلاغیه — از ابتدای ثبت تا رؤیت/رد */
export type CircularAckStatus = "not_acknowledged" | "acknowledged" | "declined";

/** وضعیت کلی ابلاغیه — از نسبت رؤیت‌ها و تغییرات تکلیف محاسبه می‌شود */
export type CircularStatus = "pending" | "in_progress" | "completed";

/** یک مخاطب ابلاغیه — برای مخاطب خارجی، personId خالی و نام مستقل می‌آید */
export interface CircularRecipient {
  personId: string;
  name?: string; // فقط برای مخاطب خارجی که در سامانه نیست
  role?: string;
  ackStatus: CircularAckStatus;
  acknowledgedAt?: number; // لحظهٔ رؤیت (ms)
  ackNote?: string;
  /** «رؤیت» با «اقدام» جداست — هر مخاطب وضعیت اقدام مستقل دارد */
  actionStatus?: "pending" | "done";
  actedAt?: number;
  actionNote?: string;
  /** آیا هویت مخاطب در سامانه معلوم است؟ برای مخاطب خارجی false */
  isInternal?: boolean;
}

/** یک بند ابلاغیه — بندهای مجزای یک ابلاغیه که به‌صورت پویا ثبت می‌شوند */
export interface DirectiveClause {
  id: string;
  text: string;
}

/** اطلاعات اختصاصی ابلاغیه (فقط docType=memo) */
export interface CircularInfo {
  /** شرح ابلاغیه — فقط در پاسخ جزئیات؛ فهرست آن را نمی‌فرستد */
  description?: string;
  publishDateKey: string;
  source: string;
  recipients: CircularRecipient[];
  result?: string; // نتیجه و مستندات اجرا
  completionDateKey?: string;
  /** ابلاغیهٔ اقدام‌دار؛ ابلاغیهٔ اطلاع‌رسانی هرگز تأخیردار نیست */
  needsAction?: boolean;
  /** طرح مرتبط با ابلاغیه — تدوین/اجرای طرح با فازبندی پیگیری می‌شود */
  planTitle?: string;
  /** مراحل طرح — پیشرفت از نسبت مراحل انجام‌شده؛ هر مجری (مدیرکل) می‌تواند مراحل را بنویسد */
  steps?: CouncilStep[];
  /** بندهای ابلاغیه — فقط در پاسخ جزئیات؛ ثبت با فرم اداره‌کل‌محور ابلاغیه */
  clauses?: DirectiveClause[];
}

export const CIRCULAR_STATUS_LABEL: Record<CircularStatus, string> = {
  pending: "در انتظار رؤیت",
  in_progress: "در حال بررسی",
  completed: "تکمیل‌شده",
};

export const CIRCULAR_ACK_LABEL: Record<CircularAckStatus, string> = {
  not_acknowledged: "در انتظار رؤیت",
  acknowledged: "رؤیت‌شده",
  declined: "رد‌شده",
};

// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// تکالیف: انواع سند، تاریخچه، مکاتبه، مصوبه، پیوست، رکورد اصلی، ورودی فرم و برچسب‌ها؛ دستور شفاهی

import type { CircularInfo } from "./circulars";

/** allowed_actions تکلیف از سرور — فقط برای نمایش دکمه‌ها؛ منبع حقیقت سرور است */
export interface AssignmentActions {
  /** ثبت/ویرایش پاسخ و پیشرفت — مجری یا دفتر + مجوز responses.create */
  canRespond: boolean;
  /** ویرایش اصل تکلیف و اقدام‌های دبیرخانه — فقط دفتر + assignments.update */
  canUpdate: boolean;
  /** حذف تکلیف — فقط دفتر + assignments.delete */
  canDelete: boolean;
  /** درخواست تمدید — مجری یا دفتر + extensions.request */
  canRequestExtension: boolean;
  /** تصمیم تمدید — فقط معاون + extensions.approve */
  canDecideExtension: boolean;
  /** تأیید دریافت ابلاغیه — مخاطب ابلاغیهٔ داخلی */
  canAck: boolean;
}

// ---------------- تکالیف و مصوبات (مدیریت پیگیری دستورات) ----------------

export type DocType = "verbal" | "note" | "council" | "memo"; // دستور شفاهی / نامه / مصوبه / ابلاغیه
export type Importance = "normal" | "urgent" | "critical"; // عادی / فوری / آنی و حائز اهمیت
export type AssignmentStatus = "active" | "awaiting_ext" | "awaiting_closure" | "archived";

export interface ExtRequest {
  newDateKey: string; // تاریخ پیشنهادی جدید
  newMin: number; // دقیقه پایان مهلت پیشنهادی
  reason: string; // دلیل درخواست تمدید
  requestedAt: number; // epoch ms
}

/** یک رویداد از تاریخچهٔ چرخهٔ تکلیف (audit trail) — همان شکل serializeAssignmentEvent سرور */
export interface AssignmentEvent {
  id: string;
  action: string; // مقدار enum سرور (AssignmentAction) — مقادیر ناشناخته در UI با متن خام نشان داده می‌شوند
  detail: string; // شرح رویداد (ممکن است رشتهٔ خالی باشد)
  at: number; // epoch ms
  actorId?: string | null;
  actorName?: string | null;
  actorRoleTitle?: string | null;
}

// ---------------- مکاتبات (مرحله ۵) ----------------

/** نوع مکاتبه: وارده / صادره / داخلی */
export type CorrKind = "incoming" | "outgoing" | "internal";

/** اطلاعات اختصاصی مکاتبه روی تکلیف docType=«note» — اختیاری تا دادهٔ قدیمی بدون حدس حفظ شود */
export interface CorrInfo {
  sender: string; // فرستنده نامه
  receiver: string; // گیرنده نامه
  corrKind: CorrKind; // نوع مکاتبه
  needsReply: boolean; // آیا نیازمند پاسخ است؟ (بدون نیاز به پاسخ، هرگز تاخیردار محسوب نمی‌شود)
  replyNote?: string; // شرح پاسخ
  replyDateKey?: string; // تاریخ پاسخ (شمسی، قالب استاندارد پروژه)
}

/** وضعیت محاسبه‌شدهٔ پاسخ‌گویی — از خود داده (نه ورود دستی) */
export type CorrReplyState = "none" | "awaiting" | "answered" | "late";

export const CORR_KIND_LABEL: Record<CorrKind, string> = {
  incoming: "وارده",
  outgoing: "صادره",
  internal: "داخلی",
};

export const CORR_REPLY_LABEL: Record<CorrReplyState, string> = {
  none: "بدون نیاز به پاسخ",
  awaiting: "در انتظار پاسخ",
  answered: "پاسخ‌داده‌شده",
  late: "تأخیر در پاسخ",
};

// ---------------- مصوبات (مرحله ۶) ----------------

/** یک مرحله از اجرای مصوبه — پیشرفت کل از نسبت مراحل انجام‌شده محاسبه می‌شود */
export interface CouncilStep {
  id: string;
  title: string;
  done: boolean;
}

/** اطلاعات اختصاصی مصوبه روی تکلیف docType=«council» — اختیاری تا دادهٔ قدیمی بدون حدس حفظ شود.
 * پیشرفت تکلیف (progress) همچنان منبع واحد نمایش است؛ اگر مراحل تعریف شده باشد، از نسبت مراحل محاسبه می‌شود تا درصد متناقض در صفحات ظاهر نشود. */
export interface CouncilInfo {
  /** موضوع مصوبه — گزینهٔ «موضوع» فرم؛ اگر پر شود عنوان تکلیف هم همین می‌شود */
  subject?: string;
  /** متن کامل مصوبه — فقط در پاسخ جزئیات؛ فهرست آن را نمی‌فرستد */
  text?: string;
  adoptedDateKey: string; // تاریخ تصویب (شمسی، قالب استاندارد پروژه)
  authority: string; // مرجع تصویب (مثال: شورای فناوری)
  meetingId?: string; // ارتباط اختیاری با رویداد — ثبت مصوبه بدون رویداد هم ممکن است
  /** نام طرح مرتبط — آزاد؛ طرح‌های ثبت‌نشده در هیچ پروژه‌ای هم همین‌جا ثبت و در تب «طرح‌ها» دیده می‌شوند */
  planTitle?: string;
  steps?: CouncilStep[]; // مراحل اجرا (فازبندی طرح)
  /** فقط در پاسخ جزئیات */
  obstacles?: string; // موانع اجرا و توضیحات پیگیری
  /** فقط در پاسخ جزئیات */
  finalResult?: string; // نتیجه نهایی — تاریخ تکمیل از closedDateKey چرخهٔ عمومی پوشش داده می‌شود
}

/** پیوست/مستند مرجعِ تکلیف — کنترل دسترسی: فقط ذینفعان تکلیف (مسئول دفتر + مجری اصلی + رونوشت) */
export interface AssignmentAttachment {
  id: string;
  title: string; // عنوان مدرک
  kind: "link" | "reference"; // لینک یا ارجا به سند (شماره/مبنا)
  url?: string; // آدرس برای kind="link"
  refNo?: string; // شماره/مبنای سند برای kind="reference"
  note?: string;
  createdAt: number;
}

export interface Assignment {
  id: string;
  docType: DocType;
  letterNo: string; // شماره نامه / اندیکاتور
  regDateKey: string; // تاریخ ثبت
  title: string; // موضوع کوتاه
  /**
   * allowed_actions رکوردی از سرور — فقط برای نمایش دکمه‌ها؛ منبع حقیقت سرور است
   * و هنگام اجرای هر عمل مجدداً بررسی می‌شود.
   */
  actions?: AssignmentActions;
  /** مجری نخست — سازگاری با داده و جست‌وجو؛ فهرست کامل مجریان در mainDgIds */
  mainDgId: string;
  /** مجریان چندگانه (مدیرکل‌ها + دفتر) — برای دادهٔ قدیمی خالی است و از mainDgId استفاده می‌شود */
  mainDgIds?: string[];
  /** نام و سمت مجری نخست زمان ثبت/ارجاع — از مرجع پایدار شخص؛ با جابه‌جایی مدیرکل عوض نمی‌شود */
  mainDgName?: string | null;
  mainDgRole?: string | null;
  /** نام مجریان زمان ثبت — هم‌تراز با mainDgIds؛ برای مجری حذف‌شده هم حفظ می‌شود */
  mainDgNames?: (string | null)[];
  ccDgIds: string[]; // ادارات کل همکار / رونوشت
  /** نام رونوشت‌خوان‌ها زمان ثبت — هم‌تراز با ccDgIds؛ برای مخاطب حذف‌شده هم حفظ می‌شود */
  ccDgNames?: (string | null)[];
  importance: Importance;
  deadlineDateKey: string; // تاریخ مهلت اقدام
  deadlineMin: number; // دقیقه پایان مهلت
  expectedAction: string;
  progress: number; // 0..100 گام ۱۰
  lastAction: string;
  status: AssignmentStatus;
  missionId?: string; // اگر جزو برنامه یک ماموریت است
  history?: AssignmentEvent[]; // تاریخچهٔ اقدامات و تغییرات مهم — دادهٔ قدیمی اختیاری: فقط از ثبت بعدی پر می‌شود
  attachments?: AssignmentAttachment[]; // مستندات ارجاعی/لینکی — بدون آپلود فایل تا زیرساخت سرور فراهم شود
  corr?: CorrInfo; // اطلاعات اختصاصی مکاتبه (فقط docType=note) — اختیاری برای سازگاری دادهٔ قدیمی
  council?: CouncilInfo; // اطلاعات اختصاصی مصوبه (فقط docType=council) — اختیاری برای سازگاری دادهٔ قدیمی
  circular?: CircularInfo; // اطلاعات اختصاصی ابلاغیه (فقط docType=memo)
  verbal?: VerbalInfo; // اطلاعات اختصاصی دستور شفاهی (فقط docType=verbal)
  createdAt: number;
  updatedAt: number;
  extRequest?: ExtRequest;
  extRejectedReason?: string;
  defectNote?: string; // نقص ذکرشده هنگام رد اختتام
  remindersSent: number;
  /** ثبت‌کننده و زمان ثبت — برای داده‌های قدیمی خالی است */
  createdById?: string | null;
  createdByName?: string | null;
  createdByRole?: string | null;
  closedDateKey?: string;
  finalApprover?: "deputy" | "office";
  delayDays?: number; // منفی=تعجیل، مثبت=تاخیر
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان رویداد / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

/** ورودی فرم «ثبت و ارجاع دستور جدید» — بقیهٔ فیلدها در addAssignment ساخته می‌شود */
export interface NewAssignmentInput {
  docType: DocType;
  corr?: CorrInfo; // فقط برای مکاتبات (docType=note)
  council?: CouncilInfo; // فقط برای مصوبات (docType=council)
  circular?: CircularInfo; // فقط برای ابلاغیه‌ها (docType=memo)
  verbal?: VerbalInfo; // فقط برای دستورات شفاهی (docType=verbal)
  letterNo: string;
  regDateKey: string;
  title: string;
  /** مجریان — چندنفره؛ نخستین مورد «مجری نخست» (mainDgId) می‌شود */
  mainDgIds: string[];
  ccDgIds: string[];
  importance: Importance;
  deadlineDateKey: string;
  deadlineMin: number;
  expectedAction: string;
  missionId?: string;
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان رویداد / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  verbal: "دستور شفاهی",
  note: "نامه",
  council: "مصوبه",
  memo: "ابلاغیه",
};

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  normal: "عادی",
  urgent: "فوری",
  critical: "آنی و حائز اهمیت",
};

export const ASSIGNMENT_STATUS_LABEL: Record<AssignmentStatus, string> = {
  active: "در حال اقدام",
  awaiting_ext: "در انتظار تمدید",
  awaiting_closure: "در انتظار اختتام",
  archived: "خاتمه‌یافته و بایگانی‌شده",
};

// ==================== دستور شفاهی ====================

/** اطلاعات اختصاصی دستور شفاهی (فقط docType=verbal) */
export interface VerbalInfo {
  issuerLabel: string; // صادرکننده (برچسب ناظمی سلسله‌مراتب)
  issuerPersonId?: string;
  receiverLabel: string; // دریافت‌کننده (برچسب)
  receiverPersonId?: string;
  registrantPersonId?: string; // ثبت‌کننده
  issueDateKey: string;
  /** ساعت دستور — فقط در پاسخ جزئیات؛ فهرست آن را نمی‌فرستد */
  issueTime?: number; // دقیقه از نیمه‌شب
  executionResult?: string;
  completionDateKey?: string;
}

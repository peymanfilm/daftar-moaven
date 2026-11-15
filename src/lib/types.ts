// مدل داده‌های سامانه کارساز

export type MeetingScope = "internal" | "external";

export type MeetingType =
  // داخل سازمانی
  | "internal_teaching"      // تدریس (درون سازمانی)
  | "internal_training"      // بازدید (درون سازمانی) — کلید قدیمی به‌دلایل سازگاری داده
  | "internal_deputy"        // جلسه درون معاونتی
  | "internal_external_deputy" // جلسه برون معاونتی (درون سازمان)
  | "internal_applicant"     // ملاقات / ارباب رجوع (درون سازمانی)
  | "internal_presidency"    // رویدادها با ریاست
  // برون سازمانی
  | "external_teaching"      // تدریس (برون سازمانی)
  | "external_training"      // بازدید (برون سازمانی) — کلید قدیمی به‌دلایل سازگاری داده
  | "external_applicant"     // ملاقات / ارباب رجوع (برون سازمانی)
  | "external_meeting";      // جلسه برون‌سازمانی — بدون برچسب تحمیلی ارباب رجوع

export type CalendarOwner = string;
export type ParticipantStatus = "accepted" | "pending" | "declined";

/** نقش فرد در جلسه — داخلی و مهمان یکسان */
export type ParticipantRole = "chair" | "secretary" | "member" | "guest";

/** نوع وعدهٔ غذایی همراه رویداد */
export type MealType = "breakfast" | "lunch" | "dinner" | "other";

/** مهمان بیرونی جلسه — بدون حساب کاربری */
export interface MeetingGuest {
  id: string;
  name: string;
  position?: string | null;
  org?: string | null;
  mobile?: string | null;
  role: ParticipantRole;
  contactId?: string | null;
}

/** ورودی مهمان در فرم — بدون شناسه تا پس از ذخیره */
export interface GuestInput {
  name: string;
  position?: string | null;
  org?: string | null;
  mobile?: string | null;
  role?: ParticipantRole;
  contactId?: string | null;
}

/** مخاطب دفترچهٔ سازمانی — مشترک وب و موبایل */
export interface Contact {
  id: string;
  name: string;
  mobile?: string | null;
  position?: string | null;
  org?: string | null;
  notes?: string | null;
  createdAt: number;
}

/** واحد سازمانی (معاونت/ادارهٔ کل/واحد) */
export interface OrgUnit {
  id: string;
  name: string;
  isActive: boolean;
}

/**
 * الگوی رویداد پرتکرار با تاریخ نامنظم — برای ثبت سریع رویدادهایی مثل
 * «شورای مدیران» که اعضا و مشخصات مشابه دارند ولی زمان‌بندی تقویمی ثابت ندارند.
 * عمداً بدون داده‌های اختصاصی هر اجرا (وضعیت برگزاری/پاسخ حاضرین/یادداشت محرمانه).
 */
export interface MeetingTemplate {
  id: string;
  /** نام نمایشی در فهرست انتخاب — مثلاً «شورای مدیران» */
  name: string;
  title: string;
  type: MeetingType;
  start: number;
  end: number;
  location: string;
  locationAddress?: string | null;
  locationNotes?: string | null;
  agenda?: string | null;
  mealEnabled?: boolean;
  mealType?: MealType | null;
  mealNotes?: string | null;
  term?: string | null;
  courseName?: string | null;
  /** snapshot اعضا — وضعیت پاسخ در رویداد جدید همیشه pending می‌شود */
  participants: { userId: string; role?: ParticipantRole }[];
  guests: MeetingGuest[];
  organizerUnitId?: string | null;
  hostUnitId?: string | null;
  relatedUnitIds?: string[];
  createdById?: string | null;
  createdByName?: string | null;
  lastUsedAt?: number | null;
  createdAt: number;
}

/** وضعیت پیامک — تفکیک ثبت/پذیرش/ارسال/تحویل */
export type SmsStatus = "queued" | "submitted" | "sent" | "delivered" | "failed" | "cancelled";

export interface SmsMessage {
  id: string;
  meetingId?: string | null;
  meetingTitle: string;
  phone: string;
  message: string;
  kind: "invite" | "reminder" | "cancel" | "custom";
  status: SmsStatus;
  error?: string | null;
  scheduledFor?: number | null;
  sentAt?: number | null;
  deliveredAt?: number | null;
  createdAt: number;
}

export type SmsReminderKind = "hours_24" | "night_before" | "custom_minutes";

export interface SmsReminder {
  id: string;
  meetingId: string;
  kind: SmsReminderKind;
  nightHour?: number | null;
  leadMinutes?: number | null;
  /** timestamp دقیق ارسال (ms) */
  sendAt: number;
  status: "pending" | "dispatched" | "sent" | "failed" | "cancelled";
  error?: string | null;
}

/** ورودی یادآوری برای تنظیم */
export type ReminderInput =
  | { kind: "hours_24" }
  | { kind: "night_before"; nightHour: number }
  | { kind: "custom_minutes"; leadMinutes: number };

/** گیرندهٔ پیامک (پیش‌نمایش دعوت) */
export interface SmsRecipient {
  key: string;
  name: string;
  phone: string | null;
  valid: boolean;
}

export interface Person {
  id: string;
  name: string;
  role: string;
  color: string; // رنگ آواتار
  photo?: string; // مسیر عکس (public/avatars) — اگر نبود حروف اول نام
  kind: "boss" | "director" | "expert" | "secretary";
  outOfOffice?: boolean;
}

/** allowed_actions رکوردی از سرور — فقط برای نمایش دکمه‌ها؛ منبع حقیقت سرور است */
export interface MeetingActions {
  /** ویرایش/لغو/احیا/ثبت انجام‌شدن — دفتر یا سازنده + مجوز meetings.update */
  canUpdate: boolean;
  /** حذف/لغو — دفتر یا سازنده + مجوز meetings.delete */
  canDelete: boolean;
  /** پاسخ به دعوت خود کاربر */
  canRespond: boolean;
}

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

export interface Meeting {
  id: string;
  /** سازندهٔ رویداد — مبنای مجوز ویرایش/حذف برای مدیرکل */
  createdById?: string | null;
  /**
   * allowed_actions رکوردی از سرور — فقط برای نمایش دکمه‌ها؛ منبع حقیقت سرور است
   * و هنگام اجرای هر عمل مجدداً بررسی می‌شود.
   */
  actions?: MeetingActions;
  title: string;
  dateKey: string; // 1404-07-23
  start: number; // دقیقه از نیمه‌شب
  end: number;
  type: MeetingType;
  owners: CalendarOwner[]; // در تقویم چه کسی دیده شود
  missionId?: string; // اگر جزو برنامه یک ماموریت است
  term?: string; // ترم تدریسی (مثلاً «۱۴۰۴-۲») — فقط برای نوع تدریس
  courseName?: string; // نام درس — فقط برای نوع تدریس
  className?: string; // کلاس/رشته (مثلاً «دهم ریاضی») — فقط برای نوع تدریس
  sessionNumber?: number; // شماره رویداد در ترم — فقط برای نوع تدریس
  recurring?: { // تنظیمات تکرار شونده — برای شورا، هیئت، تدریس roles
    pattern: "weekly" | "monthly";
    daysOfWeek?: number[]; // 0=شنبه ... 6=جمعه (برای weekly)
    dayOfMonth?: number; // 1..31 (برای monthly)
    endDateKey?: string; // تاریخ پایان تکرار
    occurrences?: number; // تعداد دفعات
  };
  requiredParticipants?: string[]; // حضور اجباری (مثلاً معاونین)
  bufferBefore?: number; // بافر پیش از رویداد (دقیقه) — فقط کلاینت
  bufferAfter?: number; // بافر پس از رویداد (دقیقه) — فقط کلاینت
  location: string;
  /** آدرس تفصیلی محل (اختیاری) */
  locationAddress?: string | null;
  /** توضیحات مکان (اختیاری) */
  locationNotes?: string | null;
  /** شرح جلسه / دستور جلسه — متن عمومی */
  agenda?: string | null;
  /** پذیرایی/وعدهٔ غذایی — اختیاری */
  mealEnabled?: boolean;
  mealType?: MealType | null;
  mealNotes?: string | null;
  /** واحدهای سازمانی */
  organizerUnitId?: string | null;
  organizerUnitName?: string | null;
  hostUnitId?: string | null;
  hostUnitName?: string | null;
  relatedUnitIds?: string[];
  relatedUnitNames?: string[];
  /** مهمانان بیرونی */
  guests?: MeetingGuest[];
  participants: { personId: string; status: ParticipantStatus; role?: ParticipantRole }[];
  note: string; // یادداشت محرمانه
  /** وضعیت رویداد در سرور — `done` یعنی برگزار و تمام شده، `cancelled` یعنی انجام نشد (لغو نرم) */
  status?: "scheduled" | "done" | "cancelled";
  /** دلیل لغو — فقط برای رویدادها لغوشده */
  cancelReason?: string | null;
  createdAt: number;
}

export type NotifKind = "reminder" | "moved" | "invite" | "cancel" | "info" | "accepted" | "rejected";

export interface Notif {
  id: string;
  kind: NotifKind;
  title: string;
  body: string;
  at: number; // epoch ms
  read: boolean;
}

export interface Settings {
  workDays: number[]; // 0=شنبه ... 6=جمعه
  workStart: number; // دقیقه
  workEnd: number;
  specialAlert: boolean;
  theme: "dark" | "light";
  autoSync: boolean;
  sysReminders: boolean; // یادآور اعلان سیستمی اندروید — حتی وقتی اپ بسته است
  reminderLead: number; // چند دقیقه قبل از رویداد اعلان بیاید (۵/۱۰/۱۵/۳۰)
  morningDigest: boolean; // خلاصه برنامه امروز، صبح هر روز کاری
  digestMin: number; // ساعت ارسال خلاصه صبح (دقیقه از نیمه‌شب)
  autoSmsReminder: boolean; // یادآور پیامکی خودکار پیش از رویداد (تنظیم دفتر)
  autoSmsReminderLead: number; // چند دقیقه قبل از شروع (۵..۱۰۰۸۰)
  councilTitles: string[]; // عناوین جلسات پرتکرار — انتخاب سریع در ثبت مصوبه (مدیریت در تنظیمات دفتر)
}

// ---------------- ماموریت‌ها (سفرهای استانی و خارج از شهر) ----------------

/** ماموریت: بازه زمانی سفر؛ رویدادها و تکالیف می‌توانند به آن پیوند بخورند */
export interface Mission {
  id: string;
  title: string; // مثال: «سفر استانی اردبیل»
  destination: string; // شهر / استان
  startDateKey: string;
  endDateKey: string;
  note: string;
  closed: boolean; // پایان‌یافته توسط کاربر
  createdAt: number;
  stops?: TripStop[]; // برنامه ساعتی سفر (حالت سفر) — حتی رویداد در قطار/خودرو
  companions?: string[]; // همسفران (personId از PEOPLE)
  contactFrom?: number; // پنجره دسترس‌پذیری: از ساعت (دقیقه)
  contactTo?: number; // پنجره دسترس‌پذیری: تا ساعت (دقیقه)
}

/** نوع آیتم‌های برنامه ساعتی سفر — رویداد در مسیر (ماشین/قطار) هم نوع اول‌شه */
export type TripStopKind =
  | "flight"
  | "train"
  | "car"
  | "meeting"
  | "visit"
  | "rest"
  | "checkin";

export interface TripStop {
  id: string;
  kind: TripStopKind;
  title: string;
  location?: string;
  dateKey: string; // کدام روز سفر
  startMin: number; // دقیقه از نیمه‌شب
  endMin?: number; // اختیاری — برای رویداد/بازدید طولانی
  note?: string;
}

export const TRIP_STOP_LABEL: Record<TripStopKind, string> = {
  flight: "پرواز",
  train: "قطار",
  car: "خودرو",
  meeting: "رویداد در مسیر",
  visit: "بازدید و مراسم",
  rest: "استراحت",
  checkin: "اسکان",
};

export const MISSION_STATUS = {
  ongoing: "در حال انجام",
  upcoming: "پیش‌رو",
  past: "پایان‌یافته",
  closed: "بسته‌شده",
} as const;

export type MissionStatusKey = keyof typeof MISSION_STATUS;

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

export const LOCATIONS = [
  "اتاق رویدادها اختصاصی معاونت",
  "دفتر مدیرکل",
  "سالن کنفرانس",
  "برگزاری آنلاین",
];

export const MEETING_TYPE_LABEL: Record<MeetingType, string> = {
  // داخل سازمانی
  internal_teaching: "تدریس",
  internal_training: "بازدید",
  internal_deputy: "جلسه",
  internal_external_deputy: "جلسه",
  internal_applicant: "ملاقات",
  internal_presidency: "ریاست",
  // برون سازمانی
  external_teaching: "تدریس",
  external_training: "بازدید",
  external_applicant: "ملاقات",
  external_meeting: "جلسه",
};

/** دامنهٔ رویداد — محور دوم هویت رویداد در بچ «نوع — دامنه» */
export const MEETING_DOMAIN_LABEL: Record<MeetingType, string> = {
  internal_teaching: "درون‌سازمانی",
  internal_training: "درون‌سازمانی",
  internal_deputy: "درون معاونتی",
  internal_external_deputy: "برون معاونت",
  internal_applicant: "درون‌سازمانی",
  internal_presidency: "درون‌سازمانی",
  external_teaching: "برون‌سازمانی",
  external_training: "برون‌سازمانی",
  external_applicant: "برون‌سازمانی",
  external_meeting: "برون‌سازمانی",
};

/**
 * تشخیص رویداد «نماز و اذان» — دادهٔ قدیمی.
 * کلید نوع قدیمی internal_training هم‌زمان برای «بازدید درون‌سازمانی» هم استفاده
 * می‌شود و بازدید، رویداد واقعی است که باید در فهرست‌های «پیش‌رو/امروز» و
 * یادآورها دیده شود؛ پس فقط عناوین نماز/اذان (میراث کلید قدیمی) از فهرست‌ها
 * کنار می‌روند — نه کلِ نوع.
 */
export function isPrayerMeeting(m: { type: MeetingType; title?: string | null }): boolean {
  return m.type === "internal_training" && /نماز|اذان|اقامه/.test(m.title ?? "");
}

/** بچ یکپارچهٔ هویت رویداد: «نوع — دامنه» (مثال: جلسه — برون‌سازمانی)
 *  هیچ برچسب تحمیلی خودکاری تولید نمی‌شود؛ ترکیب مستقیم و داینامیک است. */
export function meetingBadgeLabel(type: MeetingType): string {
  return `${MEETING_TYPE_LABEL[type]} — ${MEETING_DOMAIN_LABEL[type]}`;
}

/** وضعیت رویداد — همان enum سمت سرور */
export type MeetingStatus = "scheduled" | "done" | "cancelled";

/** برچسب و توضیح وضعیت رویداد — مشترک وب و موبایل (هماهنگی نمایش الزامی است) */
export const MEETING_STATUS_META: Record<
  MeetingStatus,
  { label: string; short: string; hint: string }
> = {
  scheduled: { label: "تنظیم‌شده", short: "تنظیم‌شده", hint: "منتظر برگزاری" },
  done: { label: "انجام شد", short: "انجام شد", hint: "برگزار و تمام شده" },
  cancelled: { label: "انجام نشد", short: "انجام نشد", hint: "با وجود تنظیم وقت، برگزار نشد" },
};

/** گروه‌بندی نوع رویداد برای انتخاب دو‌مرحله‌ای در فرم ثبت رویداد */
export const MEETING_GROUPS: Record<MeetingScope, MeetingType[]> = {
  internal: [
    "internal_teaching",
    "internal_training",
    "internal_deputy",
    "internal_external_deputy",
    "internal_applicant",
    "internal_presidency",
  ],
  external: ["external_meeting", "external_teaching", "external_training", "external_applicant"],
};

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

// مدل داده‌های سامانه کارساز

export type MeetingScope = "internal" | "external";

export type MeetingType =
  // داخل سازمانی
  | "internal_teaching"      // تدریس (درون سازمانی)
  | "internal_training"      // تحصیل (درون سازمانی)
  | "internal_deputy"        // درون معاونتی
  | "internal_external_deputy" // برون معاونتی
  | "internal_applicant"     // ارباب رجوع (درون سازمانی)
  | "internal_presidency"    // جلسات با ریاست
  // برون سازمانی
  | "external_teaching"      // تدریس (برون سازمانی)
  | "external_training"      // تحصیل (برون سازمانی)
  | "external_applicant";    // ارباب رجوع (برون سازمانی)

export type CalendarOwner = string;
export type ParticipantStatus = "accepted" | "pending" | "declined";

export interface Person {
  id: string;
  name: string;
  role: string;
  color: string; // رنگ آواتار
  photo?: string; // مسیر عکس (public/avatars) — اگر نبود حروف اول نام
  kind: "boss" | "director" | "expert" | "secretary";
  outOfOffice?: boolean;
}

export interface Meeting {
  id: string;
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
  sessionNumber?: number; // شماره جلسه در ترم — فقط برای نوع تدریس
  recurring?: { // تنظیمات تکرار شونده — برای شورا، هیئت، تدریس roles
    pattern: "weekly" | "monthly";
    daysOfWeek?: number[]; // 0=شنبه ... 6=جمعه (برای weekly)
    dayOfMonth?: number; // 1..31 (برای monthly)
    endDateKey?: string; // تاریخ پایان تکرار
    occurrences?: number; // تعداد دفعات
  };
  requiredParticipants?: string[]; // حضور اجباری (مثلاً معاونین)
  bufferBefore?: number; // بافر پیش از جلسه (دقیقه) — فقط کلاینت
  bufferAfter?: number; // بافر پس از جلسه (دقیقه) — فقط کلاینت
  location: string;
  participants: { personId: string; status: ParticipantStatus }[];
  note: string; // یادداشت محرمانه
  /** وضعیت جلسه در سرور — `cancelled` یعنی لغو نرم (حذف فیزیکی وجود ندارد) */
  status?: "scheduled" | "cancelled";
  /** دلیل لغو — فقط برای جلسات لغوشده */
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
  reminderLead: number; // چند دقیقه قبل از جلسه اعلان بیاید (۵/۱۰/۱۵/۳۰)
  morningDigest: boolean; // خلاصه برنامه امروز، صبح هر روز کاری
  digestMin: number; // ساعت ارسال خلاصه صبح (دقیقه از نیمه‌شب)
}

// ---------------- ماموریت‌ها (سفرهای استانی و خارج از شهر) ----------------

/** ماموریت: بازه زمانی سفر؛ جلسات و تکالیف می‌توانند به آن پیوند بخورند */
export interface Mission {
  id: string;
  title: string; // مثال: «سفر استانی اردبیل»
  destination: string; // شهر / استان
  startDateKey: string;
  endDateKey: string;
  note: string;
  closed: boolean; // پایان‌یافته توسط کاربر
  createdAt: number;
  stops?: TripStop[]; // برنامه ساعتی سفر (حالت سفر) — حتی جلسه در قطار/خودرو
  companions?: string[]; // همسفران (personId از PEOPLE)
  contactFrom?: number; // پنجره دسترس‌پذیری: از ساعت (دقیقه)
  contactTo?: number; // پنجره دسترس‌پذیری: تا ساعت (دقیقه)
}

/** نوع آیتم‌های برنامه ساعتی سفر — جلسه در مسیر (ماشین/قطار) هم نوع اول‌شه */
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
  endMin?: number; // اختیاری — برای جلسه/بازدید طولانی
  note?: string;
}

export const TRIP_STOP_LABEL: Record<TripStopKind, string> = {
  flight: "پرواز",
  train: "قطار",
  car: "خودرو",
  meeting: "جلسه در مسیر",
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

<<<<<<< HEAD
export type DocType = "verbal" | "note" | "council" | "memo"; // دستور شفاهی / نامه / مصوبه / ابلاغیه
=======
export type DocType = "verbal" | "note" | "council" | "circular"; // دستور شفاهی رئیس / پی‌نوشت نامه وارده / مصوبه جلسه شورا / ابلاغیه
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
export type Importance = "normal" | "urgent" | "critical"; // عادی / فوری / آنی و حائز اهمیت
export type CircularStatus = "pending" | "in_progress" | "completed"; // منتظر رؤیت / در دسترسی / تکمیل‌شده (بررسی شده)
export type CircularAckStatus = "not_acknowledged" | "acknowledged" | "declined"; // رؤیت نشده / رؤیت شده / رد شده
export type AssignmentStatus = "active" | "awaiting_ext" | "awaiting_closure" | "archived";

export interface ExtRequest {
  newDateKey: string; // تاریخ پیشنهادی جدید
  newMin: number; // دقیقه پایان مهلت پیشنهادی
  reason: string; // دلیل درخواست تمدید
  requestedAt: number; // epoch ms
}


export interface AssignmentEvent {
  id: string;
  at: number; // epoch ms
  text: string; // شرح اقدام/تغییر مهم (بدون محتوای حساس)
  kind?: "progress" | "ext" | "closure" | "defect" | "reminder" | "other";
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
  text: string; // متن مصوبه
  adoptedDateKey: string; // تاریخ تصویب (شمسی، قالب استاندارد پروژه)
  authority: string; // مرجع تصویب (مثال: شورای فناوری)
  meetingId?: string; // ارتباط اختیاری با جلسه — ثبت مصوبه بدون جلسه هم ممکن است
  steps?: CouncilStep[]; // مراحل اجرا
  obstacles?: string; // موانع اجرا و توضیحات پیگیری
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
}export interface CircularReceiver {
  personId: string; // اگر personId مشخص باشد، مخاطب در سامانه شناسایی می‌شود
  name?: string; // نام مخاطب (برای مخاطب خارجی که در سامانه نیست)
  role?: string; // سمت/سمت‌برگ مخاطب
  ackStatus: CircularAckStatus;
  acknowledgedAt?: number; //Epoch ms - زمانی که رؤیت شد
  ackNote?: string; // یادداشت مخاطب حین رؤیت
}

export interface CircularInfo {
  description: string; // متن یا شرح ابلاغیه
  publishDateKey: string; // تاریخ ابلاغ (شمسی)
  source: string; // مرجع صادرکننده (مثلاً: معاونت برنامه‌ریزی)
  recipients: CircularReceiver[]; // مخاطبان - هر수신‌کننده با وضعیت رؤیت مجزا
  result?: string; // نتیجه و مستندات اجرا
  completionDateKey?: string; // تاریخ تکمیل و بررسی نهایی
}

/** اطلاعات اختصاصی دستور شفاهی رئیس روی تکلیف docType=«verbal» — اختیاری تا دادهٔ قدیمی بدون حدس حفظ شود.
 * سدهٔ ریاستی که Ні نیاز به جلسه یا نامه دارد؛ فقط صادرکننده، دریافت‌کننده، ثبت‌کننده، زمان صدور، مهلت، پیگیری، گزارش، resultado و تأیید نهایی. */
export interface VerbalInfo {
  issuerLabel: string; // برچسب صادرکننده (مثلاً: «رئیس سازمان» یا نام شخص)
  issuerPersonId?: string; // اگر صادرکننده در سامانه شناسایی شود
  receiverLabel: string; // برچسب دریافت‌کننده (نام یا سمت)
  receiverPersonId?: string; // اگر دریافت‌کننده در سامانه شناسایی شود
  registrantPersonId: string; // کسی که دستور را در سامانه ثبت کرده (ثبت‌کننده)
  issueDateKey: string; // تاریخ صدور (شمسی)
  issueTime: number; // دقیقه از نیمه‌شب زمان صدور
  executionResult?: string; // نتیجهٔ اجرا و مستندات
  completionDateKey?: string; // تاریخ تأیید/کامل‌شدن (وقتی تأیید نهایی رخ داده)
}

export interface Assignment {
  id: string;
  docType: DocType;
  letterNo: string; // شماره نامه / اندیکاتور
  regDateKey: string; // تاریخ ثبت
  title: string; // موضوع کوتاه
  mainDgId: string; // مدیرکل مجری اصلی (پاسخگو) — از PEOPLE (kind==="director")
  ccDgIds: string[]; // ادارات کل همکار / رونوشت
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
  circular?: CircularInfo; // اطلاعات اختصاصی ابلاغیه (فقط docType=circular) — اختیاری برای سازگاری دادهٔ قدیمی
  verbal?: VerbalInfo; // اطلاعات اختصاصی دستور شفاهی (فقط docType=verbal) — اختیاری برای سازگاری دادهٔ قدیمی
  createdAt: number;
  updatedAt: number;
  extRequest?: ExtRequest;
  extRejectedReason?: string;
  defectNote?: string; // نقص ذکرشده هنگام رد اختتام
  remindersSent: number;
  closedDateKey?: string;
  finalApprover?: "deputy" | "office";
  delayDays?: number; // منفی=تعجیل، مثبت=تاخیر
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان جلسه / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

/** ورودی فرم «ثبت و ارجاع دستور جدید» — بقیهٔ فیلدها در addAssignment ساخته می‌شود */
export interface NewAssignmentInput {
  docType: DocType;
  corr?: CorrInfo; // فقط برای مکاتبات (docType=note)
  council?: CouncilInfo; // فقط برای مصوبات (docType=council)
  circular?: CircularInfo; // فقط برای ا블اغیه‌ها (docType=circular)
  verbal?: VerbalInfo; // فقط برای دستورات شفاهی (docType=verbal)
  letterNo: string;
  regDateKey: string;
  title: string;
  mainDgId: string;
  ccDgIds: string[];
  importance: Importance;
  deadlineDateKey: string;
  deadlineMin: number;
  expectedAction: string;
  missionId?: string;
  followUpDateKey?: string; // تاریخ معین برای پیگیری / پاسخ مورد انتظار
  followUpLabel?: string; // لیبل پیگیری (مثلاً «پاسخ تا ۱۴۰۴-۰۵-۲۰»)
  docContext?: string; // زمینهٔ اختصاصی نوع سند (فرستنده نامه / محل دستور / عنوان جلسه / صادرکننده ابلاغیه)
  orderMin?: number; // ساعت دستور شفاهی — فقط برای «دستور شفاهی»
}

export const DOC_TYPE_LABEL: Record<DocType, string> = {
<<<<<<< HEAD
  verbal: "دستور شفاهی",
  note: "نامه",
  council: "مصوبه",
  memo: "ابلاغیه",
=======
  verbal: "دستور شفاهی رئیس",
  note: "پی‌نوشت نامه وارده",
  council: "مصوبه جلسه شورا",
  circular: "ابلاغیه",
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
};
export const IMPORTANCE_LABEL: Record<Importance, string> = {
  normal: "عادی",
  urgent: "فوری",
  critical: "آنی و حائز اهمیت",
};
export const CIRCULAR_STATUS_LABEL: Record<CircularStatus, string> = {
  pending: "در انتظار رؤیت",
  in_progress: "در دسترسی",
  completed: "تکمیل‌شده",
};
export const CIRCULAR_ACK_LABEL: Record<CircularAckStatus, string> = {
  not_acknowledged: "رؤیت‌نشده",
  acknowledged: "رؤیت‌شده",
  declined: "رد‌شده",
};



export const ASSIGNMENT_STATUS_LABEL: Record<AssignmentStatus, string> = {
  active: "در حال اقدام",
  awaiting_ext: "در انتظار تمدید",
  awaiting_closure: "در انتظار اختتام",
  archived: "خاتمه‌یافته و بایگانی‌شده",
};

export const LOCATIONS = [
  "اتاق جلسات اختصاصی معاونت",
  "دفتر مدیرکل",
  "سالن کنفرانس",
  "برگزاری آنلاین",
];

export const MEETING_TYPE_LABEL: Record<MeetingType, string> = {
  // داخل سازمانی
  internal_teaching: "تدریس",
  internal_training: "تحصیل",
  internal_deputy: "داخل معاونت",
  internal_external_deputy: "برون معاونت",
  internal_applicant: "ارباب رجوع",
  internal_presidency: "ریاست",
  // برون سازمانی
  external_teaching: "تدریس",
  external_training: "تحصیل",
  external_applicant: "ارباب رجوع",
};

/** گروه‌بندی نوع جلسه برای انتخاب دو‌مرحله‌ای در فرم ثبت جلسه */
export const MEETING_GROUPS: Record<MeetingScope, MeetingType[]> = {
  internal: [
    "internal_teaching",
    "internal_training",
    "internal_deputy",
    "internal_external_deputy",
    "internal_applicant",
    "internal_presidency",
  ],
  external: ["external_teaching", "external_training", "external_applicant"],
};

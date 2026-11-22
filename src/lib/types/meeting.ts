// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// دامنهٔ رویدادها: انواع پایه، مهمانان، الگوی پرتکرار، اکشن‌ها، رکورد اصلی، برچسب‌ها و وضعیت‌ها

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

/** ورودی یادآوری برای تنظیم */
export type ReminderInput =
  | { kind: "hours_24" }
  | { kind: "night_before"; nightHour: number }
  | { kind: "custom_minutes"; leadMinutes: number };

/** allowed_actions رکوردی از سرور — فقط برای نمایش دکمه‌ها؛ منبع حقیقت سرور است */
export interface MeetingActions {
  /** ویرایش/لغو/احیا/ثبت انجام‌شدن — دفتر یا سازنده + مجوز meetings.update */
  canUpdate: boolean;
  /** حذف/لغو — دفتر یا سازنده + مجوز meetings.delete */
  canDelete: boolean;
  /** پاسخ به دعوت خود کاربر */
  canRespond: boolean;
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

// اعتبارسنجی ورودی همهٔ endpointها با zod — تنها مرجع قرارداد API

import { z } from "zod";

// ---------------- ابزارهای پایه ----------------

/** تاریخ شمسی «1404-07-23» */
export const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "قالب تاریخ باید ۱۴۰۴-۰۷-۲۳ باشد");

/** دقیقه از نیمه‌شب */
export const minute = z.number().int().min(0).max(1439);

/** شماره همراه ایران — ارقام لاتین، ۱۱ رقم با ۰۹ */
export const phone = z
  .string()
  .regex(/^09\d{9}$/, "شماره همراه معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");

/** نام کاربری ورود — لاتین/رقم، ۳ تا ۳۲ نویسه */
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "نام کاربری باید ۳ تا ۳۲ نویسهٔ لاتین/رقم باشد");

export const id = z.string().min(1);
export const ids = z.array(id);

// ---------------- احراز هویت ----------------

export const otpRequestSchema = z.object({
  phone,
});

/** ورود اصلی سامانه: نام کاربری + رمز عبور */
export const loginSchema = z.object({
  username,
  password: z.string().min(4, "رمز عبور حداقل ۴ کاراکتر است"),
});

/** ورود با کد یکبارمصرف — برای فازهای بعدی (پنل پیامک) نگه داشته شده است */
export const otpLoginSchema = z.object({
  phone,
  code: z.string().regex(/^\d{4,6}$/),
});

// ---------------- کاربران ----------------

export const userRoleEnum = z.enum(["boss", "director", "expert", "secretary"]);

export const createUserSchema = z.object({
  name: z.string().min(2),
  roleTitle: z.string().min(2),
  userRole: userRoleEnum,
  username,
  phone,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "رنگ باید کد hex باشد"),
  photo: z
    .string()
    .max(700_000, "حجم عکس بیش از حد مجاز است")
    .refine((v) => v.startsWith("/") || v.startsWith("data:image/"), "مسیر عکس نامعتبر است")
    .nullable()
    .optional(),
  outOfOffice: z.boolean().optional(),
  password: z.string().min(4).optional(),
});

// تغییر نقش از مسیر ویرایش عمومی کاربر ممنوع است — نقش فقط با endpoint اختصاصی
// «تخصیص نقش» (/api/access/users/:id/role) با ثبت دلیل و تاریخچه عوض می‌شود.
// اگر کلاینت فیلد userRole بفرستد، route با ۴۰۳ و پیام فارسی رد می‌کند.
export const updateUserSchema = createUserSchema.partial().omit({ userRole: true }).extend({
  isActive: z.boolean().optional(),
});

/** فیلترهای فهرست کاربران */
export const userListQuerySchema = z.object({
  /** نمایش کاربران بایگانی‌شده (حذف نرم) */
  includeDeleted: z
    .union([z.literal("true"), z.literal("false")])
    .transform((x) => x === "true")
    .optional(),
  includeInactive: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  userRole: userRoleEnum.optional(),
});

// ---------------- کنترل دسترسی (نقش‌ها و مجوزهای داینامیک) ----------------

const accessReason = z
  .string()
  .trim()
  .min(3, "دلیل تغییر را بنویسید (حداقل ۳ نویسه)")
  .max(300, "دلیل تغییر بیش از حد طولانی است");

export const assignableRoleEnum = z.enum(["boss", "secretary", "director"]);

/** تغییر مجوزهای یک نقش — با نسخهٔ انتظاری برای جلوگیری از بازنویسی بی‌اطلاع */
export const rolePermissionPatchSchema = z.object({
  changes: z
    .array(z.object({ permissionId: z.string().min(3).max(80), enabled: z.boolean() }))
    .min(1, "حداقل یک تغییر لازم است")
    .max(60),
  /** نسخه‌ای که کلاینت دیده بود — اگر سرور جلوتر باشد، ۴۰۹ برمی‌گردد */
  version: z.number().int().min(1),
  reason: accessReason,
});

/** تخصیص نقش به کاربر — با دلیل الزامی */
export const roleAssignSchema = z.object({
  role: assignableRoleEnum,
  reason: accessReason,
});

/** فیلترهای صفحهٔ «کاربران و نقش‌ها» */
export const accessUserListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  userRole: assignableRoleEnum.optional(),
  active: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

/** پرس‌وجوی تاریخچهٔ تغییرات دسترسی */
export const auditQuerySchema = z.object({
  take: z.coerce.number().int().min(1).max(200).default(50),
  skip: z.coerce.number().int().min(0).max(10000).default(0),
  action: z.enum(["role_changed", "permission_changed"]).optional(),
});

/** ارزیابی مجوز روی یک رکورد مشخص — تفکیک مجوز کلی از مجوز رکوردی */
export const accessCheckSchema = z.object({
  permissionId: z.string().min(3).max(80),
  meetingId: z.string().min(3).optional(),
  assignmentId: z.string().min(3).optional(),
});

// ---------------- مکان‌ها و اتاق‌های رویداد ----------------

export const locationKindEnum = z.enum(["room", "hall", "external", "online", "other"]);

export const createLocationSchema = z.object({
  name: z.string().trim().min(2, "نام مکان را وارد کنید").max(120),
  kind: locationKindEnum.optional(),
  capacity: z.number().int().positive().max(100000).nullish(),
  sort: z.number().int().min(0).max(9999).optional(),
});

/** ویرایش جزئی مکان — شامل فعال/غیرفعال‌سازی */
export const updateLocationSchema = createLocationSchema.partial().extend({
  isActive: z.boolean().optional(),
});

/** فیلترهای فهرست مکان‌ها */
export const locationListQuerySchema = z.object({
  includeInactive: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  kind: locationKindEnum.optional(),
});

// ---------------- رویدادها ----------------

export const meetingTypeEnum = z.enum([
  "internal_teaching",
  "internal_training",
  "internal_deputy",
  "internal_external_deputy",
  "internal_applicant",
  "internal_presidency",
  "external_teaching",
  "external_training",
  "external_applicant",
  "external_meeting",
]);

export const participantStatusEnum = z.enum(["accepted", "pending", "declined"]);

/** نقش فرد در جلسه — داخلی و مهمان یکسان */
export const participantRoleEnum = z.enum(["chair", "secretary", "member", "guest"]);

/** نوع وعدهٔ غذایی */
export const mealTypeEnum = z.enum(["breakfast", "lunch", "dinner", "other"]);

/** شمارهٔ موبایل ایران — فقط ارقام؛ نرمال‌سازی سمت سرویس انجام می‌شود */
const mobileString = z
  .string()
  .trim()
  .max(20)
  .regex(/^[+0-9][0-9\s-]*$/, "شمارهٔ موبایل معتبر نیست")
  .nullish();

/** مهمان بیرونی جلسه — نام الزامی؛ موبایل فقط برای پیامک */
export const guestInputSchema = z.object({
  name: z.string().trim().min(1, "نام مهمان الزامی است").max(120),
  position: z.string().trim().max(120).nullish(),
  org: z.string().trim().max(160).nullish(),
  mobile: mobileString,
  role: participantRoleEnum.optional(),
  contactId: id.nullish(),
});
export type GuestInput = z.infer<typeof guestInputSchema>;

export const recurrenceSchema = z.object({
  pattern: z.enum(["weekly", "monthly"]),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  endDate: dateKey.optional(),
  occurrences: z.number().int().positive().optional(),
});

// نکتهٔ مهم: در zod v4 متد `.partial()` مقادیر `.default()` را حذف نمی‌کند؛
// بنابراین اگر اسکیمای «ویرایش» را از اسکیمای «ایجاد» بسازیم، هر PATCH ناقص
// فیلدهای غایب را با مقدار پیش‌فرض بازنویسی می‌کند (مثلاً پاک‌شدن شرکت‌کنندگان).
// راه‌حل: شکل پایه بدون default تعریف می‌شود و defaultها فقط در اسکیمای ایجاد می‌آیند.
const meetingShape = {
  title: z.string().min(2, "عنوان رویداد را وارد کنید"),
  date: dateKey,
  start: minute,
  end: minute,
  type: meetingTypeEnum,
  location: z.string().min(1, "مکان رویداد را وارد کنید"),
  note: z.string(),
  // گرداننده خالی مجاز است؛ سرویس در این حالت سازنده را گرداننده می‌کند (قاعدهٔ نقش‌محور)
  owners: ids,
  participants: z.array(
    z.object({
      userId: id,
      status: participantStatusEnum,
      role: participantRoleEnum.optional(),
    }),
  ),
  required: ids,
  missionId: id.nullish(),
  // فیلدهای تدریس
  term: z.string().nullish(),
  courseName: z.string().nullish(),
  className: z.string().nullish(),
  sessionNumber: z.number().int().positive().nullish(),
  recurrence: recurrenceSchema.nullish(),
  // دستور جلسه (متن عمومی — برخلاف یادداشت محرمانه)
  agenda: z.string().max(5000).nullish(),
  // پذیرایی / وعدهٔ غذایی — اختیاری
  mealEnabled: z.boolean().optional(),
  mealType: mealTypeEnum.nullish(),
  mealNotes: z.string().max(500).nullish(),
  // مکان تفصیلی
  locationAddress: z.string().max(300).nullish(),
  locationNotes: z.string().max(500).nullish(),
  // واحدهای سازمانی
  organizerUnitId: id.nullish(),
  hostUnitId: id.nullish(),
  relatedUnitIds: ids.optional(),
  // مهمانان بیرونی (بدون حساب کاربری)
  guests: z.array(guestInputSchema).optional(),
};

/** بازهٔ زمانی باید معتبر باشد */
const validTimeRange = { message: "ساعت پایان باید بعد از شروع باشد", path: ["end"] };

export const createMeetingSchema = z
  .object({
    ...meetingShape,
    note: meetingShape.note.default(""),
    // ثبت جدید از موبایل/وب عمداً owners را نمی‌فرستد — سرویس سازنده را گرداننده می‌کند
    // (قاعدهٔ نقش‌محور). بدون این default، ثبت رویداد با خطای «داده‌های ورودی نامعتبر» رد می‌شد.
    owners: meetingShape.owners.default([]),
    participants: meetingShape.participants.default([]),
    required: meetingShape.required.default([]),
    guests: meetingShape.guests.default([]),
  })
  .refine((m) => m.end > m.start, validTimeRange);

/** ویرایش جزئی — فقط فیلدهای ارسالی تغییر می‌کنند */
export const updateMeetingSchema = z.object(meetingShape).partial();

export const cancelMeetingSchema = z.object({
  reason: z.string().max(500).optional(),
});

/** حذف فیزیکی — فقط دفتر؛ نام رویداد برای تأیید دوم سمت سرور */
export const purgeMeetingSchema = z.object({
  confirmTitle: z.string().min(1, "برای تأیید حذف، عنوان رویداد را تایپ کنید"),
});

export const participantResponseSchema = z.object({
  status: participantStatusEnum,
});

/** فیلترهای فهرست رویدادها (query string — همه اختیاری) */
export const meetingListQuerySchema = z.object({
  from: dateKey.optional(),
  to: dateKey.optional(),
  ownerId: id.optional(),
  missionId: id.optional(),
  type: meetingTypeEnum.optional(),
  status: z.enum(["scheduled", "done", "cancelled"]).optional(),
  includeCancelled: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

// ---------------- الگوهای رویداد پرتکرار (ثبت سریع با تاریخ نامنظم) ----------------

/** snapshot اعضا در الگو — بدون وضعیت پاسخ (در رویداد جدید همیشه pending می‌شود) */
export const templateParticipantSchema = z.object({
  userId: id,
  role: participantRoleEnum.optional(),
});

/** ساخت الگو — از فرم ثبت یا از روی یک رویداد قبلی (سمت کلاینت نگاشت می‌شود) */
export const meetingTemplateCreateSchema = z
  .object({
    name: z.string().trim().min(2, "نام الگو را وارد کنید").max(120),
    title: z.string().trim().min(2, "عنوان رویداد را وارد کنید"),
    type: meetingTypeEnum,
    start: minute,
    end: minute,
    location: z.string().trim().min(1, "مکان رویداد را وارد کنید").max(200),
    locationAddress: z.string().trim().max(300).nullish(),
    locationNotes: z.string().trim().max(500).nullish(),
    agenda: z.string().max(5000).nullish(),
    mealEnabled: z.boolean().optional(),
    mealType: mealTypeEnum.nullish(),
    mealNotes: z.string().max(500).nullish(),
    term: z.string().nullish(),
    courseName: z.string().nullish(),
    participants: z.array(templateParticipantSchema).default([]),
    guests: z.array(guestInputSchema).default([]),
    organizerUnitId: id.nullish(),
    hostUnitId: id.nullish(),
    relatedUnitIds: ids.optional(),
  })
  .refine((t) => t.end > t.start, validTimeRange);

export type MeetingTemplateCreateInput = z.infer<typeof meetingTemplateCreateSchema>;

/** ثبت استفاده از الگو — برای مرتب‌سازی فهرست بر اساس کاربرد واقعی */
export const templateTouchSchema = z.object({});

// ---------------- مخاطبین (دفترچهٔ سازمانی) ----------------

export const contactCreateSchema = z.object({
  name: z.string().trim().min(1, "نام مخاطب الزامی است").max(120),
  mobile: mobileString,
  position: z.string().trim().max(120).nullish(),
  org: z.string().trim().max(160).nullish(),
  notes: z.string().max(500).nullish(),
});
export type ContactInput = z.infer<typeof contactCreateSchema>;

export const contactUpdateSchema = contactCreateSchema.partial();

export const contactImportSchema = z.object({
  items: z.array(contactCreateSchema).min(1, "فهرست مخاطبین خالی است").max(500),
});

export const contactListQuerySchema = z.object({
  q: z.string().max(120).optional(),
});

// ---------------- واحدهای سازمانی ----------------

export const orgUnitCreateSchema = z.object({
  name: z.string().trim().min(2, "نام واحد را وارد کنید").max(160),
});

// ---------------- پیامک (دعوت / لغو) و یادآوری زمان‌بندی‌شده ----------------

export const smsInviteSchema = z.object({
  userIds: ids.optional(),
  guestIds: ids.optional(),
  /** متن دلخواه — خالی = قالب پیش‌فرض با عنوان/تاریخ/ساعت/مکان */
  message: z.string().max(500).optional(),
  /** ارسال مجدد باوجود دعوت اخیر — محافظ ارسال تکراری را باز می‌کند */
  resend: z.boolean().optional(),
});

export const smsCancelNotifySchema = z.object({
  /** درج علت لغو در پیامک — با پیش‌نمایش و تأیید کاربر انجام می‌شود */
  includeReason: z.boolean().optional(),
  message: z.string().max(500).optional(),
  resend: z.boolean().optional(),
});

/** گزارش ارسال دستگاه (پل دستگاه — گوشی شخصی) */
export const deviceReportSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        ok: z.boolean(),
        error: z.string().max(500).optional(),
        providerMessageId: z.string().max(100).optional(),
      }),
    )
    .min(1)
    .max(100),
});

/** عملیات روی پل دستگاه — فعال‌سازی / بازتولید توکن / غیرفعال‌سازی */
export const deviceTokenActionSchema = z.object({
  action: z.enum(["enable", "regenerate", "disable"]),
});

/** تنظیمات پنل پیامک از صفحهٔ تنظیمات — همهٔ فیلدها اختیاری؛ رشتهٔ خالی یعنی پاک شدن */
export const smsPanelSettingsSchema = z.object({
  smsPanelUrl: z
    .union([z.string().trim().url("آدرس پنل معتبر نیست (https://...)").max(500), z.literal(""), z.null()])
    .optional(),
  smsPanelApiKey: z.union([z.string().trim().max(200), z.literal(""), z.null()]).optional(),
  smsPanelSender: z.union([z.string().trim().max(32), z.literal(""), z.null()]).optional(),
});

/** پیامک آزمایشی از صفحهٔ تنظیمات — شمارهٔ گیرنده (نرمال‌سازی شماره سمت سرویس انجام می‌شود) */
export const smsTestSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(10, "شمارهٔ همراه را کامل وارد کنید")
    .max(16, "شمارهٔ همراه بیش از حد طولانی است"),
  message: z.string().trim().max(400).optional(),
});

/** یادآوری پیامکی — جایگزین کامل یادآوری‌های در صف رویداد */
export const remindersSchema = z.object({
  items: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("hours_24") }),
        z.object({ kind: z.literal("night_before"), nightHour: minute }),
        z.object({ kind: z.literal("custom_minutes"), leadMinutes: z.number().int().min(5).max(10080) }),
      ]),
    )
    .max(5),
});

// ---------------- ماموریت‌ها ----------------

export const stopInput = z.object({
  kind: z.enum(["flight", "train", "car", "meeting", "visit", "rest", "checkin"]),
  title: z.string().min(1, "عنوان را وارد کنید"),
  location: z.string().min(1).optional(),
  date: dateKey,
  startMin: minute,
  endMin: minute.optional(),
  note: z.string().max(500).optional(),
  sort: z.number().int().min(0).default(0),
});

const missionShape = {
  title: z.string().min(2, "عنوان ماموریت را وارد کنید"),
  destination: z.string().min(2, "مقصد را وارد کنید"),
  startDate: dateKey,
  endDate: dateKey,
  note: z.string(),
  companions: z.array(z.string()).optional(),
  contactFrom: minute.optional(),
  contactTo: minute.optional(),
};

export const createMissionSchema = z
  .object({ ...missionShape, stops: z.array(stopInput).optional() })
  .refine((m) => m.endDate >= m.startDate, {
    message: "تاریخ پایان نمی‌تواند پیش از شروع باشد",
    path: ["endDate"],
  });

/** ویرایش جزئی ماموریت — شامل بستن/بازکردن */
export const updateMissionSchema = z
  .object({ ...missionShape, stops: z.array(stopInput).optional(), isClosed: z.boolean() })
  .partial();

/** فیلترهای فهرست ماموریت‌ها */
export const missionListQuerySchema = z.object({
  includeClosed: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

// ---------------- تکالیف ----------------

export const docTypeEnum = z.enum(["verbal", "note", "council", "memo"]);
export const importanceEnum = z.enum(["normal", "urgent", "critical"]);
export const memoAckStatusEnum = z.enum(["not_acknowledged", "acknowledged", "declined"]);

/** یک مخاطب ابلاغیه — برای مخاطب خارجی personId خالی و نام مستقل می‌آید */
export const circularRecipientSchema = z.object({
  personId: z.string(),
  name: z.string().nullish(),
  role: z.string().nullish(),
  ackStatus: memoAckStatusEnum,
});

/** یک مرحله از اجرای مصوبه */
export const councilStepSchema = z.object({
  id: z.string().max(60),
  title: z.string().trim().min(1, "عنوان مرحله لازم است").max(200),
  done: z.boolean().default(false),
});

/** اطلاعات اختصاصی مصوبه (docType=council) */
export const councilInfoSchema = z.object({
  /** موضوع مصوبه — اگر پر شود عنوان تکلیف هم همین است؛ جدا از عنوان جلسه */
  subject: z.string().trim().max(400).optional(),
  text: z.string().trim().max(4000).default(""),
  adoptedDateKey: dateKey,
  authority: z.string().trim().max(200).default(""),
  /** ارتباط اختیاری با رویداد — ثبت مصوبه بدون رویداد ممکن است */
  meetingId: id.nullish(),
  /** نام طرح مرتبط — آزاد؛ طرح خارج از فهرست پروژه‌ها هم با تایپ آزاد ثبت می‌شود */
  planTitle: z.string().trim().max(200).optional(),
  steps: z.array(councilStepSchema).max(50).default([]),
  obstacles: z.string().trim().max(2000).nullish(),
  finalResult: z.string().trim().max(2000).nullish(),
});
/** اطلاعات اختصاصی مکاتبه (docType=note) — تاریخ‌ها در قالب dateKey شمسی */
export const corrInfoSchema = z.object({
  sender: z.string().trim().max(200).default(""),
  receiver: z.string().trim().max(200).default(""),
  corrKind: z.enum(["incoming", "outgoing", "internal"]),
  /** بدون نیاز به پاسخ، هرگز تأخیردار محسوب نمی‌شود */
  needsReply: z.boolean().default(false),
  replyNote: z.string().trim().max(1000).nullish(),
  replyDateKey: dateKey.nullish(),
});
/** اطلاعات اختصاصی ابلاغیه (docType=memo) — تاریخ‌ها در قالب dateKey شمسی */
export const circularInfoSchema = z.object({
  description: z.string().min(1),
  publishDateKey: dateKey,
  source: z.string().min(1),
  result: z.string().nullish(),
  completionDateKey: dateKey.nullish(),
  /** ابلاغیهٔ اطلاع‌رسانی (false) هرگز تأخیردار محسوب نمی‌شود */
  needsAction: z.boolean().default(true),
  /** ابلاغیه نیازمند تدوین/اجرای طرح است — طرح با مراحل (فازبندی) پیگیری می‌شود */
  planTitle: z.string().trim().max(200).optional(),
  steps: z.array(councilStepSchema).max(50).optional(),
  recipients: z.array(circularRecipientSchema).default([]),
});

/** اطلاعات اختصاصی دستور شفاهی (docType=verbal) — تاریخ در قالب dateKey شمسی */
export const verbalInfoSchema = z.object({
  issuerLabel: z.string().min(1),
  issuerPersonId: id.nullish(),
  receiverLabel: z.string().min(1),
  receiverPersonId: id.nullish(),
  registrantPersonId: id.nullish(),
  issueDateKey: dateKey,
  issueTime: minute,
  executionResult: z.string().nullish(),
  completionDateKey: dateKey.nullish(),
});
export const assignmentStatusEnum = z.enum([
  "active",
  "awaiting_ext",
  "awaiting_closure",
  "archived",
]);

const assignmentShape = {
  docType: docTypeEnum,
  letterNo: z.string(),
  regDate: dateKey,
  title: z.string().min(2, "موضوع را وارد کنید"),
  /** مجریان — چندنفره (مدیرکل‌ها + دفتر)؛ برای سازگاری با APK قدیم، mainDgId تکی هم پذیرفته می‌شود */
  mainDgId: id.nullish(),
  mainDgIds: z.array(id).max(20, "حداکثر ۲۰ مجری قابل انتخاب است").optional(),
  cc: ids,
  importance: importanceEnum,
  deadlineDate: dateKey,
  deadlineMin: minute,
  expectedAction: z.string().min(2, "شرح اقدام مورد انتظار را وارد کنید"),
  missionId: id.nullish(),
  followUpDate: dateKey.nullish(),
  followUpLabel: z.string().nullish(),
  docContext: z.string().nullish(),
  orderMin: minute.nullish(),
  /** اطلاعات اختصاصی مکاتبه — فقط برای docType=note */
  corr: corrInfoSchema.nullish(),
  /** اطلاعات اختصاصی مصوبه — فقط برای docType=council */
  council: councilInfoSchema.nullish(),
  /** اطلاعات اختصاصی ابلاغیه — فقط برای docType=memo */
  circular: circularInfoSchema.nullish(),
  /** اطلاعات اختصاصی دستور شفاهی — فقط برای docType=verbal */
  verbal: verbalInfoSchema.nullish(),
};

export const createAssignmentSchema = z
  .object({
    ...assignmentShape,
    letterNo: assignmentShape.letterNo.default("—"),
    cc: assignmentShape.cc.default([]),
    importance: assignmentShape.importance.default("normal"),
  })
  .superRefine((val, ctx) => {
    // حداقل یک مجری — از mainDgIds چندنفره یا mainDgId تکی (APK قدیم)
    const ids = val.mainDgIds ?? (val.mainDgId ? [val.mainDgId] : []);
    if (ids.length === 0) {
      ctx.addIssue({ code: "custom", path: ["mainDgIds"], message: "حداقل یک مجری انتخاب کنید" });
    }
  });

/** ثبت اقدام یک مخاطب ابلاغیه — مستقل از رؤیت */
export const recipientActionSchema = z.object({
  personId: z.string().min(1),
  actionStatus: z.enum(["pending", "done"]),
  note: z.string().trim().max(500).nullish(),
});
/** رؤیت یک مخاطب ابلاغیه — ثبت توسط فرد یا دبیرخانه */
export const circularAckSchema = z.object({
  personId: z.string().min(1),
  ackStatus: memoAckStatusEnum,
  note: z.string().nullish(),
});

/** فیلترهای فهرست تکالیف (query string) */
export const assignmentListQuerySchema = z.object({
  status: assignmentStatusEnum.optional(),
  mainDgId: id.optional(),
  missionId: id.optional(),
  docType: docTypeEnum.optional(),
  importance: importanceEnum.optional(),
  /** جست‌وجوی متنی در موضوع/شماره/شرح اقدام/آخرین اقدام/نام مجری نخست/زمینهٔ سند — روی کل مجموعهٔ مجاز */
  q: z.string().trim().max(120).optional(),
  /** بازهٔ مهلت (شمسی dateKey) — شامل هر دو سر بازه */
  from: dateKey.optional(),
  to: dateKey.optional(),
  /** واحد سازمانی — همان عنوان سازمانی مسئول اصلی (roleTitle) */
  unit: z.string().trim().max(120).optional(),
  sort: z.enum(["deadline", "created", "priority"]).optional(),
  /** فقط موارد دارای تأخیر (فعال و مهلت گذشته) */
  overdue: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  /** فقط موارد نزدیک به موعد (تا ۴۸ ساعت آینده) */
  dueSoon: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  includeArchived: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  /** صفحه‌بندی سمت سرور — فیلتر/مرتب‌سازی روی کل مجموعهٔ مجاز اعمال می‌شود، نه فقط صفحهٔ جاری */
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
  /** شمارنده‌های کلی (وضعیت/اهمیت/تأخیر/نزدیک موعد) — فقط صفحهٔ اول درخواست می‌شود */
  includeFacets: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

/** افزودن پیوست/مستند مرجع به تکلیف (لینک یا ارجاع متنی — بدون آپلود فایل) */
export const attachmentCreateSchema = z
  .object({
    kind: z.enum(["link", "reference"]).default("reference"),
    title: z.string().trim().min(2, "عنوان مستند را وارد کنید").max(160),
    url: z.string().trim().url("آدرس معتبر نیست").max(600).nullish(),
    refNo: z.string().trim().max(120).nullish(),
    note: z.string().trim().max(400).nullish(),
  })
  .refine((v) => (v.kind === "link" ? !!v.url : !!v.refNo || !!v.url), {
    message: "برای پیوست لینکی، آدرس الزامی است",
    path: ["url"],
  });

/** ثبت پیگیری روی تکلیف */
export const followUpCreateSchema = z.object({
  note: z.string().trim().min(2, "متن پیگیری را وارد کنید").max(1000),
  progress: z.number().int().min(0).max(100).nullish(),
  dueDateKey: dateKey.nullish(),
});


/** پیوند/بازکردن پیوند تکلیف به ماموریت */
export const linkMissionSchema = z.object({
  missionId: id.nullable(),
});

export const progressSchema = z.object({
  progress: z.number().int().min(0).max(100),
  lastAction: z.string().min(1, "خلاصهٔ اقدام را وارد کنید"),
});

export const extRequestSchema = z.object({
  newDate: dateKey,
  newMin: minute,
  reason: z.string().min(3, "دلیل تمدید را وارد کنید"),
});

export const resolveExtensionSchema = z.object({ approve: z.boolean() });

export const resolveClosureSchema = z.object({
  approve: z.boolean(),
  defectNote: z.string().optional(),
});

// ---------------- اعلان‌ها و تنظیمات ----------------

export const markReadSchema = z.object({ ids: ids.min(1) });

/** فیلترهای فهرست اعلان‌ها */
export const notifListQuerySchema = z.object({
  unreadOnly: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
});

/** ساخت اعلان (فقط برای نقش‌های مدیریتی) */
export const createNotifSchema = z.object({
  kind: z.enum(["reminder", "moved", "invite", "cancel", "info", "accepted", "rejected"]),
  title: z.string().min(2, "عنوان اعلان را وارد کنید"),
  body: z.string().min(1, "متن اعلان را وارد کنید"),
});

export const updateSettingsSchema = z.object({
  workDays: z.array(z.number().int().min(0).max(6)).min(1).optional(),
  workStart: minute.optional(),
  workEnd: minute.optional(),
  specialAlert: z.boolean().optional(),
  theme: z.enum(["dark", "light"]).optional(),
  autoSync: z.boolean().optional(),
  sysReminders: z.boolean().optional(),
  reminderLead: minute.optional(),
  morningDigest: z.boolean().optional(),
  digestMin: minute.optional(),
  // یادآور پیامکی خودکار پیش از رویداد — فقط دفتر می‌تواند تغییر دهد
  autoSmsReminder: z.boolean().optional(),
  autoSmsReminderLead: z.number().int().min(5, "حداقل ۵ دقیقه قبل از رویداد").max(10080, "حداکثر ۷ روز قبل از رویداد").optional(),
  // عناوین جلسات پرتکرار برای نوع سند «مصوبه» — انتخاب سریع در فرم تکلیف جدید
  councilTitles: z
    .array(z.string().trim().min(1).max(120))
    .max(100, "حداکثر ۱۰۰ عنوان جلسه قابل ثبت است")
    .optional(),
});

// ---------------- انواع استخراج‌شده ----------------

export type LoginInput = z.infer<typeof loginSchema>;
// نوع ورودی (نه خروجی) — فیلدهای دارای default برای فراخواننده اختیاری می‌مانند
export type CreateMeetingInput = z.input<typeof createMeetingSchema>;
export type UpdateMeetingInput = z.input<typeof updateMeetingSchema>;
/**
 * ویرایش تکلیف — همهٔ فیلدها اختیاری‌اند (PATCH واقعی).
 * کلاینت فرم کامل می‌فرستد، اما ثبت پاسخ یا تغییر موعد هم باید بدون ارسال کل
 * سند ممکن باشد؛ فیلدهای ارسال‌شده همان‌طور اعتبارسنجی می‌شوند.
 */
export const updateAssignmentSchema = z.object(assignmentShape).partial();
export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;
export type CreateMissionInput = z.infer<typeof createMissionSchema>;
export type UpdateMissionInput = z.infer<typeof updateMissionSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** انتشار نسخهٔ جدید اپ موبایل — از تب «تنظیمات» پنل مدیریت (مجوز settings.manage) */
export const appReleasePublishSchema = z.object({
  /** نسخهٔ جدید — semver سه‌جزئی، هم‌ارز versionName در android/app/build.gradle */
  version: z.string().trim().regex(/^\d+\.\d+\.\d+$/, "قالب نسخه: سه عدد با نقطه (مثال: 1.9.0)").max(20),
  /** حداقل نسخهٔ مجاز — نصب‌شدهٔ قدیمی‌تر از این، بلاک اجباری می‌شود */
  minVersion: z.string().trim().regex(/^\d+\.\d+\.\d+$/, "قالب نسخه: سه عدد با نقطه (مثال: 1.8.0)").max(20),
  /** لینک مستقیم دانلود APK — باید https باشد (cleartext در اپ بسته است) */
  apkUrl: z
    .string()
    .trim()
    .url("لینک معتبر وارد کنید")
    .max(500)
    .refine((u) => u.startsWith("https://"), "لینک دانلود باید https باشد"),
  /** شرح تغییرات — در کارت به‌روزرسانی نمایش داده می‌شود */
  notes: z.string().trim().max(4000).default(""),
  /** اجبار کامل: هر نسخهٔ قدیمی‌تر از نسخهٔ جدید هم بلاک می‌شود */
  force: z.boolean().default(true),
});
export type AppReleasePublishInput = z.infer<typeof appReleasePublishSchema>;

/** ویرایش طرح و مراحل (فازبندی) ابلاغیه — مجریان (مدیرکل‌ها) و دفتر روی تکلیف docType=memo */
export const memoPlanStepsSchema = z.object({
  planTitle: z.string().trim().max(200).default(""),
  steps: z.array(councilStepSchema).max(50).default([]),
});
export type MemoPlanStepsInput = z.infer<typeof memoPlanStepsSchema>;

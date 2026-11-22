// ---------------- رویدادها ----------------

import { z } from "zod";
import { dateKey, id, ids, minute, mobileString } from "./common";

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

// نوع ورودی (نه خروجی) — فیلدهای دارای default برای فراخواننده اختیاری می‌مانند
export type CreateMeetingInput = z.input<typeof createMeetingSchema>;
export type UpdateMeetingInput = z.input<typeof updateMeetingSchema>;

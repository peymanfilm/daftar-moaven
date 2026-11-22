// لایهٔ دادهٔ پنل مدیریت — تنها نقطهٔ تماس پنل با API سرور
//
// پنل عمداً از مخزن موبایل (`store.ts`) جدا است؛ همهٔ توابع از کلاینت HTTP مشترک
// (`api.ts`) استفاده می‌کنند تا کوکی نشست و قالب خطا یکسان بماند.
// تقسیم طرح (ردیف ۱۸) بر اساس منبع دیتا: locations، users، meetings، sms، templates،
// assignments، statistics، access، core — قرارداد ۱۰۵ export حفظ شده.

export type { CreateMeetingInput, UpdateMeetingInput } from "../../server/validators";
export type { MeetingGuest, MealType, ReminderInput, SmsRecipient, SmsMessage, SmsReminder, Contact, OrgUnit, MeetingTemplate } from "../types";
export * from "./locations";
export * from "./users";
export * from "./meetings";
export * from "./sms";
export * from "./templates";
export * from "./assignments";
export * from "./statistics";
export * from "./access";
export * from "./core";

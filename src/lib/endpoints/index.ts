// نقطه‌های پایانی API — تنها جایی که شکل «قرارداد سرور» به «مدل کلاینت» ترجمه می‌شود
//
// کلاینت با نام‌های خودش کار می‌کند (`dateKey`, `ccDgIds`, `owners`, `personId`) و
// این لایه آن‌ها را به نام‌های سرویس (Prisma/API) تبدیل می‌کند تا کامپوننت‌ها
// هرگز درگیر جزئیات سرور نشوند.
// تقسیم طرح (ردیف ۱۵): core + meetings + sms + users (مخاطبین/گوگل) + assignments —
// قرارداد export حفظ شده؛ بازنشر انواع مشترک هم مثل قبل از types انجام می‌شود.

export type { Contact, OrgUnit, SmsRecipient, SmsReminder, SmsMessage, MeetingTemplate } from "../types";
export * from "./core";
export * from "./meetings";
export * from "./sms";
export * from "./users";
export * from "./assignments";

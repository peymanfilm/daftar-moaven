// کاتالوگ مجوزها — بخش دامنهٔ کاری: رویدادها، تکالیف، پاسخ‌ها و درخواست تمدید.
// ترکیب نهایی کاتالوگ و توابع جست‌وجو در index.ts است.

import type { PermissionDef } from "./model";

const DIRECTOR_SEES_ONLY_OWN_TASKS = "مدیرکل فقط تکالیف اختصاص‌یافته به خودش را می‌بیند";
const DIRECTOR_ONLY_OWN_RESPONSE = "هر مدیرکل فقط پاسخ تکالیف خودش را می‌بیند";

export const MEETINGS_PERMISSIONS: PermissionDef[] = [
  {
    id: "meetings.read",
    group: "meetings",
    title: "مشاهدهٔ رویدادها",
    description: "مشاهدهٔ فهرست و جزئیات رویدادها مطابق دامنهٔ مجاز",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "RELATED" },
    domainLocked: { director: "مدیرکل فقط رویدادهای مرتبط با خودش را می‌بیند" },
  },
  {
    id: "meetings.create",
    group: "meetings",
    title: "ثبت رویداد",
    description: "ایجاد رویداد — برای معاون و مسئول دفتر: برای سازمان؛ برای مدیرکل: فقط برای خودش",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "OWN_CREATED" },
    domainLocked: { director: "مدیرکل فقط برای خودش رویداد ثبت می‌کند" },
  },
  {
    id: "meetings.update",
    group: "meetings",
    title: "ویرایش و لغو/احیای رویداد",
    description: "ویرایش رویداد، لغو و احیا — شرکت‌کننده‌بودن مجوز مدیریت نیست",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "OWN_CREATED" },
    domainLocked: { director: "مدیرکل فقط رویدادهای ساختهٔ خودش را ویرایش می‌کند" },
  },
  {
    id: "meetings.delete",
    group: "meetings",
    title: "حذف رویداد",
    description: "حذف نرم رویداد و حذف کامل (خروجی بایگانی) طبق قواعد دبیرخانه",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "OWN_CREATED" },
    domainLocked: { director: "مدیرکل فقط رویدادهای ساختهٔ خودش را حذف می‌کند" },
  },
];

export const ASSIGNMENTS_PERMISSIONS: PermissionDef[] = [
  {
    id: "assignments.read",
    group: "assignments",
    title: "مشاهدهٔ تکالیف",
    description: "مشاهدهٔ فهرست، جزئیات و جست‌وجوی تکالیف (مکاتبه، مصوبه، دستور شفاهی، ابلاغیه)",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: DIRECTOR_SEES_ONLY_OWN_TASKS },
  },
  {
    id: "assignments.create",
    group: "assignments",
    title: "ایجاد تکلیف",
    description: "ایجاد تکلیف جدید — هر نوع تکلیف مجوز جدا ندارد",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "assignments.issue",
    group: "assignments",
    title: "ابلاغ تکلیف",
    description: "تعیین مجری/دریافت‌کننده و ابلاغ به مدیران کل",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "assignments.update",
    group: "assignments",
    title: "ویرایش تکلیف",
    description: "ویرایش اطلاعات مدیریتی تکلیف (مهلت، مجری، دریافت‌کنندگان) و اقدام‌های دبیرخانه",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "assignments.delete",
    group: "assignments",
    title: "حذف تکلیف",
    description: "حذف تکلیف (حذف سخت طبق schema فعلی)",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
];

export const RESPONSES_PERMISSIONS: PermissionDef[] = [
  {
    id: "responses.read",
    group: "responses",
    title: "مشاهدهٔ پاسخ‌ها",
    description: "مشاهدهٔ پاسخ/پیشرفت تکالیف — در مدل فعلی پاسخ تک‌رکوردی است؛ پاسخ مستقل هر مدیرکل هنوز پیاده‌سازی نشده است",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: DIRECTOR_ONLY_OWN_RESPONSE },
  },
  {
    id: "responses.create",
    group: "responses",
    title: "ثبت پاسخ/پیشرفت",
    description: "ثبت پیشرفت و آخرین اقدام روی تکلیف — برای دفتر از طرف مجری نیز",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: "ثبت پاسخ فقط برای تکلیفِ اختصاص‌یافته به خودش" },
  },
  {
    id: "responses.update",
    group: "responses",
    title: "ویرایش پاسخ",
    description: "ویرایش پاسخ/پیشرفت ثبت‌شده — برای دفتر از طرف مجری نیز",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: DIRECTOR_ONLY_OWN_RESPONSE },
  },
  {
    id: "responses.delete",
    group: "responses",
    title: "حذف پاسخ",
    description: "حذف پاسخ/پیشرفت ثبت‌شده — برای دفتر از طرف مجری نیز",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: DIRECTOR_ONLY_OWN_RESPONSE },
  },
];

export const EXTENSIONS_PERMISSIONS: PermissionDef[] = [
  {
    id: "extensions.read",
    group: "extensions",
    title: "مشاهدهٔ درخواست‌های تمدید",
    description: "مشاهدهٔ درخواست تمدید مهلت تکالیف",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: "مدیرکل فقط درخواست تمدید تکالیف خودش را می‌بیند" },
  },
  {
    id: "extensions.request",
    group: "extensions",
    title: "ثبت درخواست تمدید",
    description: "ثبت درخواست تمدید با تاریخ پیشنهادی و دلیل — برای دفتر از طرف مجری نیز",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "ASSIGNED" },
    domainLocked: { director: "درخواست تمدید فقط برای تکلیف اختصاص‌یافته به خودش" },
  },
  {
    id: "extensions.approve",
    group: "extensions",
    title: "تأیید تمدید",
    description: "تصمیم دربارهٔ درخواست تمدید — تأیید",
    defaults: ["boss"],
    domain: { boss: "ALL" },
  },
  {
    id: "extensions.reject",
    group: "extensions",
    title: "رد تمدید",
    description: "تصمیم دربارهٔ درخواست تمدید — رد",
    defaults: ["boss"],
    domain: { boss: "ALL" },
  },
];

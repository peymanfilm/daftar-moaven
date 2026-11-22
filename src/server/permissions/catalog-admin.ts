// کاتالوگ مجوزها — بخش مدیریتی: کاربران، تنظیمات، آمار اداره‌ها، ماموریت‌ها و کنترل دسترسی.
// ترکیب نهایی کاتالوگ و توابع جست‌وجو در index.ts است.

import type { PermissionDef } from "./model";

const CONSOLE_PROTECTION = "حفاظت سامانه: امکان مدیریت دسترسی نباید از بین برود";

export const USERS_SETTINGS_PERMISSIONS: PermissionDef[] = [
  {
    id: "users.manage",
    group: "users",
    title: "مدیریت کاربران",
    description: "ایجاد، ویرایش و غیرفعال‌سازی حساب کاربران — تغییر نقش از این مجوز نیست و فقط با «تخصیص نقش» انجام می‌شود",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "contacts.read",
    group: "settings",
    title: "مشاهدهٔ مخاطبین سازمانی",
    description: "مشاهدهٔ دفترچهٔ مخاطبین سازمانی و مهمان‌های رویدادها",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "contacts.write",
    group: "settings",
    title: "مدیریت مخاطبین سازمانی",
    description: "ایجاد، ویرایش و حذف مخاطبین سازمانی",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "settings.manage",
    group: "settings",
    title: "مدیریت تنظیمات و ابزارهای سازمانی",
    description: "تنظیمات سامانه، پیامک و دروازهٔ پیامک، مکان‌ها، واحدهای سازمانی، درون‌ریزی مخاطبین و اعلان‌های سازمانی",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
];

export const STATS_MISSIONS_PERMISSIONS: PermissionDef[] = [
  // این دو مجوز فقط «دروازهٔ دیده‌شدن بخش» هستند. کنترل واقعیِ اینکه کاربر
  // به آمار کدام اداره دسترسی دارد در سرور با تخصیص StatisticsGrant اعمال
  // می‌شود (deny-by-default) — نگاه کنید به src/server/services/statistics-access.ts
  // دلیل وجودشان: مدیرکل باید بدون داشتن مجوز مدیریت دسترسی
  // (access.users.set_permissions که مخصوص معاون است) مسیر ثبت آمار
  // ادارهٔ خودش را داشته باشد.
  {
    id: "statistics.read",
    group: "statistics",
    title: "مشاهدهٔ آمار اداره‌ها",
    description: "مشاهدهٔ داشبورد، جزئیات، تاریخچه و مقایسهٔ آمار اداره‌هایی که به کاربر تخصیص داده شده است",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "statistics.write",
    group: "statistics",
    title: "ثبت و اصلاح آمار اداره‌ها",
    description: "ثبت گزارش جدید و اصلاح نسخه‌های قبلی آمار — فقط برای اداره‌هایی که تخصیص نوشتنی دارند",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL" },
  },
  {
    id: "missions.write",
    group: "missions",
    title: "مدیریت ماموریت‌ها",
    description: "ایجاد و ویرایش ماموریت و برنامهٔ سفر — دفتر یا همسفرِ همان ماموریت",
    defaults: ["boss", "secretary", "director"],
    domain: { boss: "ALL", secretary: "ALL", director: "RELATED" },
    domainLocked: { director: "مدیرکل فقط به‌عنوان همسفرِ ماموریت خودش" },
  },
];

export const ACCESS_PERMISSIONS: PermissionDef[] = [
  {
    id: "access.users.read",
    group: "access",
    title: "فهرست مدیریتی کاربران و نقش‌ها",
    description: "مشاهدهٔ نقش همهٔ کاربران، آخرین تغییر نقش‌ها و اوررایدهای مجوز",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: CONSOLE_PROTECTION },
  },
  {
    id: "access.users.assign_role",
    group: "access",
    title: "تخصیص نقش کاربران",
    description: "تغییر نقش کاربران — با ثبت دلیل و تاریخچه؛ تغییر نقش، نشست‌های کاربر هدف را باطل می‌کند",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: CONSOLE_PROTECTION },
  },
  {
    id: "access.users.set_permissions",
    group: "access",
    title: "تنظیم مجوزهای کاربر خاص",
    description: "اعطا یا سلب مجوز برای یک کاربر مشخص (اورراید روی مجوز نقش) — با ثبت دلیل و ابطال نشست‌های او",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: CONSOLE_PROTECTION },
  },
  {
    id: "access.roles.read",
    group: "access",
    title: "مشاهدهٔ ماتریس نقش‌ها و مجوزها",
    description: "مشاهدهٔ مجوزهای هر نقش، دامنه‌ها و وضعیت حفاظت‌ها",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: CONSOLE_PROTECTION },
  },
  {
    id: "access.roles.update_permissions",
    group: "access",
    title: "ویرایش مجوزهای نقش‌ها",
    description: "اعطا یا سلب هر مجوز برای هر نقش — با ثبت دلیل؛ حفاظت کنسول معاون خاموش‌نشدنی است",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: CONSOLE_PROTECTION },
  },
  {
    id: "access.audit.read",
    group: "access",
    title: "مشاهدهٔ تاریخچهٔ تغییرات دسترسی",
    description: "تاریخچهٔ تغییر نقش و مجوز — فقط‌خواندنی",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: "حفاظت پاسخ‌گویی: تاریخچهٔ دسترسی همیشه برای معاون باز است" },
  },
];

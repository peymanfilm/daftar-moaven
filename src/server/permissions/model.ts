// مدل پایهٔ مجوزها: نقش‌ها، دامنه‌های داده، گروه‌ها و قالب تعریف مجوز.
// کاتالوگ خود در catalog-core.ts / catalog-admin.ts و ترکیب نهایی در index.ts است.

/** نقش‌های پایهٔ فعال سامانه — «معاون/رئیس» یک نقش است (boss) */
export const BASE_ROLES = ["boss", "secretary", "director"] as const;
export type BaseRole = (typeof BASE_ROLES)[number];

export function isBaseRole(role: string): role is BaseRole {
  return (BASE_ROLES as readonly string[]).includes(role);
}

export const ROLE_LABEL: Record<BaseRole, string> = {
  boss: "معاون (رئیس)",
  secretary: "مسئول دفتر",
  director: "مدیرکل",
};

export type AccessDomain = "ALL" | "OWN_CREATED" | "ASSIGNED" | "RELATED";

export const DOMAIN_LABEL: Record<AccessDomain, string> = {
  ALL: "همهٔ رکوردهای مجاز سامانه",
  OWN_CREATED: "فقط رکوردهای ساختهٔ خود کاربر",
  ASSIGNED: "فقط رکوردهای اختصاص‌یافته به خود کاربر (مجری/رونوشت/مخاطب)",
  RELATED: "فقط رکوردهای مرتبط با کاربر (سازنده/گرداننده/دعوت‌شده/مخاطب)",
};

export type PermissionGroup =
  | "meetings"
  | "assignments"
  | "responses"
  | "extensions"
  | "users"
  | "settings"
  | "missions"
  | "statistics"
  | "access";

export const PERMISSION_GROUP_LABEL: Record<PermissionGroup, string> = {
  meetings: "رویدادها",
  assignments: "تکالیف",
  responses: "پاسخ‌ها و پیشرفت",
  extensions: "درخواست تمدید",
  users: "کاربران",
  settings: "تنظیمات و ابزارهای سازمانی",
  missions: "ماموریت‌ها",
  statistics: "آمار اداره‌ها",
  access: "کنترل دسترسی",
};

export interface PermissionDef {
  /** شناسهٔ فنی پایدار — هرگز تغییر نمی‌کند */
  id: string;
  group: PermissionGroup;
  title: string;
  description: string;
  /** پیش‌فرض راه‌اندازی — مبنای seed مهاجرت و نبودِ ردیف در دیتابیس */
  defaults: readonly BaseRole[];
  /** سقف دامنهٔ داده به‌ازای هر نقش */
  domain: Partial<Record<BaseRole, AccessDomain>>;
  /** دامنه ثابت است (قابل گسترش نیست) — نقش → دلیل فارسی */
  domainLocked?: Partial<Record<BaseRole, string>>;
  /** قفل‌روشن — هرگز قابل خاموش‌کردن نیست (حفاظت مدیریتی)؛ نقش → دلیل فارسی */
  lockedOn?: Partial<Record<BaseRole, string>>;
}

// ============================================================================
// کاتالوگ مجوزها — تک‌منبع سقف اختیارات مصوب (کد)
//
// سه لایه تفکیک می‌شوند:
//   ۱) این کاتالوگ: شناسهٔ پایدار مجوز + سقف مصوب هر نقش + قفل‌ها (در کد، قابل دورزدن نیست)
//   ۲) جدول role_permissions در دیتابیس: فقط «روشن/خاموش» مجوزهای غیرقفل
//   ۳) قواعد مالکیت/رابطهٔ رکورد: src/server/scope.ts — مجوز نقش جایگزین آن نمی‌شود
//
// قفل‌ها:
//   • lockedOff — سقف اختیارات: این مجوز برای این نقش هرگز قابل فعال‌سازی نیست (پنل و API)
//   • lockedOn  — حفاظت مدیریتی: این مجوز برای این نقش هرگز قابل خاموش‌کردن نیست
//   • domainLocked — دامنهٔ داده ثابت است؛ پنل فقط می‌تواند مجوز را خاموش/روشن کند، نه دامنه را عوض کند
//
// اصل deny-by-default: نقش یا مجوز ناشناخته → بدون دسترسی. نقش expert (خوابیده) صفر مجوز دارد.
// ============================================================================

import type { UserRole } from "@prisma/client";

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
  | "access";

export const PERMISSION_GROUP_LABEL: Record<PermissionGroup, string> = {
  meetings: "رویدادها",
  assignments: "تکالیف",
  responses: "پاسخ‌ها و پیشرفت",
  extensions: "درخواست تمدید",
  users: "کاربران",
  settings: "تنظیمات و ابزارهای سازمانی",
  missions: "ماموریت‌ها",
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
  /** قفل‌خاموش — هرگز قابل فعال‌سازی نیست؛ نقش → دلیل فارسی */
  lockedOff?: Partial<Record<BaseRole, string>>;
  /** قفل‌روشن — هرگز قابل خاموش‌کردن نیست (حفاظت مدیریتی)؛ نقش → دلیل فارسی */
  lockedOn?: Partial<Record<BaseRole, string>>;
}

const ONLY_BOSS_CAN_MANAGE_ACCESS = "مدیریت دسترسی فقط با معاون است";
const DIRECTOR_CANNOT_MANAGE_TASKS = "ایجاد و مدیریت تکلیف فقط معاون و مسئول دفتر است";
const DIRECTOR_SEES_ONLY_OWN_TASKS = "مدیرکل فقط تکالیف اختصاص‌یافته به خودش را می‌بیند";
const DIRECTOR_ONLY_OWN_RESPONSE = "هر مدیرکل فقط پاسخ تکالیف خودش را می‌بیند";
const EXTENSION_DECISION_IS_BOSSES = "تصمیم تمدید منحصراً با معاون است";

export const PERMISSIONS: PermissionDef[] = [
  // ─── رویدادها ───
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

  // ─── تکالیف ───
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
    lockedOff: { director: DIRECTOR_CANNOT_MANAGE_TASKS },
  },
  {
    id: "assignments.issue",
    group: "assignments",
    title: "ابلاغ تکلیف",
    description: "تعیین مجری/دریافت‌کننده و ابلاغ به مدیران کل",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: DIRECTOR_CANNOT_MANAGE_TASKS },
  },
  {
    id: "assignments.update",
    group: "assignments",
    title: "ویرایش تکلیف",
    description: "ویرایش اطلاعات مدیریتی تکلیف (مهلت، مجری، دریافت‌کنندگان) و اقدام‌های دبیرخانه",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: "مدیرکل حق ویرایش اصل تکلیف را ندارد" },
  },
  {
    id: "assignments.delete",
    group: "assignments",
    title: "حذف تکلیف",
    description: "حذف تکلیف (حذف سخت طبق schema فعلی)",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: DIRECTOR_CANNOT_MANAGE_TASKS },
  },

  // ─── پاسخ‌ها و پیشرفت ───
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

  // ─── درخواست تمدید ───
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
    lockedOff: { secretary: EXTENSION_DECISION_IS_BOSSES, director: EXTENSION_DECISION_IS_BOSSES },
  },
  {
    id: "extensions.reject",
    group: "extensions",
    title: "رد تمدید",
    description: "تصمیم دربارهٔ درخواست تمدید — رد",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOff: { secretary: EXTENSION_DECISION_IS_BOSSES, director: EXTENSION_DECISION_IS_BOSSES },
  },

  // ─── کاربران و ابزارهای دفتر ───
  {
    id: "users.manage",
    group: "users",
    title: "مدیریت کاربران",
    description: "ایجاد، ویرایش و غیرفعال‌سازی حساب کاربران — تغییر نقش از این مجوز نیست و فقط با «تخصیص نقش» انجام می‌شود",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: "مدیریت کاربران فقط معاون و مسئول دفتر است" },
  },
  {
    id: "contacts.read",
    group: "settings",
    title: "مشاهدهٔ مخاطبین سازمانی",
    description: "مشاهدهٔ دفترچهٔ مخاطبین سازمانی و مهمان‌های رویدادها",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: "دفترچهٔ مخاطبین ابزار دفتر است" },
  },
  {
    id: "contacts.write",
    group: "settings",
    title: "مدیریت مخاطبین سازمانی",
    description: "ایجاد، ویرایش و حذف مخاطبین سازمانی",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: "دفترچهٔ مخاطبین ابزار دفتر است" },
  },
  {
    id: "settings.manage",
    group: "settings",
    title: "مدیریت تنظیمات و ابزارهای سازمانی",
    description: "تنظیمات سامانه، پیامک و دروازهٔ پیامک، مکان‌ها، واحدهای سازمانی، درون‌ریزی مخاطبین و اعلان‌های سازمانی",
    defaults: ["boss", "secretary"],
    domain: { boss: "ALL", secretary: "ALL" },
    lockedOff: { director: "تنظیمات برای غیر-دفتر فقط‌خواندنی است" },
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

  // ─── کنترل دسترسی ───
  {
    id: "access.users.read",
    group: "access",
    title: "فهرست مدیریتی کاربران و نقش‌ها",
    description: "مشاهدهٔ نقش همهٔ کاربران و آخرین تغییر نقش‌ها",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOff: { secretary: ONLY_BOSS_CAN_MANAGE_ACCESS, director: ONLY_BOSS_CAN_MANAGE_ACCESS },
  },
  {
    id: "access.users.assign_role",
    group: "access",
    title: "تخصیص نقش کاربران",
    description: "تغییر نقش کاربران — با ثبت دلیل و تاریخچه؛ تغییر نقش، نشست‌های کاربر هدف را باطل می‌کند",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: "حفاظت سامانه: امکان مدیریت دسترسی نباید از بین برود" },
    lockedOff: { secretary: ONLY_BOSS_CAN_MANAGE_ACCESS, director: ONLY_BOSS_CAN_MANAGE_ACCESS },
  },
  {
    id: "access.roles.read",
    group: "access",
    title: "مشاهدهٔ ماتریس نقش‌ها و مجوزها",
    description: "مشاهدهٔ مجوزهای هر نقش، دامنه‌ها و وضعیت قفل‌ها",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: "حفاظت سامانه: امکان مدیریت دسترسی نباید از بین برود" },
    lockedOff: { secretary: ONLY_BOSS_CAN_MANAGE_ACCESS, director: ONLY_BOSS_CAN_MANAGE_ACCESS },
  },
  {
    id: "access.roles.update_permissions",
    group: "access",
    title: "ویرایش مجوزهای نقش‌ها",
    description: "محدودسازی یا بازفعال‌سازی مجوزهای غیرقفل — سقف اختیارات مصوب قابل افزایش نیست",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: "حفاظت سامانه: امکان مدیریت دسترسی نباید از بین برود" },
    lockedOff: { secretary: ONLY_BOSS_CAN_MANAGE_ACCESS, director: ONLY_BOSS_CAN_MANAGE_ACCESS },
  },
  {
    id: "access.audit.read",
    group: "access",
    title: "مشاهدهٔ تاریخچهٔ تغییرات دسترسی",
    description: "تاریخچهٔ تغییر نقش و مجوز — فقط‌خواندنی",
    defaults: ["boss"],
    domain: { boss: "ALL" },
    lockedOn: { boss: "حفاظت پاسخ‌گویی: تاریخچهٔ دسترسی همیشه برای معاون باز است" },
    lockedOff: { secretary: ONLY_BOSS_CAN_MANAGE_ACCESS, director: ONLY_BOSS_CAN_MANAGE_ACCESS },
  },
];

export function getPermission(id: string): PermissionDef | undefined {
  return PERMISSIONS.find((p) => p.id === id);
}

export type PermissionStateKind = "on" | "off" | "locked_on" | "locked_off";

export interface PermissionStateInfo {
  kind: PermissionStateKind;
  /** مؤثر برای ارزیابی — قفل‌ها همیشه بر جدول مقدم‌اند */
  effective: boolean;
  domain: AccessDomain | null;
  domainLockedReason?: string;
  reason?: string;
}

/**
 * وضعیت یک مجوز برای یک نقش:
 *   • rowEnabled: مقدار جدول دیتابیس (undefined = نبود ردیف → پیش‌فرض کاتالوگ)
 *   • قفل‌ها همیشه از کاتالوگ اعمال می‌شوند؛ جدول هرگز قفل را باز نمی‌کند
 */
export function permissionState(role: BaseRole, def: PermissionDef, rowEnabled?: boolean): PermissionStateInfo {
  const domain = def.domain[role] ?? null;
  const domainLockedReason = def.domainLocked?.[role];
  const offReason = def.lockedOff?.[role];
  if (offReason) return { kind: "locked_off", effective: false, domain, domainLockedReason, reason: offReason };
  if (def.lockedOn?.[role]) {
    return { kind: "locked_on", effective: true, domain, domainLockedReason, reason: def.lockedOn[role] };
  }
  const enabled = rowEnabled ?? def.defaults.includes(role);
  return { kind: enabled ? "on" : "off", effective: enabled, domain, domainLockedReason };
}

/** قابلیت‌های پیاده‌سازی‌نشده — هرگز به‌عنوان قابلیت فعال معرفی نمی‌شوند */
export const PENDING_CAPABILITIES: readonly string[] = [
  "پاسخ مستقل به‌ازای هر مدیرکل در تکلیف مشترک هنوز پیاده‌سازی نشده است (پاسخ فعلاً تک‌رکوردی است و برای غیر-مجری ماسک می‌شود).",
  "گردش‌کار کامل تمدید با وضعیت «در انتظار تأیید» هنوز پیاده‌سازی نشده است؛ تصمیم تمدید مستقیماً اعمال می‌شود.",
  "منوهای داینامیک کامل در مرحلهٔ بعد تکمیل می‌شود؛ فعلاً کنترل واقعی در سرور است.",
];

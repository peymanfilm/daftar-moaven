// ============================================================================
// رجیستری مرکزی آیتم‌های منو — تک‌منبع تعریف ناوبری وب و موبایل
//
// قواعد این رجیستری:
//   • هر آیتم شناسهٔ پایدار، عنوان فارسی، مسیر داخلی معتبر (وب/موبایل)، آیکون
//     شناخته‌شده، ترتیب، گروه (نقش والد)، مجوزهای لازم و نحوهٔ ترکیب دارد.
//   • «آماده‌بودن» قابلیت صریح است (status) — آیتم pending هرگز نمایش داده نمی‌شود.
//   • آیتم‌های پایهٔ همهٔ کاربران احرازشده (خانه، حساب من، دسترسی‌های من) با base
//     صریح تعریف شده‌اند؛ «بدون مجوز تعریف‌شده» به معنی عمومی‌بودن نیست — فقط
//     baseها عمومی‌اند.
//   • تصمیم نمایش فقط از مجوزهای مؤثر کاربر (خروجی /api/auth/me از دیتابیس)
//     گرفته می‌شود؛ هیچ آرایهٔ جدا برای هر نقش وجود ندارد و شرط role === "..."
//     در تصمیم منو مجاز نیست.
//   • وجود آیتم منو = مجوز عمل نیست؛ دامنهٔ داده و رابطهٔ رکورد در سرور اعمال
//     می‌شود (allowed_actions فقط برای UI است).
//   • fail-closed: اگر فهرست مجوزها در دسترس نباشد، فقط آیتم‌های base دیده می‌شود.
// ============================================================================

export type MenuGroup = "ops" | "org" | "sys";
export type MenuPlatform = "web" | "mobile";
export type PermissionMode = "all" | "any";

export interface MenuItemDef {
  id: string;
  title: string;
  /** کلید آیکون شناخته‌شده — مصرف‌کننده به lucide نگاشت می‌کند */
  icon: string;
  order: number;
  group: MenuGroup;
  /** والد — گروه‌بندی ثابت و قابل‌پیش‌بینی (زیرمنو در صورت نیاز با همین فیلد) */
  parent?: string;
  /** همهٔ کاربران احرازشده — بدون نیاز به مجوز (صفحات پایه) */
  base?: boolean;
  /** قابلیت پیاده‌سازی‌شده؟ — فقط ready نمایش داده می‌شود */
  status: "ready" | "pending";
  /** مجوزهای لازم — خالی/ناموجود فقط برای base */
  permissions?: string[];
  mode?: PermissionMode;
  /** وب: کلید تب AdminShell یا عملیات خاص (بدون صفحه مستقل) */
  web?: { tab?: string; action?: "my-access" | "profile" };
  /** موبایل: کلید صفحهٔ پوسته */
  mobile?: { screen?: string };
  /** اگر semantics موبایل فرق دارد (مثلاً اعلان‌ها در موبایل «خود کاربر» است) */
  mobileBase?: boolean;
  mobilePermissions?: string[];
  mobileMode?: PermissionMode;
}

export const MENU_ITEMS: readonly MenuItemDef[] = [
  // ─── عملیات ───
  {
    id: "home",
    title: "صفحه اصلی",
    icon: "house",
    order: 10,
    group: "ops",
    base: true,
    status: "ready",
    web: { tab: "home" },
    mobile: { screen: "home" },
  },
  {
    id: "dashboard",
    title: "داشبورد",
    icon: "dashboard",
    order: 20,
    group: "ops",
    status: "ready",
    permissions: ["meetings.read", "assignments.read"],
    mode: "any",
    web: { tab: "dashboard" },
    mobile: { screen: "overview" },
  },
  {
    id: "meetings",
    title: "رویدادها",
    icon: "meetings",
    order: 30,
    group: "ops",
    status: "ready",
    permissions: ["meetings.read"],
    web: { tab: "meetings" },
    mobile: { screen: "meetings" },
  },
  {
    id: "calendar",
    title: "تقویم",
    icon: "calendar",
    order: 40,
    group: "ops",
    status: "ready",
    permissions: ["meetings.read"],
    web: { tab: "calendar" },
    // موبایل صفحهٔ تقویم جدا ندارد (داشبورد/overview پوشش می‌دهد)
  },
  {
    id: "assignments",
    title: "تکالیف",
    icon: "assignments",
    order: 50,
    group: "ops",
    status: "ready",
    permissions: ["assignments.read"],
    web: { tab: "assignments" },
    mobile: { screen: "assignments" },
  },
  {
    id: "followups",
    title: "پیگیری‌ها",
    icon: "followups",
    order: 60,
    group: "ops",
    status: "ready",
    permissions: ["assignments.read"],
    web: { tab: "followups" },
    mobile: { screen: "followups" },
  },
  {
    id: "missions",
    title: "ماموریت‌ها",
    icon: "missions",
    order: 70,
    group: "ops",
    status: "ready",
    permissions: ["missions.write"],
    web: { tab: "missions" },
    mobile: { screen: "missions" },
  },
  {
    id: "reports",
    title: "گزارش‌ها",
    icon: "reports",
    order: 75,
    group: "ops",
    status: "ready",
    permissions: ["meetings.read", "assignments.read"],
    mode: "all",
    web: { tab: "reports" },
  },

  // ─── سازمان ───
  {
    id: "users",
    title: "کاربران",
    icon: "users",
    order: 80,
    group: "org",
    status: "ready",
    permissions: ["users.manage"],
    web: { tab: "users" },
  },
  {
    id: "contacts",
    title: "مخاطبین",
    icon: "contacts",
    order: 90,
    group: "org",
    status: "ready",
    permissions: ["contacts.read"],
    web: { tab: "contacts" },
  },
  {
    id: "locations",
    title: "مکان‌ها و اتاق‌ها",
    icon: "locations",
    order: 100,
    group: "org",
    status: "ready",
    permissions: ["settings.manage"],
    web: { tab: "locations" },
  },
  {
    // آمار اداره‌های کل — ثبت و مشاهده در وب و موبایل.
    // کنترل اینکه کاربر به آمار «کدام» اداره دسترسی دارد در سرور با
    // StatisticsGrant اعمال می‌شود؛ این مجوز فقط دروازهٔ دیده‌شدن بخش است
    // تا مدیرکل بدون مجوز مدیریت دسترسی هم مسیر ثبت آمار ادارهٔ خودش را
    // داشته باشد.
    id: "statistics",
    title: "آمار اداره‌ها",
    icon: "statistics",
    order: 105,
    group: "org",
    status: "ready",
    permissions: ["statistics.read", "statistics.write"],
    mode: "any",
    web: { tab: "statistics" },
    // موبایل: بخش «آمار و شاخص‌های اداره‌ها» در صفحهٔ تنظیمات باز می‌شود
    // (ناوبری پایین ثابت و ۶ تبی است و بدون تأیید مالک تغییر نمی‌کند).
  },

  // ─── سامانه ───
  {
    id: "notifications",
    title: "اعلان‌ها",
    icon: "notifications",
    order: 110,
    group: "sys",
    status: "ready",
    // وب: نویسندگی اعلان سازمانی — مجوز دفتر؛ موبایل: اعلان‌های خود کاربر (پایه)
    permissions: ["settings.manage"],
    mobileBase: true,
    web: { tab: "notifications" },
    mobile: { screen: "notifications" },
  },
  {
    id: "settings",
    title: "تنظیمات سازمانی",
    icon: "settings",
    order: 120,
    group: "sys",
    status: "ready",
    permissions: ["settings.manage"],
    web: { tab: "settings" },
  },
  {
    id: "access",
    title: "کنترل دسترسی",
    icon: "access",
    order: 130,
    group: "sys",
    status: "ready",
    permissions: ["access.users.read", "access.roles.read", "access.audit.read"],
    mode: "any",
    web: { tab: "access" },
  },

  // ─── صفحات پایهٔ کاربران احرازشده — صریح و بدون مجوز ───
  {
    id: "profile",
    title: "حساب من",
    icon: "settings",
    order: 140,
    group: "sys",
    base: true,
    status: "ready",
    web: { action: "profile" },
    mobile: { screen: "settings" },
  },
  {
    id: "my-access",
    title: "دسترسی‌های من",
    icon: "my-access",
    order: 150,
    group: "sys",
    base: true,
    status: "ready",
    web: { action: "my-access" },
    // موبایل: بخش «دسترسی‌ها» در صفحهٔ تنظیمات (ناوبری ثابت طبق AGENTS.md)
  },
];

export const MENU_GROUP_LABEL: Record<MenuGroup, string> = {
  ops: "عملیات",
  org: "سازمان",
  sys: "سامانه",
};

// ─────────────────────── ارزیابی مجوز (خالص و مشترک) ───────────────────────

export function hasPerm(perms: string[] | null | undefined, id: string): boolean {
  return Array.isArray(perms) && perms.includes(id);
}

export function hasAnyPerm(perms: string[] | null | undefined, ids: readonly string[]): boolean {
  if (!Array.isArray(perms)) return false;
  return ids.some((id) => perms.includes(id));
}

export function hasAllPerms(perms: string[] | null | undefined, ids: readonly string[]): boolean {
  if (!Array.isArray(perms)) return false;
  return ids.every((id) => perms.includes(id));
}

function itemPermissions(item: MenuItemDef, platform: MenuPlatform): string[] {
  if (platform === "mobile") {
    if (item.mobilePermissions) return item.mobilePermissions;
    return item.permissions ?? [];
  }
  return item.permissions ?? [];
}

function itemMode(item: MenuItemDef, platform: MenuPlatform): PermissionMode {
  if (platform === "mobile") return item.mobileMode ?? item.mode ?? "all";
  return item.mode ?? "all";
}

/** آیا آیتم برای این مجوزها قابل نمایش است؟ — fail-closed: مجوز نامعلوم → فقط base */
export function menuItemAllowed(item: MenuItemDef, perms: string[] | null | undefined, platform: MenuPlatform): boolean {
  if (item.status !== "ready") return false;
  if (platform === "mobile" && item.mobileBase) return true;
  if (item.base) return true;
  const perms_ = itemPermissions(item, platform);
  if (perms_.length === 0) return false; // بدون مجوز تعریف‌شده → عمومی نمی‌شود
  const mode = itemMode(item, platform);
  return mode === "any" ? hasAnyPerm(perms, perms_) : hasAllPerms(perms, perms_);
}

/** آیتم‌های قابل نمایش برای یک پلتفرم — مرتب‌شده با ترتیب ثابت رجیستری */
export function visibleMenuItems(
  perms: string[] | null | undefined,
  platform: MenuPlatform,
): MenuItemDef[] {
  return MENU_ITEMS.filter((item) => menuItemAllowed(item, perms, platform)).sort(
    (a, b) => a.order - b.order,
  );
}

/** آیتم با شناسه */
export function menuItemById(id: string): MenuItemDef | undefined {
  return MENU_ITEMS.find((i) => i.id === id);
}

/** مجوزهای ورود به پنل وب — کاربر با حداقل یک آیتم غیر-baseِ وب وارد پنل می‌شود */
export const PANEL_PERMISSIONS: readonly string[] = [
  ...new Set(MENU_ITEMS.filter((i) => !i.base && i.web).flatMap((i) => i.permissions ?? [])),
];

/** آیا این کاربر به پنل وب می‌آید؟ (جایگزین نقش‌محور قدیمی shouldEnterAdminPanel) */
export function canEnterAdminPanel(perms: string[] | null | undefined): boolean {
  return hasAnyPerm(perms, PANEL_PERMISSIONS);
}

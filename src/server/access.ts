// ============================================================================
// سیاست مرکزی دسترسی — ارزیابی مجوز عمل با کش نسخه‌دار از دیتابیس
//
// مجوزها از سه لایه ترکیب می‌شوند:
//   ۱) کاتالوگ کد (permissions.ts): حفاظت کنسول معاون (lockedOn) + دامنه‌های مصوب
//   ۲) جدول role_permissions: روشن/خاموش هر مجوز برای هر نقش
//   ۳) جدول user_permission_overrides: اورراید مجوز برای کاربر خاص — مقدم بر نقش
// و هیچ داده‌ای از کلاینت در ارزیابی نقش ندارد.
//
// قاعدهٔ fallback دامنه: اگر کاتالوگ برای نقشی دامنه‌ای تعریف نکرده باشد،
// فعال‌شدن مجوز (از جدول نقش یا اورراید) دامنهٔ کامل (ALL) می‌گیرد.
//
// قاعدهٔ ترکیب: مجوز، جایگزین بررسی مالکیت/رابطهٔ رکورد در دامنه‌های تعریف‌شده
// نیست — قواعد مالکیت و دامنهٔ داده در scope.ts و سرویس‌ها هم‌زمان برقرار می‌مانند.
//
// ابطال کش: هر تغییر نقش/مجوز/اورراید، AccessState.version را بالا می‌برد؛
// اسنپ‌شات درون‌فرایندی با TTL کوتاه + مقایسهٔ نسخه، در درخواست بعدی تازه می‌شود.
// ============================================================================

import { prisma } from "@/lib/db";
import { ApiError } from "./http";
import {
  DOMAIN_LABEL,
  PERMISSIONS,
  getPermission,
  isBaseRole,
  type AccessDomain,
  type BaseRole,
  type PermissionDef,
} from "./permissions";
import { canManageMeetingRecord, isMeetingInvitee, isExecutorOf, isOffice } from "./scope";

interface Snapshot {
  version: number;
  loadedAt: number;
  /** کلید `${role}:${permissionId}` → فعال؟ (مجوز نقش؛ حفاظت کنسول در canRole اعمال می‌شود) */
  grants: Map<string, boolean>;
  /** کلید `${userId}:${permissionId}` → اورراید کاربر خاص — بر مجوز نقش مقدم است */
  overrides: Map<string, boolean>;
}

let snapshot: Snapshot | null = null;
const SNAPSHOT_TTL_MS = 30_000;

async function readVersion(): Promise<number> {
  const st = await prisma.accessState.findUnique({ where: { id: "singleton" } });
  return st?.version ?? 0;
}

async function getSnapshot(): Promise<Snapshot> {
  const now = Date.now();
  if (snapshot && now - snapshot.loadedAt < SNAPSHOT_TTL_MS) return snapshot;
  const version = await readVersion();
  if (snapshot && snapshot.version === version) {
    snapshot.loadedAt = now;
    return snapshot;
  }
  const rows = await prisma.rolePermission.findMany({
    select: { role: true, permissionId: true, enabled: true },
  });
  const overrides = await prisma.userPermissionOverride.findMany({
    select: { userId: true, permissionId: true, enabled: true },
  });
  const grants = new Map<string, boolean>();
  for (const role of ["boss", "secretary", "director"] as const) {
    for (const def of PERMISSIONS) {
      // حفاظت کنسول در canRole از کاتالوگ اعمال می‌شود و در کش نقش نمی‌آید
      if (def.lockedOn?.[role]) continue;
      const row = rows.find((r) => r.role === role && r.permissionId === def.id);
      // نبود ردیف = پیش‌فرض کاتالوگ (seed idempotent است و بازتنظیم نمی‌کند)
      grants.set(`${role}:${def.id}`, row ? row.enabled : def.defaults.includes(role));
    }
  }
  const overrideMap = new Map<string, boolean>();
  for (const o of overrides) overrideMap.set(`${o.userId}:${o.permissionId}`, o.enabled);
  snapshot = { version, loadedAt: now, grants, overrides: overrideMap };
  return snapshot;
}

/** ابطال صریح کش درون‌فرایندی — برای آزمون و پس از تغییرات مدیریتی در همین فرایند */
export function invalidateAccessSnapshot(): void {
  snapshot = null;
}

/** آیا نقش، مجوز را دارد؟ — deny-by-default: نقش یا مجوز ناشناخته → false */
export async function canRole(role: string, permissionId: string): Promise<boolean> {
  const def = getPermission(permissionId);
  if (!def || !isBaseRole(role)) return false;
  if (def.lockedOn?.[role]) return true; // حفاظت کنسول — از کاتالوگ، غیرقابل دورزدن
  const snap = await getSnapshot();
  return snap.grants.get(`${role}:${permissionId}`) ?? false;
}

/** اورراید ثبت‌شدهٔ کاربر از کش — null یعنی اوررایدی نیست و مجوز نقش ملاک است */
function overrideFor(userId: string, permissionId: string): Promise<boolean | null> {
  return getSnapshot().then((snap) => snap.overrides.get(`${userId}:${permissionId}`) ?? null);
}

/**
 * مجوز نهایی کاربر: اورراید کاربر خاص مقدم بر مجوز نقش است.
 * حفاظت کنسول (lockedOn) بر هر دو مقدم می‌ماند — با canRole از کاتالوگ اعمال می‌شود.
 */
export async function canUser(
  user: Pick<ViewerLike, "id" | "userRole">,
  permissionId: string,
): Promise<boolean> {
  const def = getPermission(permissionId);
  if (!def || !isBaseRole(user.userRole)) return false;
  if (def.lockedOn?.[user.userRole]) return true;
  const o = await overrideFor(user.id, permissionId);
  if (o !== null) return o;
  return canRole(user.userRole, permissionId);
}

/**
 * دامنهٔ مؤثر مجوز برای نقش با قاعدهٔ fallback:
 *   دامنهٔ مصوب کاتالوگ؛ اگر کاتالوگ برای این نقش دامنه‌ای تعریف نکرده باشد و
 *   مجوز فعال باشد، دامنهٔ کامل (ALL) می‌گیرد — تعریف‌شده‌ها با دامنهٔ خود می‌مانند.
 */
function domainForUser(role: string, def: PermissionDef, enabled: boolean): AccessDomain | null {
  return def.domain[role] ?? (enabled ? "ALL" : null);
}

/** آیا مجوز برای این کاربر فعال و با دامنهٔ کامل است؟ — مبنای گیت‌های دبیرخانه‌ای رکوردی */
export async function hasFullDomain(user: ViewerLike, permissionId: string): Promise<boolean> {
  const def = getPermission(permissionId);
  if (!def || !isBaseRole(user.userRole)) return false;
  if (!(await canUser(user, permissionId))) return false;
  return domainForUser(user.userRole, def, true) === "ALL";
}

/** دامنهٔ سقف‌شدهٔ مجوز برای نقش — null یعنی مجوز در سقف آن نقش نیست */
export function domainFor(role: string, permissionId: string): AccessDomain | null {
  const def = getPermission(permissionId);
  if (!def || !isBaseRole(role)) return null;
  return def.domain[role] ?? null;
}

export interface ViewerLike {
  id: string;
  userRole: string;
  isActive?: boolean;
}

export interface AccessDecision {
  allowed: boolean;
  /** متن فارسی برای نمایش؛ در خطای API هم استفاده می‌شود */
  reason?: string;
  domain?: AccessDomain | null;
  domainLabel?: string;
}

/**
 * ارزیابی مجوز کلی کاربر (بدون رکورد):
 *   هویت فعال + نقش شناخته‌شده + اورراید کاربر (مقدم) یا مجوز نقش از دیتابیس + حفاظت کاتالوگ
 * بررسی رابطهٔ کاربر با رکورد مشخص در scope.ts و سرویس‌ها جداگانه انجام می‌شود.
 */
export async function can(user: ViewerLike | null, permissionId: string): Promise<AccessDecision> {
  if (!user) return { allowed: false, reason: "ابتدا وارد شوید" };
  if (user.isActive === false) return { allowed: false, reason: "حساب شما غیرفعال است" };
  const def = getPermission(permissionId);
  if (!def) return { allowed: false, reason: "مجوز درخواستی شناخته‌شده نیست" };
  if (!isBaseRole(user.userRole)) {
    return { allowed: false, reason: "نقش فعال شما به امکانات سازمانی دسترسی ندارد" };
  }
  const allowed = await canUser(user, permissionId);
  const domain = domainForUser(user.userRole, def, allowed);
  if (!allowed) {
    return {
      allowed: false,
      reason: "این امکان برای شما غیرفعال شده است",
      domain,
    };
  }
  return { allowed: true, domain, domainLabel: domain ? DOMAIN_LABEL[domain] : undefined };
}

/** مانند can اما در عدم دسترسی ApiError.forbidden با دلیل فارسی پرتاب می‌کند */
export async function assertPermission(user: ViewerLike | null, permissionId: string): Promise<AccessDecision> {
  const d = await can(user, permissionId);
  if (!d.allowed) throw ApiError.forbidden(d.reason ?? "دسترسی مجاز نیست");
  return d;
}

/** شناسهٔ مجوزهای مؤثر یک کاربر — مبنای «دسترسی‌های من» و منوها (اورراید کاربر اعمال می‌شود) */
export async function effectivePermissionIds(user: ViewerLike): Promise<string[]> {
  const out: string[] = [];
  for (const def of PERMISSIONS) {
    if (await canUser(user, def.id)) out.push(def.id);
  }
  return out;
}

// ─────────────────────── allowed_actions رکوردی (فقط برای UI) ───────────────────────
//
// این خروجی صرفاً نمایش دکمه‌ها/اقدام‌های مجاز هر رکورد را برای کلاینت ساده می‌کند؛
// منبع حقیقت نیست — سرور هنگام اجرای هر عمل مجدداً assertPermission + قواعد
// مالکیت/رابطهٔ scope.ts را بررسی می‌کند و به allowed_actions ارسالی از مرورگر
// هیچ اعتمادی نیست.

export interface MeetingActions {
  /** ویرایش/لغو/احیا/یادآوری — دفتر یا سازنده + مجوز meetings.update */
  canUpdate: boolean;
  /** حذف نرم/کامل — دفتر یا سازنده + مجوز meetings.delete */
  canDelete: boolean;
  /** پاسخ به دعوت خود کاربر — دعوت‌شده‌بودن کافی است (خودِ پاسخ، مجوز نقشی نمی‌خواهد) */
  canRespond: boolean;
}

export async function computeMeetingActions(
  user: ViewerLike,
  meeting: {
    createdById?: string | null;
    owners: { userId: string }[];
    participants: { userId: string }[];
    required: { userId: string }[];
  },
): Promise<MeetingActions> {
  const canManage = canManageMeetingRecord(meeting, user);
  const [canUpdate, canDelete] = await Promise.all([
    canManage ? canUser(user, "meetings.update") : Promise.resolve(false),
    canManage ? canUser(user, "meetings.delete") : Promise.resolve(false),
  ]);
  return {
    canUpdate,
    canDelete,
    canRespond: isMeetingInvitee(meeting, user),
  };
}

export interface AssignmentActions {
  /** ثبت/ویرایش پاسخ و پیشرفت — مجری یا دفتر + مجوز responses.create */
  canRespond: boolean;
  /** ویرایش اصل تکلیف و اقدام‌های دبیرخانه — مجوز assignments.update با دامنهٔ کامل */
  canUpdate: boolean;
  /** حذف تکلیف — مجوز assignments.delete با دامنهٔ کامل */
  canDelete: boolean;
  /** درخواست تمدید — مجری یا دفتر + مجوز extensions.request */
  canRequestExtension: boolean;
  /** تصمیم تمدید — مجوز extensions.approve (دامنهٔ این مجوز برای هر نقش کامل است) */
  canDecideExtension: boolean;
  /** تأیید دریافت ابلاغیه — مخاطب ابلاغیهٔ داخلی */
  canAck: boolean;
}

export interface AssignmentRelationRow {
  id: string;
  mainDgId: string | null;
  createdById?: string | null;
  executors?: { userId: string }[];
  cc?: { userId: string }[];
  memoDoc?: { recipients: { personId: string; isInternal: boolean }[] } | null;
}

export async function computeAssignmentActions(
  user: ViewerLike,
  a: AssignmentRelationRow,
): Promise<AssignmentActions> {
  // mainDgId در داده‌های قدیمی می‌تواند null باشد؛ isExecutorOf فقط مقایسه است
  const asExec = isExecutorOf(a as { mainDgId: string; executors?: { userId: string }[] }, user);
  const asOffice = isOffice(user.userRole);
  const [canRespond, fullUpdate, fullDelete, canRequestExtension, canDecideExtension] = await Promise.all([
    (asExec || asOffice) && (await canUser(user, "responses.create")),
    hasFullDomain(user, "assignments.update"),
    hasFullDomain(user, "assignments.delete"),
    (asExec || asOffice) && (await canUser(user, "extensions.request")),
    canUser(user, "extensions.approve"),
  ]);
  return {
    canRespond,
    canUpdate: fullUpdate,
    canDelete: fullDelete,
    canRequestExtension,
    canDecideExtension,
    canAck: Boolean(
      a.memoDoc?.recipients.some((r) => r.personId === user.id && r.isInternal),
    ),
  };
}

/**
 * نسخهٔ فشردهٔ computeAssignmentActions برای فهرست‌های بزرگ: مجوزهای وابسته به نقش
 * یک بار برای کل فهرست ارزیابی می‌شود و در هر ردیف فقط مقایسه‌های درون‌حافظه‌ای
 * (مجری بودن / مخاطب ابلاغیه) تکرار می‌شود. منطق هر ردیف دقیقاً همان تابع تک‌ردیفی
 * است و خروجی تغییری نمی‌کند.
 */
export async function assignmentActionsResolver(
  user: ViewerLike,
): Promise<(a: AssignmentRelationRow) => AssignmentActions> {
  const asOffice = isOffice(user.userRole);
  const [respond, fullUpdate, fullDelete, extReq, extAppr] = await Promise.all([
    canUser(user, "responses.create"),
    hasFullDomain(user, "assignments.update"),
    hasFullDomain(user, "assignments.delete"),
    canUser(user, "extensions.request"),
    canUser(user, "extensions.approve"),
  ]);
  return (a) => {
    const asExec = isExecutorOf(a as { mainDgId: string; executors?: { userId: string }[] }, user);
    return {
      canRespond: (asExec || asOffice) && respond,
      canUpdate: fullUpdate,
      canDelete: fullDelete,
      canRequestExtension: (asExec || asOffice) && extReq,
      canDecideExtension: extAppr,
      canAck: Boolean(
        a.memoDoc?.recipients.some((r) => r.personId === user.id && r.isInternal),
      ),
    };
  };
}

export type { AccessDomain, BaseRole, PermissionDef };

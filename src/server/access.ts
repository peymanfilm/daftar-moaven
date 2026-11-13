// ============================================================================
// سیاست مرکزی دسترسی — ارزیابی مجوز عمل با کش نسخه‌دار از دیتابیس
//
// نقش و مجوزها از دیتابیس خوانده می‌شوند (جدول role_permissions)؛ فقط سقف
// اختیارات و قفل‌ها در کاتالوگ کد (permissions.ts) enforce می‌شود و هیچ داده‌ای
// از کلاینت در ارزیابی نقش ندارد.
//
// قاعدهٔ ترکیب: مجوز نقش، جایگزین بررسی مالکیت/رابطهٔ رکورد نیست — قواعد
// مالکیت و دامنهٔ داده در scope.ts و سرویس‌ها جداگانه و هم‌زمان برقرار می‌مانند.
//
// ابطال کش: هر تغییر نقش/مجوز، AccessState.version را بالا می‌برد؛ اسنپ‌شات
// درون‌فرایندی با TTL کوتاه + مقایسهٔ نسخه، در درخواست بعدی تازه می‌شود.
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
  /** کلید `${role}:${permissionId}` → فعال؟ (فقط مجوزهای غیرقفل) */
  grants: Map<string, boolean>;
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
  const grants = new Map<string, boolean>();
  for (const role of ["boss", "secretary", "director"] as const) {
    for (const def of PERMISSIONS) {
      // قفل‌ها در canRole از کاتالوگ اعمال می‌شوند و در کش نمی‌آیند
      if (def.lockedOff?.[role] || def.lockedOn?.[role]) continue;
      const row = rows.find((r) => r.role === role && r.permissionId === def.id);
      // نبود ردیف = پیش‌فرض کاتالوگ (seed idempotent است و بازتنظیم نمی‌کند)
      grants.set(`${role}:${def.id}`, row ? row.enabled : def.defaults.includes(role));
    }
  }
  snapshot = { version, loadedAt: now, grants };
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
  if (def.lockedOff?.[role]) return false; // سقف اختیارات — از کاتالوگ، غیرقابل دورزدن
  if (def.lockedOn?.[role]) return true; // حفاظت مدیریتی — از کاتالوگ
  const snap = await getSnapshot();
  return snap.grants.get(`${role}:${permissionId}`) ?? false;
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
 *   هویت فعال + نقش شناخته‌شده + مجوز نقش از دیتابیس + سقف کاتالوگ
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
  const allowed = await canRole(user.userRole, permissionId);
  const domain = domainFor(user.userRole, permissionId);
  if (!allowed) {
    const lockReason = def.lockedOff?.[user.userRole as BaseRole];
    return {
      allowed: false,
      reason: lockReason ?? "این امکان برای نقش شما غیرفعال شده است",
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

/** شناسهٔ مجوزهای مؤثر یک کاربر — مبنای «دسترسی‌های من» و منوها */
export async function effectivePermissionIds(user: ViewerLike): Promise<string[]> {
  const out: string[] = [];
  for (const def of PERMISSIONS) {
    if (await canRole(user.userRole, def.id)) out.push(def.id);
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
    canManage ? canRole(user.userRole, "meetings.update") : Promise.resolve(false),
    canManage ? canRole(user.userRole, "meetings.delete") : Promise.resolve(false),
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
  /** ویرایش اصل تکلیف و اقدام‌های دبیرخانه — فقط دفتر + مجوز assignments.update */
  canUpdate: boolean;
  /** حذف تکلیف — فقط دفتر + مجوز assignments.delete */
  canDelete: boolean;
  /** درخواست تمدید — مجری یا دفتر + مجوز extensions.request */
  canRequestExtension: boolean;
  /** تصمیم تمدید — فقط معاون + مجوز extensions.approve */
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
  const [canRespond, canUpdate, canDelete, canRequestExtension, canDecideExtension] = await Promise.all([
    (asExec || asOffice) && (await canRole(user.userRole, "responses.create")),
    asOffice && (await canRole(user.userRole, "assignments.update")),
    asOffice && (await canRole(user.userRole, "assignments.delete")),
    (asExec || asOffice) && (await canRole(user.userRole, "extensions.request")),
    (await canRole(user.userRole, "extensions.approve")) && user.userRole === "boss",
  ]);
  return {
    canRespond,
    canUpdate,
    canDelete,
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
  const [respond, update, del, extReq, extAppr] = await Promise.all([
    canRole(user.userRole, "responses.create"),
    canRole(user.userRole, "assignments.update"),
    canRole(user.userRole, "assignments.delete"),
    canRole(user.userRole, "extensions.request"),
    canRole(user.userRole, "extensions.approve"),
  ]);
  const isBoss = user.userRole === "boss";
  return (a) => {
    const asExec = isExecutorOf(a as { mainDgId: string; executors?: { userId: string }[] }, user);
    return {
      canRespond: (asExec || asOffice) && respond,
      canUpdate: asOffice && update,
      canDelete: asOffice && del,
      canRequestExtension: (asExec || asOffice) && extReq,
      canDecideExtension: extAppr && isBoss,
      canAck: Boolean(
        a.memoDoc?.recipients.some((r) => r.personId === user.id && r.isInternal),
      ),
    };
  };
}

export type { AccessDomain, BaseRole, PermissionDef };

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

export type { AccessDomain, BaseRole, PermissionDef };

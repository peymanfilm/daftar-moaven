// ============================================================================
// سرویس کنترل دسترسی — مدیریت نقش کاربران، مجوزهای نقش‌ها، دسترسی مؤثر و تاریخچه
//
// قواعد این سرویس:
//   • همهٔ تغییرها در یک تراکنش + رکورد AccessAudit + bump نسخهٔ AccessState
//   • دلیل تغییر الزامی است و در تاریخچه ثبت می‌شود
//   • حفاظت «آخرین معاون فعال» با قلم سطر معاونان فعال (FOR UPDATE) در همان تراکنش —
//     امن در برابر هم‌زمانیِ تغییرِ دو معاون متفاوت و هم‌زمانی با مسیرهای کاربران
//   • تغییر نقش، نشست‌های باز کاربر هدف را باطل می‌کند تا دسترسی لغوشده معتبر نماند
//   • تاریخچه فقط‌ثبت است؛ هیچ مسیر ویرایش/حذف ندارد
// ============================================================================

import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { invalidateAccessSnapshot } from "../access";
import { assertBossInvariant } from "./boss-guard";
import {
  DOMAIN_LABEL,
  PERMISSIONS,
  PERMISSION_GROUP_LABEL,
  ROLE_LABEL,
  PENDING_CAPABILITIES,
  getPermission,
  isBaseRole,
  permissionState,
  type BaseRole,
  type PermissionDef,
  type PermissionStateInfo,
} from "../permissions";
import {
  assertAssignmentVisible,
  assertExtensionRequester,
  assertCanActOnAssignment,
  assertMeetingAccess,
  isExecutorOf,
} from "../scope";

type Tx = Prisma.TransactionClient;

const ASSIGNABLE_ROLES = ["boss", "secretary", "director"] as const;
type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

interface ActorLike {
  id: string;
  name: string;
  userRole: string;
}

// ─────────────────────────── ماتریس و مجوزهای نقش ───────────────────────────

export interface AccessOverview {
  version: number;
  roles: { role: BaseRole; label: string; userCount: number }[];
  groups: { key: string; title: string; order: number }[];
  permissions: {
    id: string;
    group: string;
    groupTitle: string;
    title: string;
    description: string;
  }[];
  /** نقش → مجوز → وضعیت (روشن/خاموش/قفل) + دامنه + دلیل */
  matrix: Record<
    string,
    Record<
      string,
      {
        kind: PermissionStateInfo["kind"];
        effective: boolean;
        domain: string | null;
        domainLabel: string | null;
        domainLockedReason?: string;
        reason?: string;
      }
    >
  >;
  /** شمار کاربران فعال هر نقش — برای «تعداد کاربران تحت تأثیر» پیش از ذخیره */
  affectedCounts: Record<string, number>;
}

export async function getAccessOverview(): Promise<AccessOverview> {
  const [rows, state, users] = await Promise.all([
    prisma.rolePermission.findMany(),
    prisma.accessState.findUnique({ where: { id: "singleton" } }),
    prisma.user.groupBy({ by: ["userRole"], where: { isActive: true, deletedAt: null }, _count: { _all: true } }),
  ]);
  const rowMap = new Map(rows.map((r) => [`${r.role}:${r.permissionId}`, r.enabled]));
  const counts: Record<string, number> = {};
  for (const u of users) counts[u.userRole] = u._count._all;

  const baseRoles: BaseRole[] = ["boss", "secretary", "director"];
  const matrix: AccessOverview["matrix"] = {};
  for (const role of baseRoles) {
    matrix[role] = {};
    for (const def of PERMISSIONS) {
      const st = permissionState(role, def, rowMap.get(`${role}:${def.id}`));
      // fallback دامنه: اگر کاتالوگ برای این نقش دامنه‌ای تعریف نکرده باشد و
      // مجوز فعال باشد، دامنهٔ کامل (ALL) نمایش و اعمال می‌شود
      const domain = st.domain ?? (st.effective ? "ALL" : null);
      matrix[role][def.id] = {
        kind: st.kind,
        effective: st.effective,
        domain,
        domainLabel: domain ? DOMAIN_LABEL[domain] : null,
        domainLockedReason: st.domainLockedReason,
        reason: st.reason,
      };
    }
  }

  return {
    version: state?.version ?? 1,
    roles: baseRoles.map((role) => ({ role, label: ROLE_LABEL[role], userCount: counts[role] ?? 0 })),
    groups: (Object.keys(PERMISSION_GROUP_LABEL) as (keyof typeof PERMISSION_GROUP_LABEL)[]).map((key, i) => ({
      key,
      title: PERMISSION_GROUP_LABEL[key],
      order: i,
    })),
    permissions: PERMISSIONS.map((def) => ({
      id: def.id,
      group: def.group,
      groupTitle: PERMISSION_GROUP_LABEL[def.group],
      title: def.title,
      description: def.description,
    })),
    matrix,
    affectedCounts: counts,
  };
}

export interface RolePermissionChange {
  permissionId: string;
  enabled: boolean;
}

/**
 * اعطا/سلب هر مجوز برای هر نقش — با نسخهٔ انتظاری (جلوگیری از بازنویسی بی‌اطلاعِ
 * تغییر هم‌زمان)؛ مجوزهای حفاظت‌شدهٔ کنسول (lockedOn برای معاون) با ۴۲۲ و دلیل
 * فارسی رد می‌شوند تا مدیریت دسترسی هرگز از بین نرود.
 */
export async function patchRolePermissions(
  actor: ActorLike,
  role: string,
  changes: RolePermissionChange[],
  expectedVersion: number,
  reason: string,
): Promise<{ version: number; applied: number }> {
  if (!isBaseRole(role)) {
    throw ApiError.badRequest("نقش نامعتبر است — فقط معاون، مسئول دفتر و مدیرکل قابل تنظیم است");
  }
  if (!changes.length) throw ApiError.badRequest("تغییری برای ذخیره وجود ندارد");

  // پیش‌اعتبارسنجی کامل پیش از تراکنش — پیام خطای دقیق برای هر مجوز قفل
  const defs = new Map<string, PermissionDef>();
  for (const c of changes) {
    const def = getPermission(c.permissionId);
    if (!def) throw ApiError.badRequest(`مجوز شناخته‌شده نیست: ${c.permissionId}`);
    const st = permissionState(role as BaseRole, def);
    if (st.kind === "locked_on" && !c.enabled) {
      throw ApiError.badRequest(`${def.title}: ${st.reason ?? "این مجوز برای این نقش قابل خاموش‌کردن نیست"}`);
    }
    defs.set(c.permissionId, def);
  }

  const current = await prisma.accessState.findUnique({ where: { id: "singleton" } });
  if (!current || current.version !== expectedVersion) {
    throw ApiError.conflict("تنظیمات دسترسی توسط دیگری تغییر کرده است؛ صفحه را بازخوانی کنید و دوباره ذخیره کنید");
  }

  // اعمال فقط تغییرهای واقعی (تفاوت با وضعیت مؤثر فعلی)
  const rows = await prisma.rolePermission.findMany({ where: { role: role as UserRole } });
  const rowMap = new Map(rows.map((r) => [r.permissionId, r.enabled]));
  const realChanges = changes.filter((c) => {
    const def = defs.get(c.permissionId)!;
    const st = permissionState(role as BaseRole, def, rowMap.get(c.permissionId));
    return st.kind === "on" || st.kind === "off"; // فقط مجوزهای قابل‌تنظیم
  });
  const effectiveChanges = realChanges.filter((c) => (rowMap.get(c.permissionId) ?? getPermission(c.permissionId)!.defaults.includes(role as BaseRole)) !== c.enabled);
  if (!effectiveChanges.length) {
    throw ApiError.badRequest("هیچ تغییری نسبت به وضعیت فعلی وجود ندارد");
  }

  const result = await prisma.$transaction(async (tx) => {
    for (const c of effectiveChanges) {
      const beforeEnabled = rowMap.get(c.permissionId) ?? getPermission(c.permissionId)!.defaults.includes(role as BaseRole);
      await tx.rolePermission.upsert({
        where: { role_permissionId: { role: role as UserRole, permissionId: c.permissionId } },
        create: { role: role as UserRole, permissionId: c.permissionId, enabled: c.enabled },
        update: { enabled: c.enabled },
      });
      await tx.accessAudit.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.userRole,
          action: "permission_changed",
          targetRole: role,
          permissionId: c.permissionId,
          before: { enabled: beforeEnabled },
          after: { enabled: c.enabled },
          reason,
        },
      });
    }
    const state = await tx.accessState.update({
      where: { id: "singleton" },
      data: { version: { increment: 1 } },
    });
    return { version: state.version, applied: effectiveChanges.length };
  });

  invalidateAccessSnapshot();
  return { version: result.version, applied: result.applied };
}

// ─────────────────────────── کاربران و نقش‌ها ───────────────────────────

export interface AccessUserRow {
  id: string;
  name: string;
  username: string | null;
  roleTitle: string;
  role: string;
  isActive: boolean;
  deleted: boolean;
  /** تعداد اورراید مجوز ثبت‌شده برای این کاربر (استثنای نقش) */
  overrideCount: number;
  lastRoleChange: {
    at: number;
    from: string | null;
    to: string;
    actorName: string | null;
    reason: string | null;
  } | null;
}

export interface AccessUserFilter {
  q?: string;
  userRole?: string;
  active?: boolean;
}

export async function listAccessUsers(filter: AccessUserFilter): Promise<AccessUserRow[]> {
  const where: Prisma.UserWhereInput = {};
  if (filter.q) {
    where.OR = [
      { name: { contains: filter.q, mode: "insensitive" } },
      { username: { contains: filter.q, mode: "insensitive" } },
      { roleTitle: { contains: filter.q, mode: "insensitive" } },
    ];
  }
  if (filter.userRole && isBaseRole(filter.userRole)) where.userRole = filter.userRole as UserRole;
  if (filter.active !== undefined) where.isActive = filter.active;

  const [users, audits, overrideCounts] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ userRole: "asc" }, { name: "asc" }],
      select: { id: true, name: true, username: true, roleTitle: true, userRole: true, isActive: true, deletedAt: true },
    }),
    prisma.accessAudit.findMany({
      where: { action: "role_changed" },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    prisma.userPermissionOverride.groupBy({ by: ["userId"], _count: { _all: true } }),
  ]);
  const overrideCountByUser = new Map(overrideCounts.map((o) => [o.userId, o._count._all]));

  // آخرین تغییر نقش هر کاربر — از تاریخچه (فقط‌ثبت)
  const lastByUser = new Map<string, (typeof audits)[number]>();
  for (const a of audits) {
    if (a.targetUserId && !lastByUser.has(a.targetUserId)) lastByUser.set(a.targetUserId, a);
  }

  return users.map((u) => {
    const last = lastByUser.get(u.id);
    return {
      id: u.id,
      name: u.name,
      username: u.username ?? null,
      roleTitle: u.roleTitle,
      role: u.userRole,
      isActive: u.isActive,
      deleted: Boolean(u.deletedAt),
      overrideCount: overrideCountByUser.get(u.id) ?? 0,
      lastRoleChange: last
        ? {
            at: last.createdAt.getTime(),
            from: (last.before as { role?: string } | null)?.role ?? null,
            to: (last.after as { role?: string } | null)?.role ?? u.userRole,
            actorName: last.actorName,
            reason: last.reason,
          }
        : null,
    };
  });
}

export interface RoleChangeResult {
  target: { id: string; name: string; role: string; roleLabel: string };
  before: string | null;
  after: string;
  sessionsRevoked: number;
  version: number;
}

/**
 * تغییر نقش کاربر — در یک تراکنش:
 *   حفاظت آخرین معاون (شمارش داخل تراکنش) → تغییر نقش → ابطال نشست‌ها → تاریخچه → bump نسخه
 */
export async function changeUserRole(
  actor: ActorLike,
  targetId: string,
  newRole: string,
  reason: string,
): Promise<RoleChangeResult> {
  if (!(ASSIGNABLE_ROLES as readonly string[]).includes(newRole)) {
    throw ApiError.badRequest("نقش انتخاب‌شده معتبر نیست — فقط معاون، مسئول دفتر و مدیرکل قابل تخصیص است");
  }

  const target = await prisma.user.findFirst({
    where: { id: targetId, deletedAt: null },
    select: { id: true, name: true, userRole: true, isActive: true },
  });
  if (!target) throw ApiError.notFound("کاربر یافت نشد");
  if (target.userRole === newRole) {
    throw ApiError.badRequest("نقش جدید با نقش فعلی یکسان است");
  }

  const result = await prisma.$transaction(async (tx) => {
    // حفاظت آخرین معاون فعال — همیشه اجرا می‌شود (نه فقط بر اساس خوانش بیرونیِ نقش)
    // تا تغییر نقش هم‌زمان بین خوانش و قفل، تصمیم را منحرف نکند؛ تصمیم داخل
    // تراکنش و بر اساس وضعیت پس از قفل سطر معاونان فعال است. ترویج نقش هم از
    // همین قفل می‌گذرد تا با مسیرهای کاهنده سریال شود، اما بلاک نمی‌شود.
    if (newRole !== "boss") {
      await assertBossInvariant(tx, targetId, "تنها معاون فعال سامانه قابل تنزل یا بی‌نقش‌شدن نیست");
    }

    const updated = await tx.user.update({
      where: { id: targetId },
      data: { userRole: newRole as UserRole },
      select: { id: true, name: true, userRole: true },
    });

    // توکن قدیمی نباید دسترسی لغوشده را معتبر نگه دارد — همهٔ نشست‌های باز هدف باطل می‌شود
    const sessions = await tx.authSession.updateMany({
      where: { userId: targetId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await tx.accessAudit.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.userRole,
        action: "role_changed",
        targetUserId: targetId,
        targetUserName: target.name,
        targetRole: newRole,
        before: { role: target.userRole },
        after: { role: newRole },
        reason,
      },
    });

    const state = await tx.accessState.update({
      where: { id: "singleton" },
      data: { version: { increment: 1 } },
    });

    return { updated, sessionsRevoked: sessions.count, version: state.version };
  });

  invalidateAccessSnapshot();
  return {
    target: { id: result.updated.id, name: result.updated.name, role: result.updated.userRole, roleLabel: ROLE_LABEL[result.updated.userRole as BaseRole] },
    before: target.userRole,
    after: result.updated.userRole,
    sessionsRevoked: result.sessionsRevoked,
    version: result.version,
  };
}

// ─────────────────────────── اورراید مجوز کاربر خاص ───────────────────────────

export interface UserPermissionChange {
  permissionId: string;
  enabled: boolean;
}

export interface UserPermissionPatchResult {
  target: { id: string; name: string; role: string; roleLabel: string | null };
  applied: number;
  cleared: number;
  sessionsRevoked: number;
  version: number;
}

/**
 * اعطا/سلب مجوز برای «کاربر خاص» — اورراید مقدم بر مجوز نقش:
 *   • تغییر هم‌جهت با مجوز نقش → حذف اورراید (بازگشت به نقش)
 *   • تغییر خلاف مجوز نقش → ثبت/به‌روزرسانی اورراید با دلیل
 * همه در یک تراکنش + AccessAudit + bump نسخه + ابطال نشست‌های کاربر هدف
 * تا دسترسی لغوشده با توکن باز معتبر نماند.
 */
export async function patchUserPermissions(
  actor: ActorLike,
  targetId: string,
  changes: UserPermissionChange[],
  expectedVersion: number,
  reason: string,
): Promise<UserPermissionPatchResult> {
  if (!changes.length) throw ApiError.badRequest("تغییری برای ذخیره وجود ندارد");

  const target = await prisma.user.findFirst({
    where: { id: targetId, deletedAt: null },
    select: { id: true, name: true, userRole: true },
  });
  if (!target) throw ApiError.notFound("کاربر یافت نشد");
  const role = target.userRole;
  if (!isBaseRole(role)) {
    throw ApiError.badRequest("نقش کاربر هدف فعال نیست — اورراید فقط برای نقش‌های سامانه معنا دارد");
  }

  // پیش‌اعتبارسنجی — حفاظت کنسول برای نقش هدف هم برقرار است
  for (const c of changes) {
    const def = getPermission(c.permissionId);
    if (!def) throw ApiError.badRequest(`مجوز شناخته‌شده نیست: ${c.permissionId}`);
    const st = permissionState(role as BaseRole, def);
    if (st.kind === "locked_on" && !c.enabled) {
      throw ApiError.badRequest(`${def.title}: ${st.reason ?? "این مجوز قابل خاموش‌کردن نیست"}`);
    }
  }

  const current = await prisma.accessState.findUnique({ where: { id: "singleton" } });
  if (!current || current.version !== expectedVersion) {
    throw ApiError.conflict(
      "تنظیمات دسترسی توسط دیگری تغییر کرده است؛ صفحه را بازخوانی کنید و دوباره ذخیره کنید",
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const [roleRows, overrides] = await Promise.all([
      tx.rolePermission.findMany({ where: { role: role as UserRole } }),
      tx.userPermissionOverride.findMany({ where: { userId: targetId } }),
    ]);
    const roleMap = new Map(roleRows.map((r) => [r.permissionId, r.enabled]));
    const overrideMap = new Map(overrides.map((o) => [o.permissionId, o.enabled]));

    let applied = 0;
    let cleared = 0;
    for (const c of changes) {
      const st = permissionState(role as BaseRole, getPermission(c.permissionId)!, roleMap.get(c.permissionId));
      if (st.kind === "locked_on") continue; // حفاظت کنسول — در تراکنش هم نادیده
      const baseEffective = st.effective;
      const hadOverride = overrideMap.has(c.permissionId);
      const beforeEffective = hadOverride ? overrideMap.get(c.permissionId)! : baseEffective;
      if (c.enabled === baseEffective) {
        // بازگشت به مجوز نقش — اورراید حذف می‌شود
        if (!hadOverride) continue;
        await tx.userPermissionOverride.delete({
          where: { userId_permissionId: { userId: targetId, permissionId: c.permissionId } },
        });
        cleared++;
      } else {
        await tx.userPermissionOverride.upsert({
          where: { userId_permissionId: { userId: targetId, permissionId: c.permissionId } },
          create: {
            userId: targetId,
            permissionId: c.permissionId,
            enabled: c.enabled,
            reason,
            actorId: actor.id,
            actorName: actor.name,
          },
          update: { enabled: c.enabled, reason, actorId: actor.id, actorName: actor.name },
        });
        applied++;
      }
      await tx.accessAudit.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.userRole,
          action: "user_permission_changed",
          targetUserId: targetId,
          targetUserName: target.name,
          targetRole: role,
          permissionId: c.permissionId,
          before: { enabled: beforeEffective, source: hadOverride ? "override" : "role" },
          after: { enabled: c.enabled, source: c.enabled === baseEffective ? "role" : "override" },
          reason,
        },
      });
    }
    if (!applied && !cleared) {
      throw ApiError.badRequest("هیچ تغییری نسبت به وضعیت فعلی وجود ندارد");
    }

    // توکن باز کاربر هدف نباید دسترسی لغوشده را معتبر نگه دارد
    const sessions = await tx.authSession.updateMany({
      where: { userId: targetId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    const state = await tx.accessState.update({
      where: { id: "singleton" },
      data: { version: { increment: 1 } },
    });
    return { applied, cleared, sessionsRevoked: sessions.count, version: state.version };
  });

  invalidateAccessSnapshot();
  return {
    target: {
      id: target.id,
      name: target.name,
      role,
      roleLabel: ROLE_LABEL[role as BaseRole] ?? null,
    },
    applied: result.applied,
    cleared: result.cleared,
    sessionsRevoked: result.sessionsRevoked,
    version: result.version,
  };
}

// ─────────────────────────── دسترسی مؤثر ───────────────────────────

export interface EffectivePermission {
  id: string;
  title: string;
  group: string;
  groupTitle: string;
  description: string;
  domain: string;
  domainLabel: string;
  lockedOn: boolean;
}

/** وضعیت کامل یک مجوز برای یک کاربر — مبنای ویرایشگر اورراید در پنل */
export interface EffectivePermissionState {
  id: string;
  title: string;
  group: string;
  groupTitle: string;
  description: string;
  /** مؤثر نهایی: اورراید کاربر اگر ثبت شده باشد، وگرنه مجوز نقش */
  effective: boolean;
  /** مجوز نقش بدون درنظرگرفتن اورراید */
  baseEffective: boolean;
  /** اورراید ثبت‌شده برای همین کاربر (اگر هست) */
  override: { enabled: boolean; reason: string; at: number } | null;
  /** دامنهٔ مؤثر با قاعدهٔ fallback (تعریف‌نشده + فعال ⇒ ALL) */
  domain: string | null;
  domainLabel: string | null;
  domainLockedReason?: string;
  /** حفاظت کنسول — برای نقش معاون خاموش‌نشدنی است */
  lockedOn: boolean;
}

export interface EffectiveAccess {
  user: { id: string; name: string; roleTitle: string; isActive: boolean };
  role: string | null;
  roleLabel: string | null;
  permissions: EffectivePermission[];
  /** وضعیت همهٔ مجوزهای کاتالوگ برای این کاربر — برای ویرایش اورراید */
  states: EffectivePermissionState[];
  /** شمار اوررایدهای فعال ثبت‌شده برای این کاربر */
  overrideCount: number;
  /** محدودیت‌های مهم به زبان ساده — دامنه‌های قفل‌شدهٔ نقش */
  constraints: string[];
  /** قابلیت‌های پیاده‌سازی‌نشده — هرگز به‌عنوان قابلیت فعال معرفی نمی‌شوند */
  pending: readonly string[];
}

const CONSTRAINTS: Partial<Record<BaseRole, string[]>> = {
  director: [
    "فقط تکالیف و درخواست‌های تمدید اختصاص‌یافته به خودتان را می‌بینید.",
    "فقط رویدادهایی را می‌بینید که ساختهٔ شماست یا برای شما ثبت شده یا شرکت‌کنندهٔ آن هستید.",
    "ثبت رویداد فقط برای خودتان مجاز است؛ ثبت برای معاون یا مدیرکل دیگر ممنوع است.",
    "ویرایش و حذف فقط برای رویدادها و پاسخ‌های ساختهٔ خودتان است.",
    "مشاهدهٔ جلسه، مجوز مشاهدهٔ تکالیف مرتبط با آن نیست.",
    "پاسخ و پیشرفت مدیرکل دیگر در تکالیف مشترک برای شما نمایش داده نمی‌شود.",
  ],
  secretary: [
    "تصمیم دربارهٔ درخواست تمدید (تأیید/رد) با دارندهٔ مجوز «تأیید تمدید» است — به‌صورت پیش‌فرض فقط معاون و با اعطای همان مجوز از پنل، نقش‌های دیگر.",
    "فهرست مدیریتی نقش کاربران با مجوز «فهرست مدیریتی کاربران» باز می‌شود؛ فهرست کاربران برای شما بدون شمارهٔ همراه نمایش داده می‌شود.",
  ],
  boss: [
    "همهٔ مجوزها برای همهٔ نقش‌ها قابل اعطا/سلب است — به‌ازای هر کاربر هم می‌توانید اورراید ثبت کنید.",
    "مجوزهای کنسول مدیریت دسترسی برای نقش شما حفاظت‌شده‌اند و خاموش‌نشدنی‌اند تا مدیریت دسترسی هرگز از بین نرود.",
    "اگر مجوزی از نقش خودتان را خاموش کنید، همان محدودیت برای خودتان هم اعمال می‌شود.",
  ],
};

export async function effectiveForUser(user: {
  id: string;
  name: string;
  roleTitle: string;
  userRole: string;
  isActive?: boolean;
}): Promise<EffectiveAccess> {
  const role = user.userRole;
  const known = isBaseRole(role);
  const permissions: EffectivePermission[] = [];
  const states: EffectivePermissionState[] = [];
  const constraints = known ? (CONSTRAINTS[role as BaseRole] ?? []) : [];
  let overrideCount = 0;

  if (known) {
    const [roleRows, overrideRows] = await Promise.all([
      prisma.rolePermission.findMany({ where: { role: role as UserRole } }),
      prisma.userPermissionOverride.findMany({ where: { userId: user.id } }),
    ]);
    const rowMap = new Map(roleRows.map((r) => [r.permissionId, r.enabled]));
    const overrideMap = new Map(overrideRows.map((o) => [o.permissionId, o]));
    for (const def of PERMISSIONS) {
      const st = permissionState(role as BaseRole, def, rowMap.get(def.id));
      const o = overrideMap.get(def.id) ?? null;
      const effective = o ? o.enabled : st.effective;
      // fallback دامنه: تعریف‌نشده در کاتالوگ + فعال ⇒ کامل
      const domain = st.domain ?? (effective ? "ALL" : null);
      const state: EffectivePermissionState = {
        id: def.id,
        title: def.title,
        group: def.group,
        groupTitle: PERMISSION_GROUP_LABEL[def.group],
        description: def.description,
        effective,
        baseEffective: st.effective,
        override: o
          ? { enabled: o.enabled, reason: o.reason, at: o.updatedAt.getTime() }
          : null,
        domain,
        domainLabel: domain ? DOMAIN_LABEL[domain] : null,
        domainLockedReason: st.domainLockedReason,
        lockedOn: st.kind === "locked_on",
      };
      states.push(state);
      if (o?.enabled) overrideCount++;
      if (!effective || !domain) continue;
      permissions.push({
        id: def.id,
        title: def.title,
        group: def.group,
        groupTitle: PERMISSION_GROUP_LABEL[def.group],
        description: def.description,
        domain,
        domainLabel: DOMAIN_LABEL[domain],
        lockedOn: state.lockedOn,
      });
    }
  }

  return {
    user: { id: user.id, name: user.name, roleTitle: user.roleTitle, isActive: user.isActive ?? true },
    role: known ? role : null,
    roleLabel: known ? ROLE_LABEL[role as BaseRole] : null,
    permissions,
    states,
    overrideCount,
    constraints,
    pending: PENDING_CAPABILITIES,
  };
}

// ─────────────────────────── ارزیابی روی رکورد مشخص ───────────────────────────

export interface RecordCheckInput {
  permissionId: string;
  meetingId?: string;
  assignmentId?: string;
}

export interface RecordCheckResult {
  allowed: boolean;
  reason?: string;
  domain?: string | null;
  domainLabel?: string | null;
}

/**
 * تفکیک «مجوز کلی» از «مجوز روی رکورد خاص»:
 *   ابتدا مجوز نقش، سپس همان قواعد مالکیت/رابطهٔ scope.ts روی رکورد واقعی.
 */
export async function checkOnRecord(
  user: { id: string; name: string; userRole: string; isActive?: boolean },
  input: RecordCheckInput,
): Promise<RecordCheckResult> {
  const { assertPermission } = await import("../access");
  let decision: RecordCheckResult;
  try {
    const d = await assertPermission(user, input.permissionId);
    decision = { allowed: true, domain: d.domain ?? null, domainLabel: d.domainLabel ?? null };
  } catch (error) {
    return { allowed: false, reason: error instanceof ApiError ? error.message : "دسترسی مجاز نیست" };
  }

  try {
    if (input.meetingId) {
      const meeting = await prisma.meeting.findUnique({
        where: { id: input.meetingId },
        select: {
          id: true,
          createdById: true,
          owners: { select: { userId: true } },
          participants: { select: { userId: true } },
          required: { select: { userId: true } },
        },
      });
      if (!meeting) return { allowed: false, reason: "رویداد یافت نشد" };
      const mode = input.permissionId === "meetings.read" ? "view" : "manage";
      assertMeetingAccess(meeting, user, mode);
    }
    if (input.assignmentId) {
      if (input.permissionId === "extensions.request") {
        const a = await prisma.assignment.findUnique({
          where: { id: input.assignmentId },
          select: { id: true, mainDgId: true, executors: { select: { userId: true } } },
        });
        if (!a) return { allowed: false, reason: "تکلیف یافت نشد" };
        assertExtensionRequester(a, user);
      } else if (input.permissionId === "extensions.approve" || input.permissionId === "extensions.reject") {
        // گیت مجوز extensions.approve/reject پیش‌تر با assertPermission ارزیابی شده است
      } else if (input.permissionId.startsWith("responses.")) {
        const a = await prisma.assignment.findUnique({
          where: { id: input.assignmentId },
          select: { id: true, mainDgId: true, executors: { select: { userId: true } } },
        });
        if (!a) return { allowed: false, reason: "تکلیف یافت نشد" };
        assertCanActOnAssignment(a, user);
      } else {
        await assertAssignmentVisible(input.assignmentId, user);
      }
    }
  } catch (error) {
    return {
      allowed: false,
      reason: error instanceof ApiError ? error.message : "این رکورد به شما مربوط نیست",
      domain: decision.domain ?? null,
      domainLabel: decision.domainLabel ?? null,
    };
  }

  return decision;
}

// ─────────────────────────── تاریخچه ───────────────────────────

export interface AuditQuery {
  take?: number;
  skip?: number;
  action?: string;
}

export interface AuditRow {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  targetUserName: string | null;
  targetRole: string | null;
  permissionId: string | null;
  permissionTitle: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  at: number;
}

export async function listAudit(query: AuditQuery): Promise<{ rows: AuditRow[]; total: number }> {
  const where: Prisma.AccessAuditWhereInput = query.action ? { action: query.action } : {};
  const [rows, total] = await Promise.all([
    prisma.accessAudit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(query.take ?? 50, 200),
      skip: query.skip ?? 0,
    }),
    prisma.accessAudit.count({ where }),
  ]);
  return {
    rows: rows.map((r) => ({
      id: r.id,
      action: r.action,
      actorName: r.actorName,
      actorRole: r.actorRole,
      targetUserName: r.targetUserName,
      targetRole: r.targetRole,
      permissionId: r.permissionId,
      permissionTitle: r.permissionId ? (getPermission(r.permissionId)?.title ?? null) : null,
      before: r.before,
      after: r.after,
      reason: r.reason,
      at: r.createdAt.getTime(),
    })),
    total,
  };
}

/** ابزار کوچک برای UI — آیا این کاربر مجری این تکلیف است؟ */
export { isExecutorOf };

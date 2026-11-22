// ناحیهٔ کاربران و نقش‌ها — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { invalidateAccessSnapshot } from "../../access";
import { assertBossInvariant } from "../boss-guard";
import { ROLE_LABEL, getPermission, isBaseRole, permissionState, type BaseRole } from "../../permissions";
import { ASSIGNABLE_ROLES, type ActorLike } from "./shared";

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


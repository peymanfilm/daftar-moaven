// ناحیهٔ ویرایش مجوزهای نقش — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { invalidateAccessSnapshot } from "../../access";
import { getPermission, isBaseRole, permissionState, type BaseRole, type PermissionDef } from "../../permissions";
import type { ActorLike } from "./shared";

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


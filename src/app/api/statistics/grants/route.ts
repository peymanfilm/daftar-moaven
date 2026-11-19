import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertPermission } from "@/server/access";
import { requireUser } from "@/server/auth";
import { ApiError, handler, ok, parseBody } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const grantSchema = z.object({
  userId: z.string().min(1).max(100),
  unitId: z.string().min(1).max(100),
  kind: z.enum(["membership", "supervision"]),
  canWrite: z.boolean(),
  reason: z.string().trim().min(3).max(500),
  revoke: z.boolean().default(false),
});

export const GET = handler(async () => {
  const actor = await requireUser();
  await assertPermission(actor, "access.users.set_permissions");
  const [grants, users, units, audits] = await Promise.all([
    prisma.statisticsGrant.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.user.findMany({ where: { isActive: true, deletedAt: null }, select: { id: true, name: true, roleTitle: true, userRole: true }, orderBy: { name: "asc" } }),
    prisma.orgUnit.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.statisticsGrantAudit.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { actor: { select: { name: true } }, unit: { select: { id: true, name: true } } } }),
  ]);
  return ok({ grants, users, units, audits });
});

export const POST = handler(async (req: Request) => {
  const actor = await requireUser();
  await assertPermission(actor, "access.users.set_permissions");
  const input = await parseBody(req, grantSchema);
  const [target, unit] = await Promise.all([
    prisma.user.findFirst({ where: { id: input.userId, ...(input.revoke ? {} : { isActive: true, deletedAt: null }) }, select: { userRole: true } }),
    prisma.orgUnit.findFirst({ where: { id: input.unitId, ...(input.revoke ? {} : { isActive: true }) }, select: { id: true } }),
  ]);
  if (!target || !unit) throw ApiError.badRequest("کاربر یا اداره فعال یافت نشد");
  if (!input.revoke && ((input.kind === "supervision") !== (target.userRole === "boss") || (input.kind === "supervision" && input.canWrite))) {
    throw ApiError.badRequest("نوع تخصیص با نقش کاربر یا مجوز ویرایش سازگار نیست");
  }
  await prisma.$transaction(async (tx) => {
    const key = { userId_unitId_kind: { userId: input.userId, unitId: input.unitId, kind: input.kind } };
    const previous = await tx.statisticsGrant.findUnique({ where: key });
    if (input.revoke) {
      if (!previous) throw ApiError.notFound("تخصیص یافت نشد");
      await tx.statisticsGrant.delete({ where: key });
    } else {
      await tx.statisticsGrant.upsert({ where: key, create: { userId: input.userId, unitId: input.unitId, kind: input.kind, canWrite: input.canWrite }, update: { canWrite: input.canWrite } });
    }
    await tx.statisticsGrantAudit.create({ data: { actorId: actor.id, userId: input.userId, unitId: input.unitId, kind: input.kind, canWrite: input.revoke ? previous!.canWrite : input.canWrite, action: input.revoke ? "revoke" : previous ? "update" : "grant", reason: input.reason } });
  });
  return ok({ saved: true });
});

import type { AuthUser } from "@/server/auth";
import { ApiError } from "@/server/http";
import { prisma } from "@/lib/db";
import { statisticsGrantAllows } from "@/lib/statistics-access-policy";
import type { Prisma } from "@prisma/client";

export async function statisticsUnitIds(user: AuthUser, write = false, database: typeof prisma | Prisma.TransactionClient = prisma): Promise<string[]> {
  const grants = await database.statisticsGrant.findMany({
    where: { userId: user.id, unit: { isActive: true } },
    select: { unitId: true, kind: true, canWrite: true },
  });
  return grants.filter((grant) => statisticsGrantAllows(user.userRole, grant, write)).map((grant) => grant.unitId);
}

export async function assertStatisticsUnit(user: AuthUser, unitId: string, write = false, database: typeof prisma | Prisma.TransactionClient = prisma): Promise<void> {
  if (!(await statisticsUnitIds(user, write, database)).includes(unitId)) {
    throw ApiError.forbidden("برای این اداره دسترسی آماری به شما تخصیص داده نشده است");
  }
}

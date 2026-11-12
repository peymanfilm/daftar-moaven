// GET  /api/org-units — فهرست واحدهای سازمانی
// POST /api/org-units — ثبت واحد جدید (انتخاب یا ثبت از فرم رویداد)

import { handler, ok, parseBody } from "@/server/http";
import { orgUnitCreateSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { prisma } from "@/lib/db";
import { serializeOrgUnit } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireUser();
  const units = await prisma.orgUnit.findMany({
    where: { isActive: true },
    orderBy: [{ name: "asc" }],
  });
  return ok({ units: units.map(serializeOrgUnit) });
});

export const POST = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");
  const { name } = await parseBody(req, orgUnitCreateSchema);
  // ثبت مجدد نام موجود → همان واحد (idempotent)
  const unit = await prisma.orgUnit.upsert({
    where: { name },
    create: { name },
    update: { isActive: true },
  });
  return ok({ unit: serializeOrgUnit(unit) }, 201);
});

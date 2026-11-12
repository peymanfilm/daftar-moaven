// GET    /api/missions/:id — جزئیات ماموریت + پیوندهای رویدادها/تکالیف
// PATCH  /api/missions/:id — ویرایش ماموریت (شامل بستن/بازکردن)
// DELETE /api/missions/:id — حذف ماموریت (پیوندها باز می‌شود)

import { handler, ok, parseBody } from "@/server/http";
import { updateMissionSchema } from "@/server/validators";
import { getMission, getMissionLinks, removeMission, updateMission } from "@/server/services/missions";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeMission } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const [mission, links] = await Promise.all([getMission(id), getMissionLinks(id, user)]);
  return ok({ mission: serializeMission(mission), links });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "missions.write");
  const { id } = await params;
  const patch = await parseBody(req, updateMissionSchema);
  // نوشتن فقط برای دفتر یا همسفر همان ماموریت (کنترل در سرویس اعمال می‌شود)
  return ok({ mission: serializeMission(await updateMission(id, patch, user)) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "missions.write");
  const { id } = await params;
  await removeMission(id, user);
  return ok({ deleted: true });
});

// GET  /api/missions — فهرست ماموریت‌ها
// POST /api/missions — ثبت ماموریت جدید

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createMissionSchema, missionListQuerySchema } from "@/server/validators";
import { createMission, listMissions } from "@/server/services/missions";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeMission } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  await requireUser();
  const { includeClosed } = parseQuery(req, missionListQuerySchema);
  const missions = await listMissions({ includeClosed });
  return ok({ missions: missions.map(serializeMission) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "missions.write");
  const input = await parseBody(req, createMissionSchema);
  // غیر-دفتری فقط ماموریت خودش را ثبت می‌کند (همسفران سمت سرویس محدود می‌شود)
  return ok({ mission: serializeMission(await createMission(input, user)) }, 201);
});

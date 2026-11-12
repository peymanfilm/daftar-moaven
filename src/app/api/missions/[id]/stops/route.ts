import { z } from "zod";
import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { stopInput } from "@/server/validators";
import { addTripStops, assertMissionManage, getMission, removeTripStop } from "@/server/services/missions";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeMission } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  await assertPermission(user, "missions.write");
  // ثبت برنامهٔ سفر فقط برای دفتر یا همسفر همان ماموریت
  await assertMissionManage(id, user);
  const stop = await parseBody(req, stopInput);
  await addTripStops(id, [stop]);
  const mission = await getMission(id);
  return ok({ mission: serializeMission(mission) });
});

export const DELETE = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "missions.write");
  const { id } = await params;
  await assertMissionManage(id, user);
  const { stopId } = parseQuery(req, z.object({ stopId: z.string() }));
  await removeTripStop(id, stopId);
  return ok({ deleted: true });
});
// PATCH /api/assignments/:id/mission — پیوند/بازکردن پیوند تکلیف به ماموریت

import { handler, ok, parseBody } from "@/server/http";
import { linkMissionSchema } from "@/server/validators";
import { setAssignmentMission } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const { missionId } = await parseBody(req, linkMissionSchema);
  return ok({ assignment: serializeAssignment(await setAssignmentMission(id, missionId, user)) });
});

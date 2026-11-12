// POST /api/assignments/:id/progress — ثبت پیشرفت اقدام

import { handler, ok, parseBody } from "@/server/http";
import { progressSchema } from "@/server/validators";
import { recordProgress } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "responses.create");
  const { id } = await params;
  const { progress, lastAction } = await parseBody(req, progressSchema);
  return ok({ assignment: serializeAssignment(await recordProgress(id, progress, lastAction, user)) });
});

// POST /api/assignments/:id/terminate — خاتمهٔ مستقیم توسط دفتر

import { handler, ok } from "@/server/http";
import { terminateAssignment } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  return ok({ assignment: serializeAssignment(await terminateAssignment(id, user)) });
});

// GET  /api/assignments/:id/followups — فهرست پیگیری‌ها (ذی‌نفعان)
// POST /api/assignments/:id/followups — ثبت پیگیری جدید (مجری/رونوشت/دبیرخانه)

import { handler, ok, parseBody } from "@/server/http";
import { followUpCreateSchema } from "@/server/validators";
import { addFollowUp, listFollowUps } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeFollowUp } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.read");
  const { id } = await params;
  const rows = await listFollowUps(id, user);
  return ok({ followUps: rows.map(serializeFollowUp) });
});

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const input = await parseBody(req, followUpCreateSchema);
  const created = await addFollowUp(id, input, user);
  return ok({ followUp: serializeFollowUp(created) }, 201);
});

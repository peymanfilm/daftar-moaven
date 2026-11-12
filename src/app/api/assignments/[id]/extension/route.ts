// POST  /api/assignments/:id/extension — درخواست تمدید مهلت (مجری)
// PATCH /api/assignments/:id/extension — تصمیم دربارهٔ تمدید (رئیس/دفتر)

import { handler, ok, parseBody } from "@/server/http";
import { extRequestSchema, resolveExtensionSchema } from "@/server/validators";
import { requestExtension, resolveExtension } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "extensions.request");
  const { id } = await params;
  const input = await parseBody(req, extRequestSchema);
  return ok({ assignment: serializeAssignment(await requestExtension(id, input, user)) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "extensions.approve");
  const { id } = await params;
  const { approve } = await parseBody(req, resolveExtensionSchema);
  return ok({ assignment: serializeAssignment(await resolveExtension(id, approve, user)) });
});

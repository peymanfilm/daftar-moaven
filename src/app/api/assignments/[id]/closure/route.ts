// POST  /api/assignments/:id/closure — اعلام پایان اقدام (مجری)
// PATCH /api/assignments/:id/closure — تصمیم دربارهٔ اختتام (رئیس/دفتر)

import { handler, ok, parseBody } from "@/server/http";
import { resolveClosureSchema } from "@/server/validators";
import { submitClosure, resolveClosure } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** بدنهٔ اعلام پایان خالی است */
const emptyBody = z.object({}).loose();

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "responses.create");
  const { id } = await params;
  // بدنه اختیاری است (کلاینت ممکن است هیچ بدنه‌ای نفرستد)
  try {
    await parseBody(req, emptyBody);
  } catch {
    /* بدنهٔ خالی/نامعتبر برای اعلام پایان بی‌اثر است */
  }
  return ok({ assignment: serializeAssignment(await submitClosure(id, user)) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const { approve, defectNote } = await parseBody(req, resolveClosureSchema);
  return ok({
    assignment: serializeAssignment(await resolveClosure(id, approve, user, defectNote)),
  });
});

// POST /api/assignments/:id/plan-steps — ویرایش طرح و مراحل (فازبندی) ابلاغیه
//
// هر مدیرکلِ مجری (و دفتر) می‌تواند مراحل طرح را بنویسد و وضعیت انجام هر
// مرحله را ثبت کند؛ پیشرفت از نسبت مراحل انجام‌شده محاسبه می‌شود.

import { handler, ok, parseBody } from "@/server/http";
import { memoPlanStepsSchema } from "@/server/validators";
import { updateMemoPlanSteps } from "@/server/services/assignments";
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
  const body = await parseBody(req, memoPlanStepsSchema);
  return ok({ assignment: serializeAssignment(await updateMemoPlanSteps(id, body, user)) });
});

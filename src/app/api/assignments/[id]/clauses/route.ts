// POST /api/assignments/:id/clauses — جایگزینی بندهای یک ابلاغیه
//
// فرم «ثبت ابلاغیه» در حالت ویرایش بندها را از همین مسیر می‌نویسد؛ عمداً از
// PATCH کامل تکلیف جداست تا با ارسال دوبارهٔ شیء circular، وضعیت رسید گیرندگان
// (ack) بازنشانی نشود. دسترسی: همان مجوز ویرایش تکلیف.

import { handler, ok, parseBody } from "@/server/http";
import { memoClausesSchema } from "@/server/validators";
import { updateMemoClauses } from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAssignment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const body = await parseBody(req, memoClausesSchema);
  return ok({ assignment: serializeAssignment(await updateMemoClauses(id, body, user)) });
});

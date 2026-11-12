// POST /api/assignments/:id/recipient-action — ثبت وضعیت اقدام یک مخاطب ابلاغیه
//
// «رؤیت» و «اقدام» دو مفهوم مستقل‌اند؛ این مسیر فقط اقدام را ثبت می‌کند.
// کنترل دسترسی در لایهٔ سرویس اعمال می‌شود.

import { handler, ok, parseBody } from "@/server/http";
import { recipientActionSchema } from "@/server/validators";
import { setRecipientAction } from "@/server/services/assignments";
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
  const input = await parseBody(req, recipientActionSchema);
  const updated = await setRecipientAction(id, input, user);
  if (!updated) throw new Error("assignment not found after update");
  return ok({ assignment: serializeAssignment(updated) });
});

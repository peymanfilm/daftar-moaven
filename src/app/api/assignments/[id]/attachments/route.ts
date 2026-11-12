// GET    /api/assignments/:id/attachments            — فهرست مستندات (ذی‌نفعان)
// POST   /api/assignments/:id/attachments            — افزودن مستند (دبیرخانه/مجری)
// DELETE /api/assignments/:id/attachments?a=<id>     — حذف مستند (دبیرخانه/مجری)
//
// کنترل دسترسی در لایهٔ سرویس اعمال می‌شود (src/server/services/assignments.ts).

import { handler, ok, parseBody, ApiError } from "@/server/http";
import { attachmentCreateSchema } from "@/server/validators";
import {
  createAttachment,
  deleteAttachment,
  listAttachments,
} from "@/server/services/assignments";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeAttachment } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.read");
  const { id } = await params;
  const rows = await listAttachments(id, user);
  return ok({ attachments: rows.map(serializeAttachment) });
});

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const input = await parseBody(req, attachmentCreateSchema);
  const created = await createAttachment(id, input, user);
  return ok({ attachment: serializeAttachment(created) }, 201);
});

export const DELETE = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "assignments.update");
  const { id } = await params;
  const attachmentId = new URL(req.url).searchParams.get("attachmentId") ?? "";
  if (!attachmentId) throw ApiError.badRequest("شناسهٔ مستند لازم است");
  await deleteAttachment(id, attachmentId, user);
  return ok({ deleted: true });
});

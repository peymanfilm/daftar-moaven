// POST   /api/meetings/:id/checklist — افزودن آیتم چک‌لیست
// PATCH  /api/meetings/:id/checklist — تغییر وضعیت یک آیتم
// DELETE /api/meetings/:id/checklist?itemId=... — حذف آیتم

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { addChecklistItemSchema, checklistToggleSchema } from "@/server/validators";
import { addChecklistItem, removeChecklistItem, toggleChecklistItem } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { serializeMeeting } from "@/server/serializers";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const deleteQuerySchema = z.object({ itemId: z.string().min(1) });

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { text } = await parseBody(req, addChecklistItemSchema);
  return ok({ meeting: serializeMeeting(await addChecklistItem(id, text), user) }, 201);
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { itemId, isDone } = await parseBody(req, checklistToggleSchema);
  return ok({ meeting: serializeMeeting(await toggleChecklistItem(id, itemId, isDone), user) });
});

export const DELETE = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { itemId } = parseQuery(req, deleteQuerySchema);
  return ok({ meeting: serializeMeeting(await removeChecklistItem(id, itemId), user) });
});

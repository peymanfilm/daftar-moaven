// POST /api/meetings/:id/response — پاسخ کاربر جاری به دعوت رویداد (حاضر/عذرخواهی)

import { handler, ok, parseBody } from "@/server/http";
import { participantResponseSchema } from "@/server/validators";
import { respondToInvite } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { status } = await parseBody(req, participantResponseSchema);
  return ok({ meeting: serializeMeeting(await respondToInvite(id, user.id, status), user) });
});

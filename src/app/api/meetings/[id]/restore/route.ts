// POST /api/meetings/:id/restore — احیای رویدادٔ لغوشده

import { handler, ok } from "@/server/http";
import { getMeeting, restoreMeeting } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  await restoreMeeting(id);
  return ok({ meeting: serializeMeeting(await getMeeting(id), user) });
});

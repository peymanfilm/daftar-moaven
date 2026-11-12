// POST /api/meetings/:id/restore — احیای رویدادٔ لغوشده

import { handler, ok } from "@/server/http";
import { getMeeting, restoreMeeting } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { assertMeetingAccess } from "@/server/scope";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.update");
  const { id } = await params;
  // احیا همان مجوز مدیریت را دارد: فقط سازندهٔ رویداد یا دفتر — مانند ویرایش/لغو
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "manage");
  await restoreMeeting(id);
  return ok({ meeting: serializeMeeting(await getMeeting(id), user) });
});

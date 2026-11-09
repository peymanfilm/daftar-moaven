// POST /api/meetings/:id/sms/cancel-notify — اطلاع‌رسانی پیامکی لغو جلسه

import { handler, ok, parseBody } from "@/server/http";
import { smsCancelNotifySchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { getMeeting } from "@/server/services/meetings";
import { assertMeetingAccess } from "@/server/scope";
import { sendCancelNotice } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "manage");
  const input = await parseBody(req, smsCancelNotifySchema);
  return ok(await sendCancelNotice(id, input, user.id));
});

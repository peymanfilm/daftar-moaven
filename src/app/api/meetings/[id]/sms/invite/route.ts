// POST /api/meetings/:id/sms/invite — ارسال واقعی دعوت‌نامهٔ پیامکی
// GET  /api/meetings/:id/sms/invite — فهرست گیرندگان برای پیش‌نمایش

import { handler, ok, parseBody } from "@/server/http";
import { smsInviteSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { getMeeting } from "@/server/services/meetings";
import { assertMeetingAccess } from "@/server/scope";
import { getSmsDeviceStatus, listSmsRecipients, sendMeetingInvites } from "@/server/services/meeting-sms";
import { getSmsMode } from "@/server/sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "view");
  const mode = await getSmsMode();
  const device = await getSmsDeviceStatus();
  return ok({
    ...(await listSmsRecipients(id)),
    // «پیکربندی‌شده» یعنی هر یک از دو راه ارسال (پنل یا پل دستگاه) فعال باشد
    smsConfigured: mode !== "none",
    smsMode: mode,
    // اتصال زندهٔ دستگاه — برای هشدار «صف تا اتصال گوشی می‌ماند»
    deviceOnline: device.deviceOnline,
  });
});

export const POST = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "manage");
  const input = await parseBody(req, smsInviteSchema);
  return ok(await sendMeetingInvites(id, input, user.id));
});

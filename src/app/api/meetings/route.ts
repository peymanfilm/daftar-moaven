// GET  /api/meetings — فهرست رویدادها با فیلتر
// POST /api/meetings — ثبت رویدادٔ جدید

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createMeetingSchema, meetingListQuerySchema } from "@/server/validators";
import { createMeeting, listMeetings } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { assertPermission, computeMeetingActions } from "@/server/access";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.read");
  const filter = parseQuery(req, meetingListQuerySchema);
  const meetings = await listMeetings(filter, user);
  // allowed_actions فقط برای UI — سرور هنگام اجرای عمل مجدداً بررسی می‌کند
  const items = await Promise.all(
    meetings.map(async (m) => ({
      ...serializeMeeting(m, user),
      actions: await computeMeetingActions(user, m),
    })),
  );
  return ok({ meetings: items });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.create");
  const input = await parseBody(req, createMeetingSchema);
  const meeting = await createMeeting(input, user);
  return ok({ meeting: serializeMeeting(meeting, user) }, 201);
});

// GET  /api/meetings/:id/reminders — یادآوری‌های پیامکی رویداد
// PUT  /api/meetings/:id/reminders — تنظیم/جایگزینی کامل یادآوری‌ها

import { handler, ok, parseBody } from "@/server/http";
import { remindersSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getMeeting } from "@/server/services/meetings";
import { assertMeetingAccess } from "@/server/scope";
import { listMeetingReminders, setMeetingReminders } from "@/server/services/meeting-sms";
import { serializeSmsReminder } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.read");
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "view");
  const reminders = await listMeetingReminders(id);
  return ok({ reminders: reminders.map(serializeSmsReminder) });
});

export const PUT = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.update");
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "manage");
  const { items } = await parseBody(req, remindersSchema);
  const reminders = await setMeetingReminders(id, items);
  return ok({ reminders: reminders.map(serializeSmsReminder) });
});

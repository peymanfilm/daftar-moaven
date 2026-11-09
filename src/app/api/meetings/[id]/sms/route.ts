// GET /api/meetings/:id/sms — وضعیت پیامک‌ها و یادآوری‌های رویداد

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { getMeeting } from "@/server/services/meetings";
import { assertMeetingAccess } from "@/server/scope";
import { listMeetingReminders, listMeetingSms } from "@/server/services/meeting-sms";
import { serializeSmsMessage, serializeSmsReminder } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "view");

  const [messages, reminders] = await Promise.all([listMeetingSms(id), listMeetingReminders(id)]);
  return ok({
    messages: messages.map(serializeSmsMessage),
    reminders: reminders.map(serializeSmsReminder),
  });
});

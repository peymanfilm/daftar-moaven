// POST /api/meetings/:id/complete — ثبت «انجام شد» (جلسه برگزار و تمام شده است)
//
// مجوز: همان مدیریت رویداد (assertMeetingAccess manage) — مانند ویرایش/لغو/احیا.
// رویداد حذف فیزیکی نمی‌شود؛ فقط وضعیت به done تغییر می‌کند تا تاریخچهٔ
// «چه جلساتی برگزار شد» و «چه جلساتی با وجود تنظیم، انجام نشد» حفظ بماند.

import { handler, ok } from "@/server/http";
import { getMeeting, markMeetingDone } from "@/server/services/meetings";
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
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "manage");
  await markMeetingDone(id);
  return ok({ meeting: serializeMeeting(await getMeeting(id), user) });
});

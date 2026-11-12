// GET   /api/meetings/:id — جزئیات رویداد
// PATCH /api/meetings/:id — ویرایش رویداد
// DELETE /api/meetings/:id — لغو رویداد (حذف نرم: status=cancelled)

import { handler, ok, parseBody } from "@/server/http";
import { cancelMeetingSchema, updateMeetingSchema } from "@/server/validators";
import { cancelMeeting, getMeeting, updateMeeting } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { assertPermission, computeMeetingActions } from "@/server/access";
import { assertMeetingAccess } from "@/server/scope";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.read");
  const { id } = await params;
  const meeting = await getMeeting(id);
  assertMeetingAccess(meeting, user, "view");
  return ok({
    meeting: {
      ...serializeMeeting(meeting, user),
      actions: await computeMeetingActions(user, meeting),
    },
  });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.update");
  const { id } = await params;
  const existing = await getMeeting(id);
  assertMeetingAccess(existing, user, "manage");
  const patch = await parseBody(req, updateMeetingSchema);
  // یادداشت محرمانه فقط توسط رئیس/مسئول دفتر قابل تغییر است (بقیه نمی‌توانند بازنویسی کنند)
  if (patch.note !== undefined && !["boss", "secretary"].includes(user.userRole)) {
    delete patch.note;
  }
  return ok({ meeting: serializeMeeting(await updateMeeting(id, patch, user), user) });
});

export const DELETE = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.delete");
  const { id } = await params;
  const existing = await getMeeting(id);
  assertMeetingAccess(existing, user, "manage");
  // بدنهٔ DELETE اختیاری است؛ اگر JSON معتبر نبود، لغو بدون دلیل انجام می‌شود
  let reason: string | undefined;
  try {
    reason = (await parseBody(req, cancelMeetingSchema)).reason;
  } catch {
    reason = undefined;
  }
  return ok({ meeting: serializeMeeting(await cancelMeeting(id, reason), user) });
});

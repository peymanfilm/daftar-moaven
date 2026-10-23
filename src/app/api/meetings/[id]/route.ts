// GET   /api/meetings/:id — جزئیات جلسه
// PATCH /api/meetings/:id — ویرایش جلسه
// DELETE /api/meetings/:id — لغو جلسه (حذف نرم: status=cancelled)

import { handler, ok, parseBody } from "@/server/http";
import { cancelMeetingSchema, updateMeetingSchema } from "@/server/validators";
import { cancelMeeting, getMeeting, updateMeeting } from "@/server/services/meetings";
import { requireUser } from "@/server/auth";
import { serializeMeeting } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  return ok({ meeting: serializeMeeting(await getMeeting(id), user) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const patch = await parseBody(req, updateMeetingSchema);
  // یادداشت محرمانه فقط توسط رئیس/مسئول دفتر قابل تغییر است (بقیه نمی‌توانند بازنویسی کنند)
  if (patch.note !== undefined && !["boss", "secretary"].includes(user.userRole)) {
    delete patch.note;
  }
  return ok({ meeting: serializeMeeting(await updateMeeting(id, patch), user) });
});

export const DELETE = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  // بدنهٔ DELETE اختیاری است؛ اگر JSON معتبر نبود، لغو بدون دلیل انجام می‌شود
  let reason: string | undefined;
  try {
    reason = (await parseBody(req, cancelMeetingSchema)).reason;
  } catch {
    reason = undefined;
  }
  return ok({ meeting: serializeMeeting(await cancelMeeting(id, reason), user) });
});

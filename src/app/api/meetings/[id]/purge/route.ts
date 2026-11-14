// POST /api/meetings/:id/purge — حذف فیزیکی و دائمی رویداد (فقط معاون/مسئول دفتر)
//
// «لغو» با «حذف دائمی» فرق دارد: لغو رکورد را با وضعیت لغوشده نگه می‌دارد؛
// این مسیر خود رکورد را از پایگاه داده پاک می‌کند (با تأیید دوم عنوان رویداد).

import { handler, ok, parseBody } from "@/server/http";
import { purgeMeetingSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getMeeting, purgeMeeting } from "@/server/services/meetings";
import { assertMeetingAccess, assertOfficeDecision } from "@/server/scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await requireUser();
  await assertPermission(user, "meetings.delete");
  const { id } = await params;
  // مجوز: دارندهٔ meetings.delete با دامنهٔ کامل (دفتر)؛ سازنده‌بودن برای حذف فیزیکی
  // کافی نیست (تاریخچهٔ سازمانی حساس است) و دامنهٔ محدودِ «ساختهٔ خود» هم بس نیست
  await assertOfficeDecision(user, "meetings.delete");
  const existing = await getMeeting(id);
  assertMeetingAccess(existing, user, "manage");
  const { confirmTitle } = await parseBody(req, purgeMeetingSchema);
  const result = await purgeMeeting(id, confirmTitle);
  return ok(result);
});

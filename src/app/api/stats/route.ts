// GET /api/stats — آمار و گزارش‌ها
//
// برای رئیس/مسئول دفتر: کل سازمان؛ برای مدیرکل/کارشناس: فقط دامنهٔ دید خودش
// (همان تکالیف و رویدادهای که در فهرست‌هایش می‌بیند) تا داشبورد برای همه معنا داشته باشد.

import { handler, ok } from "@/server/http";
import { getAdminStats } from "@/server/services/stats";
import { requireUser } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await requireUser();
  return ok(await getAdminStats(user));
});

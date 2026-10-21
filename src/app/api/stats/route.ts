// GET /api/stats — آمار و گزارش‌های مدیریتی (فقط رئیس/مسئول دفتر)

import { handler, ok } from "@/server/http";
import { getAdminStats } from "@/server/services/stats";
import { requireRole } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("boss", "secretary");
  return ok(await getAdminStats());
});

// POST /api/cron/sms — تیک زمان‌بند پیامک (برای کرون خارجی؛ زمان‌بند داخلی هم فعال است)
//
// اگر CRON_SECRET تنظیم شده باشد، هدر x-cron-secret باید مطابق آن باشد.

import { ok } from "@/server/http";
import { runSmsSchedulerTick } from "@/server/services/meeting-sms";
import { ApiError, handler } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const provided = req.headers.get("x-cron-secret");
    if (provided !== secret) {
      throw ApiError.unauthorized("کلید کرون نامعتبر است");
    }
  }
  const result = await runSmsSchedulerTick();
  return ok(result);
});

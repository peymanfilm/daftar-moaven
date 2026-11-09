// GET /api/sms/device/pending — برداشتن صف پیامک‌ها توسط دستگاه (پل دستگاه)
// احراز: هدر Authorization: Bearer <توکن دستگاه>

import { handler, ok, ApiError } from "@/server/http";
import { verifyDeviceToken } from "@/server/sms";
import { claimDevicePending } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  if (!(await verifyDeviceToken(req))) {
    throw ApiError.unauthorized("توکن دستگاه نامعتبر است");
  }
  const url = new URL(req.url);
  const limit = Number(url.searchParams.get("limit") ?? "10");
  const messages = await claimDevicePending(Number.isFinite(limit) ? limit : 10);
  return ok({ messages, serverTime: new Date().toISOString() });
});

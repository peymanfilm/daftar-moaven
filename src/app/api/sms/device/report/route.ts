// POST /api/sms/device/report — ثبت گزارش ارسال دستگاه (پل دستگاه)
// بدنه: { results: [{ id, ok, error?, providerMessageId? }] }

import { handler, ok, parseBody, ApiError } from "@/server/http";
import { deviceReportSchema } from "@/server/validators";
import { verifyDeviceToken } from "@/server/sms";
import { applyDeviceReport } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  if (!(await verifyDeviceToken(req))) {
    throw ApiError.unauthorized("توکن دستگاه نامعتبر است");
  }
  const body = await parseBody(req, deviceReportSchema);
  return ok(await applyDeviceReport(body.results));
});

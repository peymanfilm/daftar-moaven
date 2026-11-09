// GET /api/sms/device/status — وضعیت پل دستگاه (نقش دفتر: معاون / مسئول دفتر)

import { handler, ok } from "@/server/http";
import { requireRole } from "@/server/auth";
import { getSmsDeviceStatus } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireRole("boss", "secretary");
  return ok(await getSmsDeviceStatus());
});

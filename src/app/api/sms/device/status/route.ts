// GET /api/sms/device/status — وضعیت پل دستگاه (نقش دفتر: معاون / مسئول دفتر)

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getSmsDeviceStatus } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await assertPermission(await requireUser(), "settings.manage");
  return ok(await getSmsDeviceStatus());
});

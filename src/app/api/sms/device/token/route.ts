// POST /api/sms/device/token — عملیات پل دستگاه (نقش دفتر)
// { action: "enable" }     فعال‌سازی (در صورت نبود توکن می‌سازد)
// { action: "regenerate" } بازتولید توکن — توکن قبلی بی‌اعتبار می‌شود
// { action: "disable" }    غیرفعال‌سازی پل دستگاه

import { handler, ok, parseBody } from "@/server/http";
import { deviceTokenActionSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import {
  clearSmsDeviceToken,
  getOrCreateSmsDeviceToken,
  regenerateSmsDeviceToken,
} from "@/server/sms";
import { getSmsDeviceStatus } from "@/server/services/meeting-sms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");
  const { action } = await parseBody(req, deviceTokenActionSchema);

  if (action === "disable") {
    await clearSmsDeviceToken();
  } else if (action === "regenerate") {
    await regenerateSmsDeviceToken();
  } else {
    await getOrCreateSmsDeviceToken();
  }

  return ok(await getSmsDeviceStatus());
});

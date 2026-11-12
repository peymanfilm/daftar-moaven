// GET   /api/settings — تنظیمات دفتر
// PATCH /api/settings — ویرایش تنظیمات (فقط رئیس/مسئول دفتر)

import { handler, ok, parseBody } from "@/server/http";
import { updateSettingsSchema } from "@/server/validators";
import { getSettings, updateSettings } from "@/server/services/settings";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeSettings } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await requireUser();
  return ok({ settings: serializeSettings(await getSettings()) });
});

export const PATCH = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");
  const patch = await parseBody(req, updateSettingsSchema);
  return ok({ settings: serializeSettings(await updateSettings(patch)) });
});

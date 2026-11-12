// GET  /api/locations — فهرست مکان‌های برگزاری رویداد
// POST /api/locations — افزودن مکان (فقط رئیس/مسئول دفتر)

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createLocationSchema, locationListQuerySchema } from "@/server/validators";
import { countMeetingsByLocation, createLocation, listLocations } from "@/server/services/locations";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeLocation } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const filter = parseQuery(req, locationListQuerySchema);
  const locations = await listLocations(filter);

  // شمار رویدادها پیوندخورده فقط برای نقش‌های مدیریتی محاسبه می‌شود (کار اضافه برای بقیه لازم نیست)
  const isAdmin = user.userRole === "boss" || user.userRole === "secretary";
  const counts = isAdmin ? await countMeetingsByLocation() : {};

  return ok({
    locations: locations.map((l) => ({ ...serializeLocation(l), meetingCount: counts[l.id] ?? 0 })),
  });
});

export const POST = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");
  const input = await parseBody(req, createLocationSchema);
  return ok({ location: serializeLocation(await createLocation(input)) }, 201);
});

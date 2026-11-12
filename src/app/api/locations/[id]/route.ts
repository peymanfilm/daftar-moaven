// GET    /api/locations/:id — جزئیات مکان
// PATCH  /api/locations/:id — ویرایش مکان (رئیس/مسئول دفتر)
// DELETE /api/locations/:id — غیرفعال‌سازی مکان (حذف نرم — حفظ سابقه)

import { handler, ok, parseBody } from "@/server/http";
import { updateLocationSchema } from "@/server/validators";
import {
  activateLocation,
  deactivateLocation,
  getLocation,
  updateLocation,
} from "@/server/services/locations";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeLocation } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  await assertPermission(await requireUser(), "settings.manage");
  const { id } = await params;
  return ok({ location: serializeLocation(await getLocation(id)) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  await assertPermission(await requireUser(), "settings.manage");
  const { id } = await params;
  const patch = await parseBody(req, updateLocationSchema);

  // فعال‌سازی مجدد از مسیر PATCH هم ممکن است (بدون endpoint جدا)
  if (patch.isActive === true && Object.keys(patch).length === 1) {
    return ok({ location: serializeLocation(await activateLocation(id)) });
  }

  return ok({ location: serializeLocation(await updateLocation(id, patch)) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  await assertPermission(await requireUser(), "settings.manage");
  const { id } = await params;
  return ok({ location: serializeLocation(await deactivateLocation(id)) });
});

// GET  /api/settings/app-release — نسخهٔ فعال + تاریخچهٔ انتشارها
// POST /api/settings/app-release — انتشار نسخهٔ جدید اپ موبایل (اجبار به‌روزرسانی)
//
// هر انتشار جدید، انتشار قبلی را غیرفعال می‌کند (فقط یک نسخهٔ فعال).
// نسخه باید با versionName در android/app/build.gradle یکی باشد.

import { handler, ok, parseBody } from "@/server/http";
import { appReleasePublishSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import {
  getActiveAppRelease,
  listAppReleases,
  publicReleaseView,
  publishAppRelease,
} from "@/server/services/app-release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  await assertPermission(await requireUser(), "settings.manage");
  const [current, history] = await Promise.all([getActiveAppRelease(), listAppReleases()]);
  return ok({
    current: publicReleaseView(current),
    history: history.map((r) => ({
      version: r.version,
      minVersion: r.minVersion,
      force: r.force,
      active: r.active,
      apkUrl: r.apkUrl,
      publishedAt: r.publishedAt.toISOString(),
      publishedByName: r.publishedByName,
    })),
  });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "settings.manage");
  const input = await parseBody(req, appReleasePublishSchema);
  const release = await publishAppRelease(input, { id: user.id, name: user.name });
  return ok({ current: publicReleaseView(release) });
});

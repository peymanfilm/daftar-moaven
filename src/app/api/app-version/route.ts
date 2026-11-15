// GET /api/app-version — نسخهٔ فعال اپ موبایل (عمومی، بدون نیاز به ورود)
//
// گیت به‌روزرسانی اپ موبایل این را هنگام اجرا و پس از هر resume می‌خواند؛
// باید بدون نشست هم پاسخ دهد تا اپِ قدیمیِ خروج‌شده هم مجبور به آپدیت شود.
// هیچ دادهٔ حساسی برنمی‌گردد — فقط نسخه، لینک دانلود و شرح تغییرات.

import { handler, ok } from "@/server/http";
import { getActiveAppRelease, publicReleaseView } from "@/server/services/app-release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const release = await getActiveAppRelease();
  return ok({ release: publicReleaseView(release) });
});

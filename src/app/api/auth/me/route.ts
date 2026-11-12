// GET /api/auth/me — کاربر واردشده + شناسهٔ مجوزهای مؤثر (برای منوها و «دسترسی‌های من»)
// مجوزها از دیتابیس (کش نسخه‌دار) خوانده می‌شوند، نه آرایهٔ ثابت کد.

import { handler, ok } from "@/server/http";
import { currentUser } from "@/server/auth";
import { effectivePermissionIds } from "@/server/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await currentUser();
  const permissions = user ? await effectivePermissionIds(user) : [];
  return ok({ user, permissions });
});

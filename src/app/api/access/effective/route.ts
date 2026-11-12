// GET /api/access/effective — دسترسی مؤثر «خود کاربر واردشده»
// بدون گیت نقشی: هر کاربر احرازشده فقط اطلاعات خودش را می‌بیند؛
// اطلاعات نقش و مجوز دیگران از این مسیر قابل دریافت نیست.

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { effectiveForUser } from "@/server/services/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await requireUser();
  return ok(await effectiveForUser(user));
});

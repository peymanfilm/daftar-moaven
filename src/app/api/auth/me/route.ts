// GET /api/auth/me — کاربر واردشده (برای بازیابی نشست در کلاینت)

import { handler, ok } from "@/server/http";
import { currentUser } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await currentUser();
  return ok({ user });
});

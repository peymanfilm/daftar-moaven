// POST /api/access/check — ارزیابی مجوز روی یک رکورد مشخص (خود کاربر)
// تفکیک «مجوز کلی» از «مجوز روی رکورد خاص»: اول مجوز نقش، سپس همان قواعد
// مالکیت/رابطهٔ scope.ts روی رکورد واقعی — بدون افشای دادهٔ رکورد.

import { handler, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth";
import { checkOnRecord } from "@/server/services/access";
import { accessCheckSchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, accessCheckSchema);
  return ok(await checkOnRecord(user, input));
});

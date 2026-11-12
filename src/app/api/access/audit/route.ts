// GET /api/access/audit — تاریخچهٔ تغییرات نقش و مجوز (فقط معاون، فقط‌خواندنی)
// گیت: access.audit.read — از هیچ مسیری قابل ویرایش یا حذف نیست

import { handler, ok, parseQuery } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { listAudit } from "@/server/services/access";
import { auditQuerySchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "access.audit.read");
  const q = parseQuery(req, auditQuerySchema);
  return ok(await listAudit(q));
});

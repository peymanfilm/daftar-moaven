// GET /api/access/roles — ماتریس نقش‌ها و مجوزها + وضعیت قفل‌ها + شمار کاربران
// گیت: access.roles.read

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getAccessOverview } from "@/server/services/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const user = await requireUser();
  await assertPermission(user, "access.roles.read");
  return ok(await getAccessOverview());
});

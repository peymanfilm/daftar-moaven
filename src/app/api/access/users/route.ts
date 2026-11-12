// GET /api/access/users — فهرست مدیریتی کاربران و نقش‌ها (فقط معاون)
// گیت: access.users.read — نمایش نقش، وضعیت فعال و آخرین تغییر نقش

import { handler, ok, parseQuery } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { listAccessUsers } from "@/server/services/access";
import { accessUserListQuerySchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "access.users.read");
  const filter = parseQuery(req, accessUserListQuerySchema);
  return ok({ users: await listAccessUsers(filter) });
});

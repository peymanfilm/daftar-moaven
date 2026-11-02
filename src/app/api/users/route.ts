// GET  /api/users — فهرست کاربران (همهٔ نقش‌ها می‌بینند؛ شماره فقط برای مدیریت)
// POST /api/users — افزودن کاربر (فقط رئیس/مسئول دفتر)

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createUserSchema, userListQuerySchema } from "@/server/validators";
import { createUser, listUsers } from "@/server/services/users";
import { requireRole, requireUser } from "@/server/auth";
import { serializePublicUser, serializeUser, toUserShape } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** نقش‌هایی که شمارهٔ همراه و وضعیت فعال را می‌بینند */
const ADMIN_ROLES = ["boss", "secretary"] as const;

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const filter = parseQuery(req, userListQuerySchema);
  const users = await listUsers(filter);

  const isAdmin = (ADMIN_ROLES as readonly string[]).includes(user.userRole);
  return ok({ users: users.map((u) => (isAdmin ? serializeUser(toUserShape(u)) : serializePublicUser(toUserShape(u)))) });
});

export const POST = handler(async (req: Request) => {
  await requireRole("boss", "secretary");
  const input = await parseBody(req, createUserSchema);
  return ok({ user: serializeUser(toUserShape(await createUser(input))) }, 201);
});

// GET  /api/users — فهرست کاربران (همهٔ نقش‌ها می‌بینند؛ شماره فقط برای مدیریت)
// POST /api/users — افزودن کاربر (مجوز: users.manage)
// گیت داینامیک: مجوز از جدول role_permissions خوانده می‌شود؛
// فهرست حداقلی برای انتخاب شرکت‌کننده/دریافت‌کننده دست‌نخورده می‌ماند.

import { handler, ok, parseBody, parseQuery } from "@/server/http";
import { createUserSchema, userListQuerySchema } from "@/server/validators";
import { createUser, listUsers } from "@/server/services/users";
import { requireUser } from "@/server/auth";
import { canRole, assertPermission } from "@/server/access";
import { serializePublicUser, serializeUser, toUserShape } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req: Request) => {
  const user = await requireUser();
  const filter = parseQuery(req, userListQuerySchema);
  const users = await listUsers(filter);

  // مدیریت‌دیدن (شمارهٔ همراه و وضعیت فعال) = مجوز users.manage از دیتابیس
  const isAdmin = await canRole(user.userRole, "users.manage");
  return ok({ users: users.map((u) => (isAdmin ? serializeUser(toUserShape(u)) : serializePublicUser(toUserShape(u)))) });
});

export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  await assertPermission(user, "users.manage");
  const input = await parseBody(req, createUserSchema);
  return ok({ user: serializeUser(toUserShape(await createUser(input))) }, 201);
});

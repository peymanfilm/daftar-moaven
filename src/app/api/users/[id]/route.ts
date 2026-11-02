// GET   /api/users/:id — جزئیات کاربر
// PATCH /api/users/:id — ویرایش کاربر (رئیس/مسئول دفتر)
// DELETE /api/users/:id — غیرفعال‌سازی کاربر (حذف نرم — حفظ تاریخچه)

import { handler, ok, parseBody } from "@/server/http";
import { updateUserSchema } from "@/server/validators";
import { deactivateUser, getUser, revokeUserSessions, updateUser } from "@/server/services/users";
import { requireRole } from "@/server/auth";
import { serializeUser, toUserShape } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  await requireRole("boss", "secretary");
  const { id } = await params;
  return ok({ user: serializeUser(toUserShape(await getUser(id))) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  await requireRole("boss", "secretary");
  const { id } = await params;
  const patch = await parseBody(req, updateUserSchema);
  const user = await updateUser(id, patch);

  // تغییر رمز یا غیرفعال‌سازی باید نشست‌های فعال را باطل کند
  if (patch.password || patch.isActive === false) await revokeUserSessions(id);

  return ok({ user: serializeUser(toUserShape(user)) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  await requireRole("boss", "secretary");
  const { id } = await params;
  const user = await deactivateUser(id);
  await revokeUserSessions(id);
  return ok({ user: serializeUser(toUserShape(user)) });
});

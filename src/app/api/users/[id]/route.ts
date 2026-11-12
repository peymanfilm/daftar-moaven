// GET   /api/users/:id — جزئیات کاربر (مجوز: users.manage)
// PATCH /api/users/:id — ویرایش کاربر (مجوز: users.manage) — بدون تغییر نقش
// DELETE /api/users/:id — غیرفعال‌سازی کاربر (حذف نرم — حفظ تاریخچه)
//
// نکتهٔ امنیتی: فیلد userRole در این مسیر هرگز پذیرفته نمی‌شود؛ تغییر نقش فقط
// از PATCH /api/access/users/:id/role (با دلیل و تاریخچه و ابطال نشست) انجام می‌شود.

import { handler, ok, ApiError } from "@/server/http";
import { updateUserSchema } from "@/server/validators";
import { deleteUser, getUser, revokeUserSessions, updateUser } from "@/server/services/users";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeUser, toUserShape } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const GET = handler(async (_req: Request, { params }: Params) => {
  await assertPermission(await requireUser(), "users.manage");
  const { id } = await params;
  return ok({ user: serializeUser(toUserShape(await getUser(id))) });
});

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const user = await requireUser();
  await assertPermission(user, "users.manage");
  const { id } = await params;

  // بدنه یک‌بار خوانده می‌شود: اگر userRole در آن باشد — حتی از فرم‌های قدیمی — رد صریح
  let raw: unknown = null;
  try {
    raw = await req.json();
  } catch {
    raw = null;
  }
  if (raw && typeof raw === "object" && "userRole" in (raw as Record<string, unknown>)) {
    throw ApiError.forbidden("تغییر نقش فقط از بخش کنترل دسترسی و فقط توسط معاون انجام می‌شود");
  }
  const patch = updateUserSchema.parse(raw);
  const updated = await updateUser(id, patch);

  // تغییر رمز یا غیرفعال‌سازی باید نشست‌های فعال را باطل کند
  if (patch.password || patch.isActive === false) await revokeUserSessions(id);

  return ok({ user: serializeUser(toUserShape(updated)) });
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const actor = await requireUser();
  await assertPermission(actor, "users.manage");
  const { id } = await params;
  const result = await deleteUser(id, actor.id);
  return ok(result);
});

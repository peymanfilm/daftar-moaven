// POST /api/users/:id/restore — بازیابی کاربر بایگانی‌شده (حذف نرم)

import { handler, ok } from "@/server/http";
import { restoreUser } from "@/server/services/users";
import { requireRole } from "@/server/auth";
import { serializeUser, toUserShape } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export const POST = handler(async (_req: Request, { params }: Params) => {
  await requireRole("boss", "secretary");
  const { id } = await params;
  return ok({ user: serializeUser(toUserShape(await restoreUser(id))) });
});

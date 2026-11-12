// PATCH /api/access/users/:id/role — تخصیص نقش کاربر (فقط معاون)
// گیت: access.users.assign_role
// تراکنش: حفاظت آخرین معاون فعال → تغییر نقش → ابطال نشست‌های هدف → تاریخچه → bump نسخه
// نقش کاربر فقط از این مسیر تغییر می‌کند؛ PATCH عمومی /api/users/:id فیلد userRole را رد می‌کند.

import { handler, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { changeUserRole } from "@/server/services/access";
import { roleAssignSchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = handler(
  async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const actor = await requireUser();
    await assertPermission(actor, "access.users.assign_role");
    const { id } = await params;
    const input = await parseBody(req, roleAssignSchema);
    return ok(await changeUserRole(actor, id, input.role, input.reason));
  },
);

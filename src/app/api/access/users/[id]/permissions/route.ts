// PATCH /api/access/users/:id/permissions — اعطا/سلب مجوز برای کاربر خاص (اورراید)
// گیت: access.users.set_permissions
// تراکنش: اعتبارسنجی + حفاظت کنسول → ثبت/حذف اورراید → تاریخچه → ابطال نشست‌های هدف → bump نسخه
// اورراید مقدم بر مجوز نقش است؛ بازگشت به مجوز نقش = حذف اورراید.

import { handler, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { patchUserPermissions } from "@/server/services/access";
import { rolePermissionPatchSchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = handler(
  async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
    const actor = await requireUser();
    await assertPermission(actor, "access.users.set_permissions");
    const { id } = await params;
    const input = await parseBody(req, rolePermissionPatchSchema);
    return ok(await patchUserPermissions(actor, id, input.changes, input.version, input.reason));
  },
);

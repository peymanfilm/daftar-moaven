// PATCH /api/access/roles/:role/permissions — تغییر مجوزهای غیرقفل یک نقش
// گیت: access.roles.update_permissions | مجوز قفل → ۴۲۲ با دلیل فارسی
// نسخهٔ انتطاری: اگر نسخهٔ کلاینت عقب باشد → ۴۰۹ (بدون بازنویسی بی‌اطلاع)

import { handler, ok, parseBody } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission, invalidateAccessSnapshot } from "@/server/access";
import { patchRolePermissions } from "@/server/services/access";
import { rolePermissionPatchSchema } from "@/server/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = handler(
  async (req: Request, { params }: { params: Promise<{ role: string }> }) => {
    const actor = await requireUser();
    await assertPermission(actor, "access.roles.update_permissions");
    const { role } = await params;
    const input = await parseBody(req, rolePermissionPatchSchema);
    const result = await patchRolePermissions(actor, role, input.changes, input.version, input.reason);
    invalidateAccessSnapshot();
    return ok(result);
  },
);

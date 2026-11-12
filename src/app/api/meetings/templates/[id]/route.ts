// PATCH /api/meetings/templates/[id] — ویرایش الگو (سازندهٔ الگو یا دفتر)
// DELETE /api/meetings/templates/[id] — حذف الگو (سازندهٔ الگو یا دفتر)
// الگو فقط دادهٔ قابل استفادهٔ مجدد را نگه می‌دارد؛ رویدادهای ساخته‌شده از آن
// snapshot مستقل دارند و با ویرایش/حذف الگو هیچ تغییری نمی‌کنند.

import { handler, ok, parseBody } from "@/server/http";
import { meetingTemplateCreateSchema } from "@/server/validators";
import { deleteTemplate, updateTemplate } from "@/server/services/meeting-templates";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { serializeTemplate } from "@/server/serializers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = handler(
  async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    await assertPermission(user, "meetings.update");
    const { id } = await ctx.params;
    const input = await parseBody(req, meetingTemplateCreateSchema);
    const template = await updateTemplate(id, input, user);
    return ok({ template: serializeTemplate(template) });
  },
);

export const DELETE = handler(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    await assertPermission(user, "meetings.update");
    const { id } = await ctx.params;
    const result = await deleteTemplate(id, user);
    return ok(result);
  },
);

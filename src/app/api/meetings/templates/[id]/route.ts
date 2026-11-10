// DELETE /api/meetings/templates/[id] — حذف الگو (سازندهٔ الگو یا دفتر)

import { handler, ok } from "@/server/http";
import { deleteTemplate } from "@/server/services/meeting-templates";
import { requireUser } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const DELETE = handler(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    const user = await requireUser();
    const { id } = await ctx.params;
    const result = await deleteTemplate(id, user);
    return ok(result);
  },
);

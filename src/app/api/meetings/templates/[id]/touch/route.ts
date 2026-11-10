// POST /api/meetings/templates/[id]/touch — ثبت استفاده از الگو (مرتب‌سازی بر اساس کاربرد)

import { handler, ok } from "@/server/http";
import { touchTemplate } from "@/server/services/meeting-templates";
import { requireUser } from "@/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(
  async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
    await requireUser();
    const { id } = await ctx.params;
    const result = await touchTemplate(id);
    return ok(result);
  },
);

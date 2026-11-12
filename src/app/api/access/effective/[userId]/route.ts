// GET /api/access/effective/:userId — دسترسی مؤثر کاربر دیگر (فقط معاون)
// گیت: access.users.read — مبنای «مشاهدهٔ دسترسی مؤثر» در صفحهٔ کاربران و نقش‌ها

import { handler, ok } from "@/server/http";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { effectiveForUser } from "@/server/services/access";
import { prisma } from "@/lib/db";
import { ApiError } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(
  async (_req: Request, { params }: { params: Promise<{ userId: string }> }) => {
    const viewer = await requireUser();
    await assertPermission(viewer, "access.users.read");
    const { userId } = await params;
    const user = await prisma.user.findFirst({
      where: { id: userId },
      select: { id: true, name: true, roleTitle: true, userRole: true, isActive: true },
    });
    if (!user) throw ApiError.notFound("کاربر یافت نشد");
    return ok(await effectiveForUser(user));
  },
);

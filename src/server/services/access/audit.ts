// ناحیهٔ تاریخچه (فقط‌ثبت) — از access.ts جدا شده (طرح تقسیم، ردیف ۲۱)
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getPermission } from "../../permissions";
import { isExecutorOf } from "../../scope";

// ─────────────────────────── تاریخچه ───────────────────────────

export interface AuditQuery {
  take?: number;
  skip?: number;
  action?: string;
}

export interface AuditRow {
  id: string;
  action: string;
  actorName: string | null;
  actorRole: string | null;
  targetUserName: string | null;
  targetRole: string | null;
  permissionId: string | null;
  permissionTitle: string | null;
  before: unknown;
  after: unknown;
  reason: string | null;
  at: number;
}

export async function listAudit(query: AuditQuery): Promise<{ rows: AuditRow[]; total: number }> {
  const where: Prisma.AccessAuditWhereInput = query.action ? { action: query.action } : {};
  const [rows, total] = await Promise.all([
    prisma.accessAudit.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: Math.min(query.take ?? 50, 200),
      skip: query.skip ?? 0,
    }),
    prisma.accessAudit.count({ where }),
  ]);
  return {
    rows: rows.map((r) => ({
      id: r.id,
      action: r.action,
      actorName: r.actorName,
      actorRole: r.actorRole,
      targetUserName: r.targetUserName,
      targetRole: r.targetRole,
      permissionId: r.permissionId,
      permissionTitle: r.permissionId ? (getPermission(r.permissionId)?.title ?? null) : null,
      before: r.before,
      after: r.after,
      reason: r.reason,
      at: r.createdAt.getTime(),
    })),
    total,
  };
}

/** ابزار کوچک برای UI — آیا این کاربر مجری این تکلیف است؟ */
export { isExecutorOf };

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { keyToDateUTC } from "../../date";
import type { CreateAssignmentInput } from "../../validators";

// ---------------- ساخت/به‌روزرسانی اسناد اختصاصی (ابلاغیه / دستور شفاهی) ----------------

type CorrInfoInput = NonNullable<CreateAssignmentInput["corr"]>;
type CouncilInfoInput = NonNullable<CreateAssignmentInput["council"]>;
type VerbalInfoInput = NonNullable<CreateAssignmentInput["verbal"]>;
type CircularInfoInput = NonNullable<CreateAssignmentInput["circular"]>;
type CircularRecipientInput = CircularInfoInput["recipients"][number];

/** دادهٔ ایجاد/به‌روزرسانی VerbalDoc از بارfare اختصاصی کلاینت.
 *  ثبت‌کننده همیشه کاربر واردشدهٔ سمت سرور است — مقدار کلاینت قابل اعتماد نیست. */
export function verbalDocData(
  v: VerbalInfoInput | null | undefined,
  context: string | null | undefined,
  orderMin: number | null | undefined,
  actorId: string,
) {
  return {
    context: context ?? null,
    orderMin: v?.issueTime ?? orderMin ?? null,
    ...(v
      ? {
          issuerLabel: v.issuerLabel,
          ...(v.issuerPersonId ? { issuerPersonId: v.issuerPersonId } : {}),
          receiverLabel: v.receiverLabel,
          ...(v.receiverPersonId ? { receiverPersonId: v.receiverPersonId } : {}),
          registrantPersonId: actorId,
          issueDate: keyToDateUTC(v.issueDateKey),
          ...(v.executionResult ? { executionResult: v.executionResult } : {}),
          ...(v.completionDateKey ? { completionDate: keyToDateUTC(v.completionDateKey) } : {}),
        }
      : {}),
  };
}

/** رکوردهای مخاطبان ابلاغیه — با فیلتر شناسه‌های تکراری.
 *  `isInternal` از دیتابیس تشخیص داده می‌شود: فقط مخاطبی که هویت او در سامانه
 *  معلوم است می‌تواند رؤیت/اقدام ثبت کند؛ مخاطب خارجی همیشه false می‌ماند. */
export async function resolveRecipientsCreate(recs: CircularRecipientInput[], db: Prisma.TransactionClient = prisma) {
  const unique = new Map<string, CircularRecipientInput>();
  for (const r of recs) if (!unique.has(r.personId)) unique.set(r.personId, r);
  const ids = [...unique.keys()];
  const known = ids.length
    ? new Set(
        (await db.user.findMany({ where: { id: { in: ids } }, select: { id: true } })).map(
          (u) => u.id,
        ),
      )
    : new Set<string>();
  return [...unique.values()].map((r) => ({
    personId: r.personId,
    name: r.name ?? null,
    role: r.role ?? null,
    ackStatus: r.ackStatus,
    acknowledgedAt: r.ackStatus === "not_acknowledged" ? null : new Date(),
    isInternal: known.has(r.personId),
  }));
}

/** دادهٔ ایجاد MemoDoc از بار اختصاصی کلاینت */
export function memoDocData(
  c: CircularInfoInput | null | undefined,
  context: string | null | undefined,
  recipients?: Awaited<ReturnType<typeof resolveRecipientsCreate>>,
) {
  return {
    context: context ?? null,
    ...(c
      ? {
          description: c.description,
          source: c.source,
          publishDate: keyToDateUTC(c.publishDateKey),
          needsAction: c.needsAction,
          ...(c.result ? { result: c.result } : {}),
          ...(c.completionDateKey ? { completionDate: keyToDateUTC(c.completionDateKey) } : {}),
          planTitle: c.planTitle || null,
          steps: (c.steps ?? []) as unknown as Prisma.InputJsonValue,
          ...(c.clauses ? { clauses: c.clauses as unknown as Prisma.InputJsonValue } : {}),
          recipients: { create: recipients ?? [] },
        }
      : {}),
  };
}

/** پیشرفت محاسبه‌شده از نسبت مراحل انجام‌شده — null یعنی مرحله‌ای تعریف نشده */
export function councilProgress(c?: CouncilInfoInput | null): number | null {
  const steps = c?.steps ?? [];
  if (steps.length === 0) return null;
  return Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
}

/** پیشرفت ابلاغیه از مراحل طرح — null یعنی مرحله‌ای تعریف نشده */
export function memoProgress(c?: CircularInfoInput | null): number | null {
  const steps = c?.steps ?? [];
  if (steps.length === 0) return null;
  return Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
}

/** دادهٔ ایجاد/به‌روزرسانی CouncilDoc از بار اختصاصی مصوبه */
export function councilDocData(c?: CouncilInfoInput | null, context?: string | null) {
  return {
    context: context ?? null,
    ...(c
      ? {
          subject: c.subject || null,
          text: c.text || null,
          authority: c.authority || null,
          adoptedDate: c.adoptedDateKey ? keyToDateUTC(c.adoptedDateKey) : null,
          meetingId: c.meetingId ?? null,
          planTitle: c.planTitle || null,
          steps: (c.steps ?? []) as unknown as Prisma.InputJsonValue,
          obstacles: c.obstacles ?? null,
          finalResult: c.finalResult ?? null,
        }
      : {}),
  };
}
/** دادهٔ ایجاد/به‌روزرسانی NoteDoc از بار اختصاصی مکاتبه */
export function corrDocData(c?: CorrInfoInput | null, context?: string | null) {
  return {
    context: context ?? null,
    ...(c
      ? {
          sender: c.sender || null,
          receiver: c.receiver || null,
          corrKind: c.corrKind,
          needsReply: c.needsReply,
          replyDate: c.replyDateKey ? keyToDateUTC(c.replyDateKey) : null,
          replyNote: c.replyNote ? c.replyNote : null,
        }
      : {}),
  };
}

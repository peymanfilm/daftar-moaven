// پیوست/مستندات، پیگیری‌ها و طرح مراحل ابلاغیه — تفکیک‌شده از mutations.ts
// (فقط جابه‌جایی، بدون تغییر منطق)
import type { AssignmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { keyToDateUTC } from "../../date";
import type { MemoClausesInput, MemoPlanStepsInput } from "../../validators";
import type { AuthUser } from "../../auth";
import { assignmentInclude, type AssignmentWithRelations } from "./includes";
import { getAssignment } from "./queries";
import { assertCanAct, isDecisionMaker } from "./mutations.shared";
// ---------------- پیوست/مستندات و پیگیری‌ها ----------------
// کنترل دسترسی این بخش در همین لایه اعمال می‌شود (نه فقط در رابط کاربری):
//   • مشاهده: فقط ذی‌نفعان تکلیف (رئیس/مسئول دفتر + مجری اصلی + رونوشت‌ها)
//   • افزودن/حذف: فقط دبیرخانه (رئیس/مسئول دفتر) و مجری اصلی

/** ذی‌نفع تکلیف — مبنای دسترسی به مستندات و پیگیری‌ها */
export function isStakeholder(a: AssignmentWithRelations, user: AuthUser): boolean {
  return (
    isDecisionMaker(user) ||
    a.mainDgId === user.id ||
    a.executors.some((e) => e.userId === user.id) ||
    a.cc.some((c) => c.userId === user.id)
  );
}

function assertStakeholder(a: AssignmentWithRelations, user: AuthUser): void {
  if (!isStakeholder(a, user)) {
    throw ApiError.forbidden("این بخش فقط برای ذی‌نفعان تکلیف در دسترس است");
  }
}

function assertCanEditDocs(a: AssignmentWithRelations, user: AuthUser): void {
  if (isDecisionMaker(user) || a.mainDgId === user.id || a.executors.some((e) => e.userId === user.id)) return;
  throw ApiError.forbidden("افزودن یا حذف مستند فقط برای دبیرخانه و مجری مجاز است");
}

/** انتخاب فیلدهای سازندهٔ پیوست/پیگیری (بدون دادهٔ حساس) */
const actorSelect = { select: { id: true, name: true, roleTitle: true } } as const;

export async function listAttachments(assignmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertStakeholder(a, user);
  return prisma.assignmentAttachment.findMany({
    where: { assignmentId },
    include: { createdBy: actorSelect },
    orderBy: { createdAt: "desc" },
  });
}

export async function createAttachment(
  assignmentId: string,
  input: { kind: "link" | "reference"; title: string; url?: string | null; refNo?: string | null; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(assignmentId);
  assertCanEditDocs(a, user);
  return prisma.assignmentAttachment.create({
    data: {
      assignmentId,
      kind: input.kind,
      title: input.title,
      url: input.url ?? null,
      refNo: input.refNo ?? null,
      note: input.note ?? null,
      createdById: user.id,
    },
    include: { createdBy: actorSelect },
  });
}

export async function deleteAttachment(assignmentId: string, attachmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertCanEditDocs(a, user);
  const att = await prisma.assignmentAttachment.findUnique({ where: { id: attachmentId } });
  if (!att || att.assignmentId !== assignmentId) throw ApiError.notFound("مستند یافت نشد");
  await prisma.assignmentAttachment.delete({ where: { id: attachmentId } });
  return { deleted: true as const };
}

export async function listFollowUps(assignmentId: string, user: AuthUser) {
  const a = await getAssignment(assignmentId);
  assertStakeholder(a, user);
  return prisma.assignmentFollowUp.findMany({
    where: { assignmentId },
    include: { createdBy: actorSelect },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * ویرایش طرح و مراحل (فازبندی) ابلاغیه — مجریان (مدیرکل‌ها) و دفتر.
 * هر مدیرکلِ مجری می‌تواند مراحل طرح را بنویسد و وضعیت انجام هر مرحله را ثبت کند؛
 * پیشرفت تکلیف از نسبت مراحل انجام‌شده محاسبه و هم‌گام می‌شود تا در همهٔ صفحات
 * «در چه مرحله‌ای هستیم» یکدست دیده شود. تغییر به‌عنوان رویداد ثبت می‌شود.
 */
export async function updateMemoPlanSteps(
  id: string,
  input: MemoPlanStepsInput,
  user: AuthUser,
) {
  const a = await getAssignment(id);
  assertCanAct(a, user);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.badRequest("طرح و مراحل فقط روی ابلاغیه‌ها قابل ویرایش است");
  }
  const doneCount = input.steps.filter((s) => s.done).length;
  const progress = input.steps.length
    ? Math.round((doneCount / input.steps.length) * 100)
    : null;
  const planTitle = input.planTitle || a.memoDoc.planTitle || null;
  return prisma.$transaction(async (tx) => {
    return tx.assignment.update({
      where: { id },
      data: {
        memoDoc: {
          update: {
            planTitle: input.planTitle || null,
            steps: input.steps as unknown as Prisma.InputJsonValue,
          },
        },
        ...(progress !== null ? { progress } : {}),
        events: {
          create: {
            action: "progress",
            detail: input.steps.length
              ? `به‌روزرسانی طرح «${planTitle ?? "بدون عنوان"}» — فاز ${doneCount}/${input.steps.length}${progress !== null ? ` — پیشرفت ${progress}٪` : ""}`
              : `به‌روزرسانی طرح «${planTitle ?? "بدون عنوان"}» — مراحل حذف شد`,
            actorId: user.id,
          },
        },
      },
      include: assignmentInclude,
    });
  });
}

/**
 * جایگزینی بندهای ابلاغیه — فرم «ثبت ابلاغیه» (ویرایش بندها).
 * عمداً از PATCH کامل ابلاغیه جداست: با ارسال دوبارهٔ شیء circular گیرندگان و
 * وضعیت رسید هر نفر بازنشانی می‌شود؛ این مسیر فقط بندها را می‌نویسد و به‌عنوان
 * رویداد ثبت می‌کند. دسترسی: همان مجوز ویرایش تکلیف (assignments.update).
 */
export async function updateMemoClauses(id: string, input: MemoClausesInput, user: AuthUser) {
  const a = await getAssignment(id);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.badRequest("بندها فقط روی ابلاغیه‌ها قابل ویرایش است");
  }
  const count = input.clauses.length;
  return prisma.$transaction(async (tx) => {
    return tx.assignment.update({
      where: { id },
      data: {
        memoDoc: {
          update: {
            clauses: input.clauses as unknown as Prisma.InputJsonValue,
            ...(input.publishDateKey ? { publishDate: keyToDateUTC(input.publishDateKey) } : {}),
          },
        },
        events: {
          create: {
            action: "progress",
            detail: count
              ? `بندهای ابلاغیه به‌روزرسانی شد — ${count} بند`
              : "بندهای ابلاغیه حذف شد",
            actorId: user.id,
          },
        },
      },
      include: assignmentInclude,
    });
  });
}

/**
 * ثبت پیگیری: یک یادداشت تاریخ‌دار روی تکلیف + به‌روزرسانی «آخرین اقدام».
 * اگر درصد پیشرفت هم داده شود، همان چرخهٔ موجود به‌روزرسانی می‌شود (۱۰۰٪ → انتظار اختتام).
 * موعد پیگیری بعدی اختیاری است و روی followUpDate تکلیف می‌نشیند.
 */
export async function addFollowUp(
  assignmentId: string,
  input: { note: string; progress?: number | null; dueDateKey?: string | null },
  user: AuthUser,
) {
  const current = await getAssignment(assignmentId);
  assertCanAct(current, user);
  if (current.status === "archived") {
    throw ApiError.conflict("تکلیف بایگانی‌شده قابل پیگیری نیست");
  }

  const nextStatus: AssignmentStatus =
    input.progress != null && input.progress >= 100 ? "awaiting_closure" : current.status;

  return prisma.$transaction(async (tx) => {
    const created = await tx.assignmentFollowUp.create({
      data: {
        assignmentId,
        note: input.note,
        progress: input.progress ?? null,
        dueDate: input.dueDateKey ? keyToDateUTC(input.dueDateKey) : null,
        createdById: user.id,
      },
      include: { createdBy: actorSelect },
    });

    await tx.assignment.update({
      where: { id: assignmentId },
      data: {
        lastAction: input.note,
        ...(input.progress != null ? { progress: input.progress } : {}),
        ...(input.dueDateKey ? { followUpDate: keyToDateUTC(input.dueDateKey) } : {}),
        status: nextStatus,
        ...(input.progress != null
          ? {
              events: {
                create: {
                  action: "progress",
                  detail: `پیگیری با پیشرفت ${input.progress}٪ — ${input.note}`,
                  actorId: user.id,
                },
              },
            }
          : {}),
      },
    });

    return created;
  });
}

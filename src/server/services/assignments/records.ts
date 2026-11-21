// رکوردهای جانبی تکلیف: رؤیت/اقدام مخاطبان ابلاغیه، پیوست‌ها، پیگیری‌ها و طرح مراحل —
// تفکیک‌شده از mutations.ts (فاز دوم)؛ فقط جابه‌جایی کد، بدون تغییر منطق.
import type { AssignmentStatus, MemoAckStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { keyToDateUTC } from "../../date";
import type { MemoPlanStepsInput } from "../../validators";
import type { AuthUser } from "../../auth";
import { assignmentInclude, type AssignmentWithRelations } from "./includes";
import { getAssignment } from "./queries";
import { assertCanAct, isDecisionMaker } from "./mutations";

// ---------------- رؤیت ابلاغیه ----------------

/** ثبت رؤیت/رد یک مخاطب ابلاغیه — خودِ مخاطب یا دبیرخانه */
export async function ackCircular(
  id: string,
  input: { personId: string; ackStatus: MemoAckStatus; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(id);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.conflict("این تکلیف ابلاغیه نیست و وضعیت رؤیت ندارد");
  }
  const isSelf = input.personId === user.id;
  if (!isSelf && !isDecisionMaker(user)) {
    throw ApiError.forbidden("فقط خودِ مخاطب یا دبیرخانه می‌تواند رؤیت ثبت کند");
  }
  // قاعده: رؤیت فقط برای مخاطبی ثبت می‌شود که هویت او در سامانه معلوم است.
  // مخاطب خارجی/ناشناس هرگز رؤیت ساختگی نمی‌گیرد.
  const recipient = a.memoDoc.recipients.find((r) => r.personId === input.personId);
  if (recipient && !recipient.isInternal) {
    throw ApiError.conflict("مخاطب خارجی است و رؤیت او در سامانه قابل ثبت نیست");
  }
  // ثبت رؤیت رکورد مخاطب تازه نمی‌سازد: اگر شخص در فهرست مخاطبان همان ابلاغیه
  // نباشد، از مسیر ack نمی‌توان برایش عضویت/رؤیت جعل کرد (مسیر مستقیم بسته است).
  if (!recipient) {
    throw ApiError.forbidden("این شخص در فهرست مخاطبان این ابلاغیه نیست");
  }

  const acknowledgedAt = input.ackStatus === "not_acknowledged" ? null : new Date();

  // مخاطب همین حالا وجود دارد (بالای همین تابع بررسی شد) — فقط به‌روزرسانی می‌شود
  await prisma.memoRecipient.update({
    where: { memoId_personId: { memoId: a.memoDoc.id, personId: input.personId } },
    data: {
      ackStatus: input.ackStatus,
      acknowledgedAt,
      ackNote: input.note ?? null,
    },
  });

  return prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
}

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

// ---------------- اقدام مخاطب (مستقل از رؤیت) ----------------

/**
 * ثبت وضعیت اقدام یک مخاطب ابلاغیه — جدا از «رؤیت».
 * فقط خودِ مخاطب داخلی یا دبیرخانه؛ مخاطب خارجی اقدام ثبت نمی‌کند.
 */
export async function setRecipientAction(
  id: string,
  input: { personId: string; actionStatus: "pending" | "done"; note?: string | null },
  user: AuthUser,
) {
  const a = await getAssignment(id);
  if (a.docType !== "memo" || !a.memoDoc) {
    throw ApiError.conflict("این تکلیف ابلاغیه نیست و وضعیت اقدام ندارد");
  }
  const isSelf = input.personId === user.id;
  if (!isSelf && !isDecisionMaker(user)) {
    throw ApiError.forbidden("فقط خودِ مخاطب یا دبیرخانه می‌تواند اقدام ثبت کند");
  }

  const recipient = await prisma.memoRecipient.findUnique({
    where: { memoId_personId: { memoId: a.memoDoc.id, personId: input.personId } },
  });
  if (!recipient) throw ApiError.notFound("این شخص مخاطب ابلاغیه نیست");
  if (!recipient.isInternal) {
    throw ApiError.conflict("مخاطب خارجی است و اقدام او در سامانه قابل ثبت نیست");
  }

  await prisma.memoRecipient.update({
    where: { id: recipient.id },
    data: {
      actionStatus: input.actionStatus,
      actedAt: input.actionStatus === "done" ? new Date() : null,
      actionNote: input.note ?? null,
    },
  });

  return prisma.assignment.findUnique({ where: { id }, include: assignmentInclude });
}

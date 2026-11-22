// رؤیت و اقدام مخاطبان ابلاغیه — تفکیک‌شده از mutations.ts (فقط جابه‌جایی، بدون تغییر منطق)
import type { MemoAckStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import type { AuthUser } from "../../auth";
import { assignmentInclude } from "./includes";
import { getAssignment } from "./queries";
import { isDecisionMaker } from "./mutations.shared";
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

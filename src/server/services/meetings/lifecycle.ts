// چرخهٔ عمر رویدادها — لغو، حذف فیزیکی، انجام، بازگشت، پاسخ دعوت و تذکرها — از meetings.ts جدا شده (طرح تقسیم، ردیف ۲۲)
import type { ParticipantStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { keyToDateUTC, todayKey } from "../../date";
import { getMeeting, meetingInclude } from "./crud";
import { computeReminderSendAt } from "./recurrence";

export async function cancelMeeting(id: string, reason?: string) {
  const current = await getMeeting(id);
  if (current.status === "cancelled") throw ApiError.conflict("این رویداد قبلاً لغو شده است");

  const cancelled = await prisma.$transaction(async (tx) => {
    const updated = await tx.meeting.update({
      where: { id },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() ? reason.trim() : null,
      },
      include: meetingInclude,
    });

    // توقف یادآوری‌های در صف و پیامک‌های زمان‌بندی‌شدهٔ ارسال‌نشده
    await tx.smsReminder.updateMany({
      where: { meetingId: id, status: "pending" },
      data: { status: "cancelled" },
    });
    await tx.smsMessage.updateMany({
      where: { meetingId: id, status: "queued" },
      data: { status: "cancelled" },
    });

    return updated;
  });

  // لغو ریشهٔ یک سری تکراری → همهٔ نمونه‌های آیندهٔ تنظیم‌شده هم لغو می‌شوند
  // (نمونه‌های «انجام شد»/«انجام نشد» به‌عنوان تاریخچه دست‌نخورده می‌مانند)
  if (current.recurrence) {
    await prisma.meeting.updateMany({
      where: { recurrenceOfId: id, status: "scheduled" },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
        cancelReason: reason?.trim() ? `لغو سری: ${reason.trim()}` : "لغو رویداد ریشهٔ سری تکراری",
      },
    });
    // صف یادآوری نمونه‌های لغوشده هم متوقف می‌شود
    await prisma.smsReminder.updateMany({
      where: { meeting: { recurrenceOfId: id }, status: "pending" },
      data: { status: "cancelled" },
    });
  }

  return cancelled;
}

/**
 * حذف فیزیکی و دائمی رویداد از پایگاه داده — فقط معاون/مسئول دفتر.
 *
 * تصمیم شفاف نگهداشت داده:
 *  • رکوردهای پیامک ارسال‌شده به‌عنوان سابقهٔ مالی/حسابرسی سازمانی «حفظ» می‌شوند
 *    (پیوندشان با SetNull باز می‌شود و عنوان رویداد در خود رکورد snapshot شده است).
 *  • یادآوری‌های در صف و پیامک‌های ارسال‌نشده «لغو» می‌شوند.
 *  • مهمانان، شرکت‌کنندگان و واحدهای مرتبط همراه جلسه حذف می‌شوند.
 *  • برای سری تکراری، نمونه‌های آیندهٔ تنظیم‌شده هم حذف می‌شوند (تاریخچه می‌ماند).
 */
export async function purgeMeeting(id: string, confirmTitle: string): Promise<{ deleted: true; title: string }> {
  const current = await getMeeting(id);
  if (current.title.trim() !== confirmTitle.trim()) {
    throw ApiError.badRequest("عنوان واردشده با عنوان رویداد یکسان نیست");
  }

  await prisma.$transaction(async (tx) => {
    // توقف صف‌ها قبل از حذف
    await tx.smsReminder.updateMany({
      where: { meetingId: id, status: "pending" },
      data: { status: "cancelled" },
    });
    await tx.smsMessage.updateMany({
      where: { meetingId: id, status: "queued" },
      data: { status: "cancelled" },
    });
    await tx.meeting.delete({ where: { id } });
  });

  return { deleted: true, title: current.title };
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است (تاریخچه حفظ می‌شود) */
export async function markMeetingDone(id: string) {
  const current = await getMeeting(id);
  if (current.status === "done") throw ApiError.conflict("این رویداد قبلاً «انجام شد» ثبت شده است");

  return prisma.meeting.update({
    where: { id },
    data: { status: "done", cancelledAt: null, cancelReason: null },
    include: meetingInclude,
  });
}

/** احیای رویداد — بازگردانی رویدادٔ لغوشده یا انجام‌شده به حالت تنظیم‌شده */
export async function restoreMeeting(id: string) {
  const current = await getMeeting(id);
  if (current.status === "scheduled") throw ApiError.badRequest("این رویداد از قبل فعال است");

  return prisma.meeting.update({
    where: { id },
    data: { status: "scheduled", cancelledAt: null, cancelReason: null },
    include: meetingInclude,
  });
}

/** پاسخ شرکت‌کننده به دعوت (حاضر / عذرخواهی) */
export async function respondToInvite(
  meetingId: string,
  userId: string,
  status: ParticipantStatus,
) {
  const participant = await prisma.participant.findUnique({
    where: { meetingId_userId: { meetingId, userId } },
  });
  if (!participant) throw ApiError.notFound("شما در فهرست شرکت‌کنندگان این رویداد نیستید");

  // معاون پژوهش (boss) نیازی به پاسخ ندارد — هر پاسخی برایش «تأیید» ثبت می‌شود
  const actor = await prisma.user.findUnique({
    where: { id: userId },
    select: { userRole: true },
  });
  const effective: ParticipantStatus =
    actor?.userRole === "boss" ? "accepted" : status;

  await prisma.participant.update({
    where: { meetingId_userId: { meetingId, userId } },
    data: { status: effective, respondedAt: new Date() },
  });

  return getMeeting(meetingId);
}

/** ثبت یادآوری ارسال‌شده — هر روز برای هر نوع یادآوری یک‌بار */
export async function markReminderDispatched(
  meetingId: string,
  kind: "pre_15_minutes" | "start",
  dateKey = todayKey(),
) {
  await prisma.reminderDispatch.upsert({
    where: { meetingId_kind_date: { meetingId, kind, date: keyToDateUTC(dateKey) } },
    create: { meetingId, kind, date: keyToDateUTC(dateKey) },
    update: {},
  });
}

// پرس‌وجوهای پیامک رویداد و تنظیم تذکرها — از meeting-sms.ts جدا شده (طرح تقسیم، ردیف ۲۳)
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { isValidMobile, normalizeMobile } from "../../sms";
import { computeReminderSendAt, type ReminderSpec } from "../meetings";
import { dateUTCToKey } from "../../date";

export async function listSmsRecipients(meetingId: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");

  const users = await prisma.user.findMany({
    where: { participations: { some: { meetingId } } },
    select: { id: true, name: true, phone: true },
  });
  const guests = await prisma.eventGuest.findMany({
    where: { meetingId },
    select: { id: true, name: true, mobile: true },
  });

  const mapRecipient = (key: string, name: string, raw: string | null) => {
    const phone = normalizeMobile(raw);
    return {
      key,
      name,
      phone,
      valid: isValidMobile(phone),
    };
  };

  return {
    recipients: [
      ...users.map((u) => mapRecipient(`u:${u.id}`, u.name, u.phone)),
      ...guests.map((g) => mapRecipient(`g:${g.id}`, g.name, g.mobile)),
    ],
  };
}

/** تنظیم یادآوری‌های پیامکی رویداد — جایگزین کامل موارد در صف */
export async function setMeetingReminders(meetingId: string, items: ReminderSpec[]) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");
  if (meeting.status !== "scheduled") {
    throw ApiError.badRequest("یادآوری فقط برای رویداد تنظیم‌شده قابل ثبت است");
  }

  const dateKey = dateUTCToKey(meeting.date) ?? "";
  const specs: (ReminderSpec & { sendAt: Date })[] = items.map((it) => ({
    ...it,
    sendAt: computeReminderSendAt(it, dateKey, meeting.start),
  }));

  // زمان‌های ارسال باید در آینده باشند — دقیق و قابل نمایش پیش از تأیید
  const now = Date.now();
  for (const s of specs) {
    if (s.sendAt.getTime() <= now) {
      throw ApiError.badRequest("زمان ارسال یکی از یادآوری‌ها گذشته است");
    }
  }

  await prisma.$transaction([
    prisma.smsReminder.deleteMany({ where: { meetingId, status: "pending" } }),
    prisma.smsReminder.createMany({
      data: specs.map((s) => ({
        meetingId,
        kind: s.kind,
        nightHour: s.nightHour ?? null,
        leadMinutes: s.leadMinutes ?? null,
        sendAt: s.sendAt,
      })),
    }),
  ]);

  return prisma.smsReminder.findMany({
    where: { meetingId },
    orderBy: { sendAt: "asc" },
  });
}

/** فهرست یادآوری‌های رویداد */
export async function listMeetingReminders(meetingId: string) {
  return prisma.smsReminder.findMany({
    where: { meetingId },
    orderBy: { sendAt: "asc" },
  });
}

/** پیامک‌های رویداد */
export async function listMeetingSms(meetingId: string) {
  return prisma.smsMessage.findMany({
    where: { meetingId },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
}

// ---------------------------------------------------------------------------
// زمان‌بند سمت سرور — مستقل از مرورگر/گوشی
// ---------------------------------------------------------------------------

/** یک تیک زمان‌بند: ارسال یادآوری‌های موعده + همگام‌سازی وضعیت تحویل */

// سرویس پیامک رویداد — دعوت‌نامه، اطلاع‌رسانی لغو و یادآوری زمان‌بندی‌شده
//
// اصل بنیادین: هیچ موفقیتی جعل نمی‌شود. نتیجهٔ هر گیرنده در SmsMessage ثبت
// می‌شود و «ثبت درخواست» (queued)، «پذیرش سرویس» (submitted)، «ارسال» (sent)
// و «تحویل» (delivered) تفکیک‌شده‌اند. ارسال یادآوری با زمان‌بند سمت سرور
// انجام می‌شود و به باز بودن مرورگر/گوشی وابسته نیست.

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { fetchDeliveryStatus, isValidMobile, normalizeMobile, sendSms } from "../sms";
import { meetingStartUTC, todayKey } from "../date";
import { buildCancelMessage, buildInviteMessage, buildReminderMessage } from "@/lib/sms-templates";
import { computeReminderSendAt, type ReminderSpec } from "./meetings";
import { dateUTCToKey } from "../date";

/** پنجرهٔ زمانی جلوگیری از ارسال تکراری دعوت به یک گیرنده (دقیقه) */
const DUPLICATE_WINDOW_MIN = 30;

interface Recipient {
  key: string;
  name: string;
  phone: string;
}

/** گیرندگان پیامک یک جلسه از بین شرکت‌کنندگان داخلی و مهمانان — با شمارهٔ معتبر */
async function resolveRecipients(
  meetingId: string,
  selection: { userIds?: string[]; guestIds?: string[] },
): Promise<{ withPhone: Recipient[]; noPhone: { name: string }[]; invalid: { name: string; phone: string }[] }> {
  const withPhone: Recipient[] = [];
  const noPhone: { name: string }[] = [];
  const invalid: { name: string; phone: string }[] = [];
  const seen = new Set<string>();

  // هر دو فیلد غایب باشند یعنی «همهٔ دعوت‌شدگان» (لغو/یادآوری)؛
  // اگر حداقل یکی ارسال شده باشد، فقط انتخاب‌شده‌ها گیرنده‌اند.
  const explicit = selection.userIds !== undefined || selection.guestIds !== undefined;

  const pushUser = (u: { id: string; name: string; phone: string }) => {
    const phone = normalizeMobile(u.phone);
    if (!phone) noPhone.push({ name: u.name });
    else if (!isValidMobile(phone)) invalid.push({ name: u.name, phone: u.phone });
    else if (!seen.has(phone)) {
      seen.add(phone);
      withPhone.push({ key: `u:${u.id}`, name: u.name, phone });
    }
  };
  const pushGuest = (g: { id: string; name: string; mobile: string | null }) => {
    const phone = normalizeMobile(g.mobile);
    if (!phone) noPhone.push({ name: g.name });
    else if (!isValidMobile(phone)) invalid.push({ name: g.name, phone: g.mobile ?? "" });
    else if (!seen.has(phone)) {
      seen.add(phone);
      withPhone.push({ key: `g:${g.id}`, name: g.name, phone });
    }
  };

  if (selection.userIds?.length) {
    const users = await prisma.user.findMany({
      where: {
        id: { in: selection.userIds },
        // فقط دعوت‌شدگان همین جلسه — سامانه ابزار ارسال پیامک آزاد نیست
        participations: { some: { meetingId } },
      },
      select: { id: true, name: true, phone: true },
    });
    users.forEach(pushUser);
  } else if (!explicit) {
    const users = await prisma.user.findMany({
      where: { participations: { some: { meetingId } } },
      select: { id: true, name: true, phone: true },
    });
    users.forEach(pushUser);
  }

  if (selection.guestIds?.length) {
    const guests = await prisma.eventGuest.findMany({
      where: { id: { in: selection.guestIds }, meetingId },
      select: { id: true, name: true, mobile: true },
    });
    guests.forEach(pushGuest);
  } else if (!explicit) {
    const guests = await prisma.eventGuest.findMany({
      where: { meetingId },
      select: { id: true, name: true, mobile: true },
    });
    guests.forEach(pushGuest);
  }

  return { withPhone, noPhone, invalid };
}

function meetingInfo(m: {
  title: string;
  date: Date;
  start: number;
  location: string;
  locationAddress: string | null;
}) {
  return {
    title: m.title,
    // کلید شمسی استاندارد پروژه — همان قرارداد نمایش همهٔ صفحات
    dateKey: dateUTCToKey(m.date) ?? "",
    start: m.start,
    location: m.location,
    locationAddress: m.locationAddress,
  };
}

/** ارسال دعوت‌نامهٔ پیامکی — نتیجهٔ هر گیرنده ثبت می‌شود */
export async function sendMeetingInvites(
  meetingId: string,
  input: { userIds?: string[]; guestIds?: string[]; message?: string; resend?: boolean },
  actorId: string,
) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");

  const { withPhone, noPhone, invalid } = await resolveRecipients(meetingId, input);
  const message = input.message?.trim() || buildInviteMessage(meetingInfo(meeting));

  const results: { name: string; phone: string; status: string; error?: string }[] = [];
  let duplicates = 0;

  const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MIN * 60000);
  for (const r of withPhone) {
    if (!input.resend) {
      const recent = await prisma.smsMessage.findFirst({
        where: {
          meetingId,
          phone: r.phone,
          kind: "invite",
          status: { in: ["queued", "submitted", "sent", "delivered"] },
          createdAt: { gte: windowStart },
        },
        select: { id: true },
      });
      if (recent) {
        duplicates += 1;
        results.push({ name: r.name, phone: r.phone, status: "duplicate" });
        continue;
      }
    }

    const record = await prisma.smsMessage.create({
      data: {
        meetingId,
        meetingTitle: meeting.title,
        phone: r.phone,
        message,
        kind: "invite",
        status: "queued",
        createdById: actorId,
      },
    });

    const result = await sendSms(r.phone, message);
    const updated = await prisma.smsMessage.update({
      where: { id: record.id },
      data: result.ok
        ? {
            status: result.providerMessageId ? "sent" : "submitted",
            providerMessageId: result.providerMessageId ?? null,
            sentAt: new Date(),
          }
        : { status: "failed", error: result.error ?? "خطای نامشخص" },
    });

    results.push({
      name: r.name,
      phone: r.phone,
      status: updated.status,
      error: updated.error ?? undefined,
    });
  }

  return {
    message,
    results,
    noPhone,
    invalid,
    duplicates,
    sentCount: results.filter((r) => r.status === "sent" || r.status === "submitted").length,
    failedCount: results.filter((r) => r.status === "failed").length,
  };
}

/** اطلاع‌رسانی پیامکی لغو جلسه — فقط پس از تأیید و پیش‌نمایش کاربر */
export async function sendCancelNotice(
  meetingId: string,
  input: { includeReason?: boolean; message?: string; resend?: boolean },
  actorId: string,
) {
  const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
  if (!meeting) throw ApiError.notFound("رویداد یافت نشد");
  if (meeting.status !== "cancelled") {
    throw ApiError.badRequest("ابتدا رویداد را لغو کنید، سپس اطلاع‌رسانی انجام شود");
  }

  // همهٔ دعوت‌شدگان دارای شمارهٔ معتبر
  const { withPhone, noPhone, invalid } = await resolveRecipients(meetingId, {});
  const message =
    input.message?.trim() ||
    buildCancelMessage(meetingInfo(meeting), {
      reason: meeting.cancelReason,
      includeReason: input.includeReason ?? true,
    });

  const results: { name: string; phone: string; status: string; error?: string }[] = [];
  let duplicates = 0;
  const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MIN * 60000);

  for (const r of withPhone) {
    if (!input.resend) {
      const recent = await prisma.smsMessage.findFirst({
        where: {
          meetingId,
          phone: r.phone,
          kind: "cancel",
          status: { in: ["queued", "submitted", "sent", "delivered"] },
          createdAt: { gte: windowStart },
        },
        select: { id: true },
      });
      if (recent) {
        duplicates += 1;
        results.push({ name: r.name, phone: r.phone, status: "duplicate" });
        continue;
      }
    }

    const record = await prisma.smsMessage.create({
      data: {
        meetingId,
        meetingTitle: meeting.title,
        phone: r.phone,
        message,
        kind: "cancel",
        status: "queued",
        createdById: actorId,
      },
    });

    const result = await sendSms(r.phone, message);
    const updated = await prisma.smsMessage.update({
      where: { id: record.id },
      data: result.ok
        ? {
            status: result.providerMessageId ? "sent" : "submitted",
            providerMessageId: result.providerMessageId ?? null,
            sentAt: new Date(),
          }
        : { status: "failed", error: result.error ?? "خطای نامشخص" },
    });

    results.push({
      name: r.name,
      phone: r.phone,
      status: updated.status,
      error: updated.error ?? undefined,
    });
  }

  return {
    message,
    results,
    noPhone,
    invalid,
    duplicates,
    sentCount: results.filter((r) => r.status === "sent" || r.status === "submitted").length,
    failedCount: results.filter((r) => r.status === "failed").length,
  };
}

/** فهرست گیرندگان دارای شماره برای پیش‌نمایش دعوت/لغو */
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
export async function runSmsSchedulerTick(): Promise<{
  remindersProcessed: number;
  messagesSent: number;
  deliverySynced: number;
}> {
  const now = new Date();
  let remindersProcessed = 0;
  let messagesSent = 0;
  let deliverySynced = 0;

  // ۱) یادآوری‌های موعده
  const due = await prisma.smsReminder.findMany({
    where: { status: "pending", sendAt: { lte: now } },
    take: 50,
    orderBy: { sendAt: "asc" },
  });

  for (const reminder of due) {
    remindersProcessed += 1;
    const meeting = await prisma.meeting.findUnique({ where: { id: reminder.meetingId } });

    // لغو/حذف/انجام‌شده یا زمان گذشته → بدون ارسال
    if (
      !meeting ||
      meeting.status !== "scheduled" ||
      meetingStartUTC(dateUTCToKey(meeting.date) ?? "", meeting.start).getTime() < now.getTime()
    ) {
      await prisma.smsReminder.update({
        where: { id: reminder.id },
        data: { status: "cancelled", error: meeting ? "رویداد فعال نیست یا زمان آن گذشته است" : "رویداد حذف شده است" },
      });
      continue;
    }

    const info = meetingInfo(meeting);
    const message = buildReminderMessage(info);
    const { withPhone } = await resolveRecipients(meeting.id, {});
    let okCount = 0;
    let failCount = 0;

    for (const r of withPhone) {
      const record = await prisma.smsMessage.create({
        data: {
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          phone: r.phone,
          message,
          kind: "reminder",
          status: "queued",
        },
      });
      const result = await sendSms(r.phone, message);
      if (result.ok) {
        okCount += 1;
        messagesSent += 1;
      } else {
        failCount += 1;
      }
      await prisma.smsMessage.update({
        where: { id: record.id },
        data: result.ok
          ? {
              status: result.providerMessageId ? "sent" : "submitted",
              providerMessageId: result.providerMessageId ?? null,
              sentAt: new Date(),
            }
          : { status: "failed", error: result.error ?? "خطای نامشخص" },
      });
    }

    await prisma.smsReminder.update({
      where: { id: reminder.id },
      data: {
        status: "sent",
        sentAt: new Date(),
        ...(okCount === 0 && failCount > 0 ? { error: "ارسال به همهٔ گیرندگان ناموفق بود" } : {}),
      },
    });
  }

  // ۲) همگام‌سازی وضعیت تحویل (اختیاری — فقط با SMS_STATUS_URL)
  const pendingSync = await prisma.smsMessage.findMany({
    where: {
      status: { in: ["submitted", "sent"] },
      providerMessageId: { not: null },
      createdAt: { gte: new Date(now.getTime() - 3 * 24 * 60 * 60000) },
    },
    take: 50,
    orderBy: { createdAt: "desc" },
  });
  for (const msg of pendingSync) {
    if (!msg.providerMessageId) continue;
    const status = await fetchDeliveryStatus(msg.providerMessageId);
    if (status === "delivered") {
      await prisma.smsMessage.update({
        where: { id: msg.id },
        data: { status: "delivered", deliveredAt: new Date() },
      });
      deliverySynced += 1;
    } else if (status === "failed") {
      await prisma.smsMessage.update({
        where: { id: msg.id },
        data: { status: "failed", error: "گزارش تحویل: ناموفق" },
      });
      deliverySynced += 1;
    }
  }

  // ۳) پیامک‌های صف‌شدهٔ موعده (اگر رویدادی صف گذشته داشته باشد)
  const queued = await prisma.smsMessage.findMany({
    where: { status: "queued", scheduledFor: { lte: now } },
    take: 30,
  });
  for (const msg of queued) {
    const result = await sendSms(msg.phone, msg.message);
    await prisma.smsMessage.update({
      where: { id: msg.id },
      data: result.ok
        ? {
            status: result.providerMessageId ? "sent" : "submitted",
            providerMessageId: result.providerMessageId ?? null,
            sentAt: new Date(),
          }
        : { status: "failed", error: result.error ?? "خطای نامشخص" },
    });
    if (result.ok) messagesSent += 1;
  }

  return { remindersProcessed, messagesSent, deliverySynced };
}

/** راه‌اندازی حلقهٔ زمان‌بند در پروسهٔ سرور (از instrumentation) */
let schedulerStarted = false;

export function startSmsScheduler(): void {
  if (schedulerStarted) return;
  if (process.env.SMS_SCHEDULER_ENABLED === "0") return;
  schedulerStarted = true;

  const TICK_MS = 60_000;
  const run = () => {
    runSmsSchedulerTick()
      .then((r) => {
        if (r.remindersProcessed || r.messagesSent || r.deliverySynced) {
          console.info(
            `[sms-scheduler] یادآوری: ${r.remindersProcessed} — ارسال: ${r.messagesSent} — تحویل: ${r.deliverySynced}`,
          );
        }
      })
      .catch((error) => {
        console.error("[sms-scheduler] خطای تیک زمان‌بند:", error);
      });
  };

  // اولین تیک با تأخیر کوتاه تا بوت سرور کامل شود
  setTimeout(run, 15_000);
  setInterval(run, TICK_MS);
  console.info("[sms-scheduler] زمان‌بند پیامک فعال شد (هر ۶۰ ثانیه)");
}

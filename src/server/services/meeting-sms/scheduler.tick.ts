// تیک زمان‌بند پیامک — یادآوری‌های موعده، همگام‌سازی تحویل، صف پنل و پاک‌سازی stale،
// و راه‌اندازی حلقه — از scheduler.ts جدا شده (تقسیم مرحلهٔ دوم)
import { prisma } from "@/lib/db";
import { fetchDeliveryStatus, getSmsMode, sendSms } from "../../sms";
import { dateUTCToKey, meetingStartUTC } from "../../date";
import { buildReminderMessage } from "@/lib/sms-templates";
import { meetingInfo, resolveRecipients } from "./sending";
import { syncReminderFromMessages } from "./scheduler.shared";

export async function runSmsSchedulerTick(): Promise<{
  remindersProcessed: number;
  messagesSent: number;
  deliverySynced: number;
}> {
  const now = new Date();
  let remindersProcessed = 0;
  let messagesSent = 0;
  let deliverySynced = 0;
  const deviceMode = (await getSmsMode()) === "device";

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
          // پیوند به یادآوری — پس از گزارش دستگاه، وضعیت یادآوری به‌روز می‌شود
          reminderId: reminder.id,
        },
      });

      if (deviceMode) {
        // پل دستگاه: پیام در صف می‌ماند تا گوشی متصل بردارد؛ وضعیت یادآوری
        // از روی گزارش دستگاه به‌روز می‌شود (نه اینجا)
        continue;
      }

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
      data: deviceMode
        ? { status: "dispatched" }
        : {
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

  // ۳) پیامک‌های صف‌شدهٔ موعده (فقط حالت پنل — در حالت دستگاه، خود دستگاه
  //    هنگام موعد از طریق endpoint صف برمی‌دارد)
  if (!deviceMode) {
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
  }

  // ۴) پیامک‌های برداشته‌شده توسط دستگاه بدون گزارش پس از ۲۴ ساعت → ناموفق
  //    (صادقانه: وضعیت نامشخص را ناموفق ثبت می‌کنیم تا در صف نماند)
  const stale = await prisma.smsMessage.findMany({
    where: {
      status: "submitted",
      providerMessageId: null,
      updatedAt: { lt: new Date(now.getTime() - 24 * 3600_000) },
    },
    take: 50,
    select: { id: true, reminderId: true },
  });
  const staleReminderIds = new Set<string>();
  for (const msg of stale) {
    await prisma.smsMessage.update({
      where: { id: msg.id },
      data: { status: "failed", error: "دستگاه وضعیت ارسال را گزارش نکرد" },
    });
    if (msg.reminderId) staleReminderIds.add(msg.reminderId);
  }
  for (const rid of staleReminderIds) {
    await syncReminderFromMessages(rid);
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

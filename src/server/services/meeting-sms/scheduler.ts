// زمان‌بند پیامک — تیک ارسال، تذکرها، claim/report دستگاه و زمان‌بندی خودکار — از meeting-sms.ts جدا شده (طرح تقسیم، ردیف ۲۳)
import { prisma } from "@/lib/db";
import { fetchDeliveryStatus, getSmsMode, sendSms, touchDeviceSeen } from "../../sms";
import { SETTINGS_ID } from "../settings";
import { dateUTCToKey, meetingStartUTC } from "../../date";
import { buildReminderMessage } from "@/lib/sms-templates";
import { computeReminderSendAt } from "../meetings";
import { meetingInfo, resolveRecipients } from "./sending";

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

// ---------------------------------------------------------------------------
// پل دستگاه — برداشتن صف و ثبت گزارش ارسال توسط گوشی شخصی
// ---------------------------------------------------------------------------

/** برداشتن پیامک‌های در صف توسط دستگاه — وضعیت به submitted تغییر می‌کند */
export async function claimDevicePending(limit: number) {
  const now = new Date();
  const items = await prisma.smsMessage.findMany({
    where: {
      status: "queued",
      OR: [{ scheduledFor: null }, { scheduledFor: { lte: now } }],
    },
    orderBy: [{ scheduledFor: "asc" }, { createdAt: "asc" }],
    take: Math.min(Math.max(Math.floor(limit) || 10, 1), 50),
    select: { id: true, phone: true, message: true },
  });
  if (items.length) {
    await prisma.smsMessage.updateMany({
      where: { id: { in: items.map((i) => i.id) }, status: "queued" },
      data: { status: "submitted" },
    });
  }
  await touchDeviceSeen();
  return items;
}

export interface DeviceReportItem {
  id: string;
  ok: boolean;
  error?: string;
  providerMessageId?: string;
}

/** ثبت گزارش ارسال دستگاه — و به‌روزرسانی وضعیت یادآوری‌های مرتبط */
export async function applyDeviceReport(results: DeviceReportItem[]) {
  let applied = 0;
  let unknown = 0;
  const reminderIds = new Set<string>();

  for (const item of results.slice(0, 100)) {
    const existing = await prisma.smsMessage.findUnique({
      where: { id: item.id },
      select: { id: true, status: true, reminderId: true },
    });
    // فقط پیامک‌های برداشته‌شده توسط دستگاه قابل گزارش‌اند — جعل وضعیت ممنوع
    if (!existing || existing.status !== "submitted") {
      unknown += 1;
      continue;
    }
    await prisma.smsMessage.update({
      where: { id: item.id },
      data: item.ok
        ? {
            status: "sent",
            sentAt: new Date(),
            providerMessageId: item.providerMessageId ?? null,
            error: null,
          }
        : { status: "failed", error: item.error?.slice(0, 300) || "ارسال در دستگاه ناموفق بود" },
    });
    applied += 1;
    if (existing.reminderId) reminderIds.add(existing.reminderId);
  }

  for (const rid of reminderIds) {
    await syncReminderFromMessages(rid);
  }
  return { applied, unknown };
}

/** وضعیت یادآوری از روی وضعیت پیامک‌هایش — فقط وقتی همه ترمینال شده‌اند */
async function syncReminderFromMessages(reminderId: string) {
  const msgs = await prisma.smsMessage.findMany({
    where: { reminderId },
    select: { status: true },
  });
  if (!msgs.length) return;
  const terminal = (s: string) => s === "sent" || s === "failed" || s === "cancelled";
  if (!msgs.every((m) => terminal(m.status))) return;

  const failed = msgs.filter((m) => m.status === "failed").length;
  if (failed === 0) {
    await prisma.smsReminder.updateMany({
      where: { id: reminderId, status: "dispatched" },
      data: { status: "sent", sentAt: new Date(), error: null },
    });
  } else if (failed === msgs.length) {
    await prisma.smsReminder.updateMany({
      where: { id: reminderId, status: "dispatched" },
      data: { status: "failed", error: "ارسال به همهٔ گیرندگان ناموفق بود" },
    });
  } else {
    await prisma.smsReminder.updateMany({
      where: { id: reminderId, status: "dispatched" },
      data: { status: "sent", sentAt: new Date(), error: "برخی گیرندگان ناموفق بودند" },
    });
  }
}

/** وضعیت پل دستگاه برای نمایش در تنظیمات (نقش دفتر) */
export async function getSmsDeviceStatus() {
  const mode = await getSmsMode();
  const s = await prisma.appSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { smsDeviceToken: true, smsDeviceLastSeen: true },
  });
  const lastSeen = s?.smsDeviceLastSeen ?? null;
  const pendingCount = await prisma.smsMessage.count({ where: { status: "queued" } });
  return {
    mode,
    smsConfigured: mode !== "none",
    deviceEnabled: Boolean(s?.smsDeviceToken),
    deviceToken: s?.smsDeviceToken ?? null,
    deviceLastSeen: lastSeen ? lastSeen.toISOString() : null,
    deviceOnline: Boolean(lastSeen && Date.now() - lastSeen.getTime() < 3 * 60_000),
    pendingCount,
  };
}

/**
 * یادآور پیامکی خودکار پیش از رویداد — هدف محصول: یادآوری «پیش از شروع و به‌صورت
 * خودکار» بدون اقدام دستی کاربر. در صورت فعال‌بودن تنظیم سراسری (فقط دفتر)،
 * حالت ارسال فعال (دستگاه/پنل) و وجود دست‌کم یک گیرندهٔ معتبر، یک یادآور
 * «N دقیقه قبل از شروع» هنگام ثبت رویداد ساخته می‌شود.
 *  • اگر ثبت‌کننده خودش یادآوری تنظیم کرده باشد، یادآور اضافه ساخته نمی‌شود.
 *  • با تغییر ساعت رویداد بازمحاسبه (reschedulePendingReminders) و با لغو/حذف
 *    رویداد متوقف می‌شود — همان چرخهٔ یادآورهای دستی.
 *  • خطا هرگز ثبت رویداد را شکست نمی‌دهد (fire-and-forget با log).
 */
export async function maybeAutoScheduleReminder(meetingId: string): Promise<void> {
  try {
    const settings = await prisma.appSetting.findUnique({ where: { id: SETTINGS_ID } });
    if (!settings?.autoSmsReminder) return;
    const mode = await getSmsMode();
    if (mode === "none") return; // زیرساخت ارسال فعال نیست — ساختگی نمی‌سازیم

    const meeting = await prisma.meeting.findUnique({ where: { id: meetingId } });
    if (!meeting || meeting.status !== "scheduled") return;
    const dateKey = dateUTCToKey(meeting.date) ?? "";
    if (meetingStartUTC(dateKey, meeting.start).getTime() <= Date.now()) return;

    const existing = await prisma.smsReminder.count({ where: { meetingId } });
    if (existing > 0) return;

    const { withPhone } = await resolveRecipients(meetingId, {});
    if (withPhone.length === 0) return; // گیرندهٔ معتبر با شمارهٔ موبایل وجود ندارد

    const leadMinutes = Math.max(5, Math.min(10080, settings.autoSmsReminderLead || 60));
    const sendAt = computeReminderSendAt({ kind: "custom_minutes", leadMinutes }, dateKey, meeting.start);
    if (sendAt.getTime() <= Date.now()) return;

    await prisma.smsReminder.create({
      data: { meetingId, kind: "custom_minutes", leadMinutes, sendAt },
    });
    console.info(`[sms-reminder] یادآور خودکار ثبت شد برای رویداد ${meetingId} (${leadMinutes} دقیقه قبل)`);
  } catch (error) {
    console.error("[sms-reminder] ساخت یادآور خودکار ناموفق بود:", error);
  }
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

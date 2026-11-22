// یادآور پیامکی خودکار پیش از رویداد — از scheduler.ts جدا شده (تقسیم مرحلهٔ دوم)
import { prisma } from "@/lib/db";
import { getSmsMode } from "../../sms";
import { SETTINGS_ID } from "../settings";
import { dateUTCToKey, meetingStartUTC } from "../../date";
import { computeReminderSendAt } from "../meetings";
import { resolveRecipients } from "./sending";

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

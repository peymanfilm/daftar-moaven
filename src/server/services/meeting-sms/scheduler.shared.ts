// وضعیت‌گذار یادآوری — کمکی مشترک تیک و پل دستگاه — از scheduler.ts جدا شده
// (استفادهٔ داخلی پوشه؛ از barrel عمومی بازنشر نمی‌شود)
import { prisma } from "@/lib/db";

/** وضعیت یادآوری از روی وضعیت پیامک‌هایش — فقط وقتی همه ترمینال شده‌اند */
export async function syncReminderFromMessages(reminderId: string) {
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

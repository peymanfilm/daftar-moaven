// ---------------------------------------------------------------------------
// پل دستگاه — برداشتن صف و ثبت گزارش ارسال توسط گوشی شخصی — از scheduler.ts جدا شده (تقسیم مرحلهٔ دوم)
// ---------------------------------------------------------------------------
import { prisma } from "@/lib/db";
import { getSmsMode, touchDeviceSeen } from "../../sms";
import { SETTINGS_ID } from "../settings";
import { syncReminderFromMessages } from "./scheduler.shared";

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

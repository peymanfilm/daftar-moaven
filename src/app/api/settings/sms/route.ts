// GET /api/settings/sms — تنظیمات و وضعیت کامل پیامک (نقش دفتر: معاون / مسئول دفتر)
// PUT /api/settings/sms — ذخیرهٔ پیکربندی پنل پیامک (مقداردهی اولیه از صفحهٔ تنظیمات)
//
// پنل پیامک از این پس می‌تواند از رابط کاربری مقداردهی شود (دیتابیس)؛
// اگر خالی باشد، سرور به متغیرهای محیطی SMS_PROVIDER_URL/... برمی‌گردد.
// کلید API هرگز به کلاینت برگردانده نمی‌شود — فقط «ذخیره‌شده/خالی» و ماسک.

import { handler, ok, parseBody } from "@/server/http";
import { smsPanelSettingsSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getSmsPanelConfig, getSmsMode, updateSmsPanelConfig } from "@/server/sms";
import { getSmsDeviceStatus } from "@/server/services/meeting-sms";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function maskKey(key: string): string {
  if (!key) return "";
  if (key.length <= 6) return "•".repeat(key.length);
  return `${key.slice(0, 3)}${"•".repeat(Math.min(12, key.length - 6))}${key.slice(-3)}`;
}

function panelView(panel: Awaited<ReturnType<typeof getSmsPanelConfig>>) {
  return {
    // آدرس و خط ارسال برای ویرایش نمایش داده می‌شود؛ کلید فقط ماسک می‌شود
    url: panel.url || "",
    sender: panel.sender || "",
    apiKeySet: Boolean(panel.apiKey),
    apiKeyMasked: maskKey(panel.apiKey),
    source: panel.source,
  };
}

export const GET = handler(async () => {
  await assertPermission(await requireUser(), "settings.manage");

  const mode = await getSmsMode();
  const panel = await getSmsPanelConfig();
  const device = await getSmsDeviceStatus();

  // شمار پیامک‌های ثبت‌شدهٔ امروز برای نمای کلی
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const [todayTotal, todaySent, todayFailed] = await Promise.all([
    prisma.smsMessage.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.smsMessage.count({ where: { createdAt: { gte: todayStart }, status: { in: ["sent", "delivered"] } } }),
    prisma.smsMessage.count({ where: { createdAt: { gte: todayStart }, status: "failed" } }),
  ]);

  return ok({
    mode,
    smsConfigured: mode !== "none",
    panel: panelView(panel),
    device,
    today: { total: todayTotal, sent: todaySent, failed: todayFailed },
  });
});

export const PUT = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");
  const patch = await parseBody(req, smsPanelSettingsSchema);
  await updateSmsPanelConfig(patch);

  const mode = await getSmsMode();
  const panel = await getSmsPanelConfig();
  return ok({ mode, panel: panelView(panel) });
});

// POST /api/settings/sms/test — پیامک آزمایشی از صفحهٔ تنظیمات (وب و موبایل)
//
// نقش دفتر: معاون / مسئول دفتر. نتیجهٔ واقعی ارسال را برمی‌گرداند — در حالت
// «پنل» همان مسیر ارسال رسمی سامانه (sendSms) طی می‌شود و در حالت «دستگاه»
// پیام در صف پل دستگاه ثبت می‌شود تا گوشی متصل با سیم‌کارت شخصی بفرستد.
// هیچ موفقیت جعلی‌ای تولید نمی‌شود؛ خطاها با متن قابل‌فهم برمی‌گردند.

import { ApiError, handler, ok, parseBody } from "@/server/http";
import { smsTestSchema } from "@/server/validators";
import { requireUser } from "@/server/auth";
import { assertPermission } from "@/server/access";
import { getSmsMode, isValidMobile, normalizeMobile, sendSms } from "@/server/sms";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  await assertPermission(await requireUser(), "settings.manage");

  const body = await parseBody(req, smsTestSchema);
  const phone = normalizeMobile(body.phone);
  if (!isValidMobile(phone)) {
    throw ApiError.badRequest("شمارهٔ همراه معتبر نیست — قالب درست: ۰۹xxxxxxxxx");
  }
  const message = body.message?.trim() || "پیام آزمایشی سامانهٔ مدیریت رویدادها — ارسال از صفحهٔ تنظیمات ✓";

  const mode = await getSmsMode();

  // ثبت شفاف در دفترچهٔ پیامک‌ها — همان رفتار بقیهٔ پیامک‌های سامانه
  const record = await prisma.smsMessage.create({
    data: { phone, message, kind: "custom", status: "queued" },
  });

  if (mode === "device") {
    // پل دستگاه: گوشی متصل بعداً از صف برمی‌دارد و وضعیت را گزارش می‌کند
    return ok({
      mode,
      status: "queued",
      recordId: record.id,
      message: "پیام آزمایشی در صف پل دستگاه ثبت شد — با اتصال گوشی ارسال می‌شود",
    });
  }

  const result = await sendSms(phone, message);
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

  return ok({
    mode,
    status: updated.status,
    recordId: updated.id,
    ok: result.ok,
    providerMessageId: result.providerMessageId,
    error: result.error,
  });
});

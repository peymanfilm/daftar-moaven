// POST /api/auth/otp — درخواست کد یکبارمصرف پیامکی

import { handler, ok, parseBody } from "@/server/http";
import { otpRequestSchema } from "@/server/validators";
import { issueOtp } from "@/server/services/auth";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req: Request) => {
  const { phone } = await parseBody(req, otpRequestSchema);

  // حداکثر ۳ درخواست در هر ۵ دقیقه برای هر شماره و ۱۰ برای هر IP
  enforceRateLimit({ key: `otp:phone:${phone}`, limit: 3, windowMs: 5 * 60_000 });
  enforceRateLimit({ key: `otp:ip:${clientIp(req)}`, limit: 10, windowMs: 5 * 60_000 });

  const result = await issueOtp(phone);
  // کد توسعه هرگز در پروداکشن برنمی‌گردد (حتی اگر پنل پیامک تنظیم نشده باشد)
  const devCode = process.env.NODE_ENV === "production" ? null : (result.devCode ?? null);

  return ok({
    sent: result.sent,
    devCode,
  });
});

// POST /api/app-release/auto — انتشار خودکار نسخهٔ اپ موبایل از GitHub Actions
//
// پس از هر استقرارِ موفق، ورک‌فلو این را با توکن مخفی صدا می‌زند تا رکورد
// گیت به‌روزرسانی منتشر شود — هر نسخهٔ جدید خودبه‌خود پیغام به‌روزرسانی می‌دهد
// و گوشی‌های قدیمی‌تر بلاک می‌شوند؛ نیازی به انتشار دستی از پنل نیست.
// توکن در chabok.json (env) نگه داشته می‌شود — همان فایلی که DATABASE_URL
// هم دارد (مخزن خصوصی)؛ env سرور در صورت تعریف مقدم است.
// بدنه با همان اسکیمای انتشار پنل ادمین اعتبارسنجی می‌شود.

import { createHash, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ApiError, handler, ok, parseBody } from "@/server/http";
import { appReleasePublishSchema } from "@/server/validators";
import { publicReleaseView, publishAppRelease } from "@/server/services/app-release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** توکن وب‌هوک — env اگر بود، وگرنه از chabok.json روی سرور */
function webhookToken(): string | null {
  if (process.env.APP_RELEASE_WEBHOOK_TOKEN) return process.env.APP_RELEASE_WEBHOOK_TOKEN;
  try {
    const cfg = JSON.parse(readFileSync(path.join(process.cwd(), "chabok.json"), "utf-8")) as {
      env?: Record<string, string>;
    };
    return cfg.env?.APP_RELEASE_WEBHOOK_TOKEN ?? null;
  } catch {
    return null;
  }
}

/** مقایسهٔ زمان-ایمن روی هش — طول واقعی توکن لو نمی‌رود */
function tokenMatches(provided: string, expected: string): boolean {
  return timingSafeEqual(
    createHash("sha256").update(provided).digest(),
    createHash("sha256").update(expected).digest(),
  );
}

export const POST = handler(async (req: Request) => {
  const expected = webhookToken();
  const provided = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!expected || !provided || !tokenMatches(provided, expected)) {
    throw ApiError.unauthorized("توکن وب‌هوک نامعتبر است");
  }
  const input = await parseBody(req, appReleasePublishSchema);
  const release = await publishAppRelease(input, { name: "GitHub Actions (انتشار خودکار)" });
  return ok({ current: publicReleaseView(release) });
});

// محدودسازی نرخ درخواست — درون‌حافظه‌ای (کافی برای یک نمونهٔ Node روی سرور اشتراکی)
//
// توجه: این پیاده‌سازی per-process است. اگر روزی چند نمونه اجرا شد، باید به
// Redis یا جدول دیتابیس منتقل شود؛ قرارداد تابع تغییری نمی‌کند.

import { ApiError } from "./http";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/** پاک‌سازی تنبل سطل‌های منقضی — جلوگیری از رشد نامحدود حافظه */
function sweep(now: number) {
  if (buckets.size < 5000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitOptions {
  /** کلید یکتا (مثلاً `otp:09123456789`) */
  key: string;
  /** حداکثر تعداد درخواست در پنجره */
  limit: number;
  /** طول پنجره به میلی‌ثانیه */
  windowMs: number;
}

/**
 * یک درخواست را می‌شمارد و در صورت عبور از حد مجاز، خطای ۴۲۹ می‌دهد.
 * خروجی: تعداد باقی‌ماندهٔ مجاز.
 */
export function enforceRateLimit({ key, limit, windowMs }: RateLimitOptions): number {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return limit - 1;
  }

  if (bucket.count >= limit) {
    const seconds = Math.ceil((bucket.resetAt - now) / 1000);
    throw new ApiError(429, `تعداد تلاش‌ها زیاد است؛ ${seconds} ثانیه دیگر تلاش کنید`);
  }

  bucket.count += 1;
  return limit - bucket.count;
}

/** پاک‌کردن شمارندهٔ یک کلید (مثلاً پس از ورود موفق) */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** آدرس IP درخواست‌کننده — پشت reverse proxy از هدرهای استاندارد خوانده می‌شود */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

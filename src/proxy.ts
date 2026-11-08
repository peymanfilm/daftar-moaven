// پراکسی (جانشین middleware در Next 16) — مالکِ یکتای CORS برای مسیرهای API
//
// • وب: same-origin است و به CORS نیازی ندارد (بدون هدر Origin → بدون هدر CORS).
// • اندروید (Capacitor): WebView با مبدأ `https://localhost` اجرا می‌شود و
//   درخواست‌هایش به دامنهٔ سرور بین‌دامنه‌ای است → preflight و هدرهای CORS
//   باید مبدأ اپ را برگردانند. فهرست مجاز در `src/server/cors.ts` است
//   (مبدأهای Capacitor همیشه + CORS_ALLOWED_ORIGINS اختیاری).
//
// نکتهٔ بیلد استاتیک (APK): در حالت STATIC_EXPORT صفحهExtensions فقط
// tsx/jsx است، پس این فایل (.ts) شناسایی نمی‌شود و بیلد اندروید را نمی‌شکند.
//
// هدرهای CORS استاتیکِ next.config (برای /api) حذف شده‌اند تا تک‌منبع باشد.
import { NextRequest, NextResponse } from "next/server";
import { corsHeaders, isAllowedOrigin } from "@/server/cors";

export const config = {
  matcher: "/api/:path*",
};

export default function proxy(req: NextRequest) {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin);

  // preflight — پاسخ کوتاه ۲۰۴؛ اگر مبدأ مجاز نباشد بدون هدر CORS
  // (مرورگر خودش رد می‌کند — رفتار امن پیش‌فرض)
  if (req.method === "OPTIONS") {
    const headers = new Headers(cors);
    headers.set("Vary", "Origin");
    headers.set("Content-Length", "0");
    return new NextResponse(null, { status: 204, headers });
  }

  // درخواست واقعی — اگر مبدأ مجاز بود هدرهای CORS بچسبان
  const res = NextResponse.next();
  if (isAllowedOrigin(origin)) {
    for (const [key, value] of Object.entries(cors)) {
      res.headers.set(key, value);
    }
    res.headers.set("Vary", "Origin");
  }
  return res;
}

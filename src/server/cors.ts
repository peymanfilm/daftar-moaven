// CORS — کنترل مبدأ درخواست‌های بین‌دامنه‌ای (نسخهٔ اندروید Capacitor)
//
// • وب: UI و API روی یک دامنه‌اند → درخواست «same-origin» است و به CORS نیاز ندارد.
// • اندروید: WebView با مبدأ `https://localhost` (یا `capacitor://localhost`) اجرا
//   می‌شود و API روی دامنهٔ سرور است → درخواست بین‌دامنه‌ای می‌شود و مرورگر/WebView
//   پیش‌پرواز (OPTIONS) می‌فرستد.
//
// سیاست: فقط مبدأهای شناخته‌شده و صریح مجازند (allowlist)؛ هرگز `*` برگردانده
// نمی‌شود، چون کوکی نشست (`dm_session`) همراه درخواست می‌رود و با `*` مرورگر آن
// را رد می‌کند و ضمناً امنیت را پایین می‌آورد.

/** مبدأهای پیش‌فرض Capacitor — همیشه مجاز (فقط برای خود اپ) */
const CAPACITOR_ORIGINS = ["https://localhost", "capacitor://localhost", "http://localhost"];

/**
 * فهرست مجاز نهایی = مبدأهای Capacitor + هر مبدأیی که در `CORS_ALLOWED_ORIGINS`
 * (با کاما جدا شده) تعریف شده باشد. در توسعه، `http://localhost:3123` هم اضافه
 * می‌شود تا آزمون‌ها و اجرای محلی بدون تنظیم اضافه کار کنند.
 */
function allowedOrigins(): string[] {
  const extra = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const list = [...CAPACITOR_ORIGINS, ...extra];
  if (process.env.NODE_ENV !== "production") {
    list.push("http://localhost:3123", "http://localhost:3000", "http://127.0.0.1:3123");
  }
  return list;
}

/** آیا این مبدأ مجاز است؟ */
export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return allowedOrigins().includes(origin);
}

/**
 * هدرهای CORS برای پاسخ. اگر مبدأ مجاز نباشد، هدر CORS اضافه نمی‌شود
 * (مرورگر پاسخ را رد می‌کند — رفتار امن پیش‌فرض).
 */
export function corsHeaders(origin: string | null): Record<string, string> {
  if (!isAllowedOrigin(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin as string,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, accept",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

/**
 * مبدأ ثابتِ نسخهٔ اندروید — برای تنظیم هدر در `next.config.ts`.
 * WebView اندروید همیشه با `https://localhost` اجرا می‌شود (طبق
 * `server.androidScheme` در capacitor.config.ts)، پس یک مقدار ثابت کافی است.
 */
export const ANDROID_APP_ORIGIN = "https://localhost";

/**
 * مبدأیی که در هدر `Access-Control-Allow-Origin` نوشته می‌شود.
 *
 * نکتهٔ مهم استاندارد: این هدر **فقط یک مبدأ** می‌پذیرد (نه فهرست کاما-جدا)؛
 * مقدار چندگانه بی‌اعتبار است و مرورگر آن را رد می‌کند. چون هدرهای
 * `next.config.ts` ایستا هستند و نمی‌توانند مبدأ درخواست را بازتاب دهند،
 * یک مبدأ واحد انتخاب می‌شود:
 *   • پیش‌فرض: `https://localhost` (اپ اندروید)
 *   • قابل تغییر با `CORS_ALLOWED_ORIGINS` (فقط مقدار اول استفاده می‌شود)
 *
 * نسخهٔ وب نیازی به CORS ندارد، چون UI و API روی یک دامنه‌اند (same-origin).
 */
export function corsAllowOrigin(): string {
  const configured = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return configured[0] ?? ANDROID_APP_ORIGIN;
}

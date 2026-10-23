// آدرس پایهٔ API — یک نقطهٔ تصمیم برای وب و اندروید
//
// • نسخهٔ وب: مسیر نسبی ("" → "/api/...") چون API و UI روی یک دامنه‌اند.
// • نسخهٔ اندروید: خروجی استاتیک (STATIC_EXPORT) هیچ /api ندارد؛ پس باید
//   آدرس مطلق سرور از NEXT_PUBLIC_API_BASE خوانده شود.
//
// این فایل عمداً به @capacitor وابسته نیست تا در هر دو محیط قابل import باشد.

/** آدرس مطلق سرور برای نسخهٔ اندروید (در .env تنظیم می‌شود) */
const ENV_BASE = process.env.NEXT_PUBLIC_API_BASE?.trim() ?? "";

/** آیا کد در محیط بومی Capacitor اجرا می‌شود؟ (تشخیص بدون وابستگی) */
function isNativeRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return w.Capacitor?.isNativePlatform?.() === true;
}

/**
 * پایهٔ درخواست‌های API.
 * - وب: "" → مسیرهای نسبی مثل "/api/meetings"
 * - اندروید: مقدار NEXT_PUBLIC_API_BASE (مثلاً "https://api.example.com")
 */
export function apiBase(): string {
  if (isNativeRuntime()) return ENV_BASE.replace(/\/+$/, "");
  return "";
}

/** ساخت URL کامل برای یک مسیر API */
export function apiUrl(path: string): string {
  const base = apiBase();
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}${clean}`;
}

/** آیا در محیط بومی هستیم و آدرس سرور تنظیم نشده؟ (خطای پیکربندی) */
export function isApiMisconfigured(): boolean {
  return isNativeRuntime() && ENV_BASE === "";
}

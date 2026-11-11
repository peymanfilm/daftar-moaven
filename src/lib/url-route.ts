"use client";

// مسیرهای سبک اپ (SPA) — بدون ایجاد روت سرور جدید
//
// دلیل انتخاب query param به‌جای مسیر تخت (مثل /assignments):
// خروجی اندروید با STATIC_EXPORT ساخته می‌شود و در WebView مسیر تختِ بدون فایل
// به 404 می‌خورد؛ با `?page=...` همان index.html سرو می‌شود، لینک هیچ‌وقت
// نمی‌شکند، در حافظه/بازخوانی صفحه هم پایدار است و دکمهٔ بازگشت مرورگر کار می‌کند.
//
//   /                        → خانه
//   /?page=meetings          → صفحهٔ رویدادها
//   /?page=assignments       → صفحهٔ تکالیف
//   /?page=assignments&cat=council → دستهٔ «مصوبات» داخل تکالیف

/** کلیدهای صفحه در URL — نگاشت یک‌به‌یک با تب‌های پوسته */
export type PageKey =
  | "overview"
  | "meetings"
  | "assignments"
  | "followups"
  | "missions"
  | "notifications"
  | "directors"
  | "settings";

export const PAGE_KEYS: readonly PageKey[] = [
  "overview",
  "meetings",
  "assignments",
  "followups",
  "missions",
  "notifications",
  "directors",
  "settings",
];

/** دسته‌های صفحهٔ تکالیف — همان docTypeهای واقعی مدل داده */
export type AssignmentCat = "note" | "council" | "memo" | "verbal";

export const ASSIGNMENT_CATS: readonly AssignmentCat[] = ["note", "council", "memo", "verbal"];

function isPageKey(v: string | null): v is PageKey {
  return !!v && (PAGE_KEYS as readonly string[]).includes(v);
}

/** پارامترهای مسیر جاری (فقط در مرورگر) */
function params(): URLSearchParams | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search);
}

export function readPage(): PageKey | null {
  const p = params()?.get("page") ?? null;
  return isPageKey(p) ? p : null;
}

export function readCat(): AssignmentCat | null {
  const c = params()?.get("cat") ?? null;
  return c && (ASSIGNMENT_CATS as readonly string[]).includes(c) ? (c as AssignmentCat) : null;
}

/** ساخت آدرس از روی صفحه/دسته — خانه آدرس تخت `/` دارد */
export function buildUrl(page: PageKey | null, cat?: AssignmentCat | null): string {
  const sp = new URLSearchParams();
  if (page) sp.set("page", page);
  if (page === "assignments" && cat) sp.set("cat", cat);
  const qs = sp.toString();
  return qs ? `/?${qs}` : "/";
}

/** تغییر آدرس بدون بارگذاری مجدد؛ اگر تغییری نکرده باشد کاری نمی‌کند */
export function pushUrl(url: string, replace = false): void {
  if (typeof window === "undefined") return;
  const current = window.location.pathname + window.location.search;
  if (current === url) return;
  if (replace) window.history.replaceState({ url }, "", url);
  else window.history.pushState({ url }, "", url);
}

/** گوش‌دادن به بازگشت/جلوی مرورگر — خروجی: تابع حذف شنونده */
export function onRouteChange(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("popstate", handler);
  return () => window.removeEventListener("popstate", handler);
}

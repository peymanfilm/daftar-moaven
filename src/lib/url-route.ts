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

/** زیرنماهای کارتابل «همهٔ تکالیف» — از هاب با یک لمس در دسترس‌اند */
export type AssignmentView = "active" | "approvals" | "analytics" | "archive";

export const ASSIGNMENT_VIEWS: readonly AssignmentView[] = ["active", "approvals", "analytics", "archive"];

function isViewKey(v: string | null): v is AssignmentView {
  return !!v && (ASSIGNMENT_VIEWS as readonly string[]).includes(v);
}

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

/** زیرنمای کارتابل از آدرس (فقط وقتی دسته‌ای انتخاب نشده) */
export function readView(): AssignmentView | null {
  const v = params()?.get("view") ?? null;
  return isViewKey(v) ? v : null;
}

/** کلید فیلتر پیش‌فرض گزارش‌محور (drill-down) — هر نمای خودش تفسیرش می‌کند */
export function readRf(): string | null {
  return params()?.get("rf") ?? null;
}

/** فیلتر مسئول (شناسهٔ مدیرکل) از آدرس — برای پیوند گزارش‌ها به فهرست */
export function readDg(): string | null {
  return params()?.get("dg") ?? null;
}

export interface AssignUrlOpts {
  view?: AssignmentView | null;
  /** کلید فیلتر گزارش‌محور — فقط وقتی معنا دارد که cat یا view ست باشد */
  rf?: string | null;
  /** شناسهٔ مسئول (مدیرکل) برای فیلتر */
  dg?: string | null;
}

/** ساخت آدرس از روی صفحه/دسته — خانه آدرس تخت `/` دارد */
export function buildUrl(page: PageKey | null, cat?: AssignmentCat | null, opts?: AssignUrlOpts): string {
  const sp = new URLSearchParams();
  if (page) sp.set("page", page);
  if (page === "assignments" && cat) sp.set("cat", cat);
  if (page === "assignments" && !cat && opts?.view) sp.set("view", opts.view);
  if (page === "assignments" && (cat || opts?.view)) {
    if (opts?.rf) sp.set("rf", opts.rf);
    if (opts?.dg) sp.set("dg", opts.dg);
  }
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

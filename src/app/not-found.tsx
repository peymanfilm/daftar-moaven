import Link from "next/link";

// صفحهٔ «یافت نشد» — جایگزین نسخهٔ خودکار Next.js
//
// همان دلیلِ global-error: نسخهٔ خودکار `_not-found` در خروجی استاتیک
// (STATIC_EXPORT=1 برای APK اندروید) در زمان prerender به Contextهای
// داخلی وابسته می‌شود و build را با خطای useContext متوقف می‌کند.
// این فایل نسخهٔ ساده و بدون وابستگی به Context می‌دهد و با قواعد طراحی
// پروژه (تخت، RTL، توکن‌های رنگ، آیکون SVG درون‌خطی) هم‌راستاست.
//
// Layout ریشه (src/app/layout.tsx) این صفحه را در بر می‌گیرد، پس فونت،
// جهت RTL و تم از همان‌جا می‌آید و نیازی به تکرار <html>/<body> نیست.

export default function NotFound() {
  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-cbg p-4 text-ctext"
    >
      <section className="w-full max-w-md rounded-2xl border border-cborder bg-ccard p-6 text-center">
        <p className="num text-4xl font-bold text-cprimary">۴۰۴</p>
        <h1 className="mt-3 text-lg font-bold">صفحه پیدا نشد</h1>
        <p className="mt-2 text-sm leading-7 text-csoft">
          نشانی واردشده وجود ندارد یا جابه‌جا شده است.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-cprimary bg-cprimary-soft px-5 text-sm font-bold text-cprimary"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
          بازگشت به خانه
        </Link>
      </section>
    </main>
  );
}

"use client";

// صفحهٔ خطای سراسری — جایگزین نسخهٔ خودکار Next.js
//
// چرا این فایل لازم است: در خروجی استاتیک (STATIC_EXPORT=1 که مبنای APK
// اندروید است) Next.js نسخهٔ خودکار `_global-error` را در زمان build
// prerender می‌کند و آن نسخه به Contextهای داخلی React وابسته است که در
// مرحلهٔ prerender مقدارشان null است؛ نتیجه، شکست کل build با خطای
// «Cannot read properties of null (reading 'useContext')» است.
// با تعریف این فایل، Next از نسخهٔ خودکار استفاده نمی‌کند و build استاتیک
// کامل می‌شود. طبق قواعد طراحی پروژه: تخت، بدون سایه/گرادیان، RTL،
// فقط توکن‌های رنگ globals.css.
//
// نکته: در global-error نمی‌توان از Providers، next/font یا هوک‌های
// Context استفاده کرد چون همین فایل جایگزین ریشهٔ خراب‌شده است؛ پس تمام
// استایل‌ها inline و با متغیرهای CSS موجود نوشته شده‌اند.
//
// همچنین هیچ import دیگری (حتی آیکون‌های lucide-react) مجاز نیست: آن‌ها
// هنگام prerender بیرون از درخت React رندر می‌شوند و useContext در آن‌ها
// null است — همان خطایی که این فایل می‌خواهد رفع کند. آیکون به‌صورت
// SVG درون‌خطی رسم می‌شود.

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fa" dir="rtl" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg)",
          color: "var(--text)",
          fontFamily: "Vazirmatn, system-ui, sans-serif",
          padding: 16,
        }}
      >
        <main
          style={{
            width: "100%",
            maxWidth: 420,
            border: "1px solid var(--card-border)",
            borderRadius: 16,
            background: "var(--card-solid)",
            padding: 24,
            textAlign: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            خطای غیرمنتظره
          </h1>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: 14,
              lineHeight: 1.9,
              color: "var(--text-soft)",
            }}
          >
            در اجرای برنامه مشکلی پیش آمد. می‌توانید دوباره تلاش کنید؛ اگر
            تکرار شد، صفحه را ببندید و باز کنید.
          </p>
          {error.digest ? (
            <p
              style={{
                margin: "10px 0 0",
                fontSize: 12,
                color: "var(--muted)",
                fontFeatureSettings: '"ss01", "tnum"',
              }}
            >
              شناسهٔ خطا: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 20,
              minHeight: 48,
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              border: "1px solid var(--primary)",
              borderRadius: 12,
              background: "var(--primary-soft)",
              color: "var(--primary)",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            تلاش دوباره
          </button>
        </main>
      </body>
    </html>
  );
}

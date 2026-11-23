import type { NextConfig } from "next";

/**
 * حالت پیش‌فرض: standalone (اجرای سرور Node)
 * حالت STATIC_EXPORT=1: خروجی استاتیک برای WebView اندروید (Capacitor)
 *
 * نکتهٔ مهم: خروجی استاتیک نمی‌تواند Route Handler داشته باشد، اما نسخهٔ
 * اندروید به API سرور (NEXT_PUBLIC_API_BASE) وصل می‌شود و به routeهای
 * محلی نیازی ندارد. پس در حالت استاتیک، پسوند `ts` را از فهرست
 * pageExtensions حذف می‌کنیم تا پوشهٔ `src/app/api/**\/route.ts` هرگز
 * به‌عنوان route شناسایی نشود و بیلد اندروید نشکند. (فایل‌های .tsx دست‌نخورده‌اند)
 */
const isStaticExport = process.env.STATIC_EXPORT === "1";

/**
 * هدرهای امنیتی — فقط در بیلد سروری اعمال می‌شوند.
 * در خروجی استاتیک (WebView اندروید) سروری وجود ندارد که هدر بفرستد و این
 * تنظیم بی‌اثر می‌شود؛ پس در آن حالت نادیده گرفته می‌شود.
 *
 * نکته: CSP اینجا سخت‌گیرانه نیست چون اپ از استایل‌های inline
 * (style={{...}} و متغیرهای CSS) و تصاویر data: URI استفاده می‌کند.
 * مقادیر با نیازهای واقعی همین پروژه هم‌راستا شده‌اند.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  // ---------------------------------------------------------------------------
  // بهینه‌سازی مصرف منابع در پروداکشن
  // ---------------------------------------------------------------------------

  // غیرفعال کردن Turbopack و استفاده از webpack برای کاهش مصرف RAM
  // Turbopack سریع‌تره ولی حافظه بیشتری مصرف می‌کنه
  // بهینه‌سازی import پکیج‌های بزرگ (lucide, radix-ui, etc.)
  experimental: {
    optimizePackageImports: ['lucide-react', '@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', '@radix-ui/react-select', '@radix-ui/react-tabs', '@dnd-kit/core', '@dnd-kit/sortable', 'sonner', 'date-fns'],
  },

  // ---------------------------------------------------------------------------
  // تنظیمات اصلی output
  // ---------------------------------------------------------------------------
  ...(isStaticExport
    ? { output: "export" as const, trailingSlash: true, images: { unoptimized: true } }
    : {
        output: "standalone" as const,
        // فایل نسخهٔ فعال اپ موبایل — خوانده‌شده در runtime توسط /api/app-version
        // باید همراه خروجی standalone کپی شود وگرنه fallback فایل در سرور پیدا نمی‌شود
        outputFileTracingIncludes: { "/api/app-version": ["./config/app-release.json"] },
      }),
  // در بیلد استاتیک فقط .tsx/.jsx به‌عنوان route شناسایی می‌شوند (بدون route.ts)
  // خروجی استاتیک نمی‌تواند Route Handler داشته باشد، پس پسوند ts از pageExtensions حذف می‌شود
  // تا پوشهٔ src/app/api/**\/route.ts هرگز به‌عنوان route شناسایی نشود.
  ...(isStaticExport ? { pageExtensions: ["tsx", "jsx"] } : {}),
  typescript: {
    // در پروداکشن خطاهای تایپ باید بیلد را متوقف کنند (هیچ خطای تایپی پنهان نمی‌ماند)
    ignoreBuildErrors: false,
  },
  reactStrictMode: false,
  // هدرهای امنیتی روی همهٔ مسیرهای وب (در حالت استاتیک اعمال نمی‌شود)
  // نکته: هدرهای CORS مسیرهای /api اینجا نیست — مالکشان src/proxy.ts است
  // (پاسخ پویا به مبدأ مجاز؛ پاسخ استاتیکِ تک‌مقداری برای WebView اپ کافی نبود).
  ...(isStaticExport
    ? {}
    : {
        async headers() {
          return [
            { source: "/:path*", headers: securityHeaders },
            // مسیرهای API نباید کش شوند (پاسخ‌ها per-user و حساس‌اند)
            {
              source: "/api/:path*",
              headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
            },
          ];
        },
      }),
};

export default nextConfig;

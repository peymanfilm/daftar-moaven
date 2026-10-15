import type { NextConfig } from "next";

/**
 * حالت پیش‌فرض: standalone (اجرای سرور Node)
 * حالت STATIC_EXPORT=1: خروجی استاتیک برای WebView اندروید (Capacitor)
 */
const nextConfig: NextConfig = {
  ...(process.env.STATIC_EXPORT === "1"
    ? { output: "export" as const, trailingSlash: true, images: { unoptimized: true } }
    : { output: "standalone" as const }),
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;

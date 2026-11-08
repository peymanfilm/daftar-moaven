import type { CapacitorConfig } from "@capacitor/cli";

/**
 * پیکربندی Capacitor برای تولید خروجی اندروید (APK / AAB)
 * — آماده انتشار در کافه‌بازار و مایکت
 */
const config: CapacitorConfig = {
  appId: "ir.karsaz.app",
  appName: "Karsaz", // نام نصب روی دستگاه — دقیقاً Karsaz بدون پیشوند/پسوند
  webDir: "out",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: "#040D1D",
    // اندروید ۱۵ (edge-to-edge اجباری): حاشیه‌ها خودکار برای جلوگیری از
    // هم‌پوشانی محتوا با نوار وضعیت و نوار ناوبری سیستم تنظیم می‌شود
    adjustMarginsForEdgeToEdge: "auto",
  },
  server: {
    androidScheme: "https",
    cleartext: false,
  },
  plugins: {
    // HTTP بومی: fetch/XHR از پشتهٔ نیتیو اندروید رد می‌شود و محدودیت CORS
    // مروگر عملاً حذف می‌شود. سرور فعلی هدر CORS را برای مبدأ WebView
    // (https://localhost) برنمی‌گرداند؛ با این قابلیت اپ مستقل از هدرهای
    // سرور کار می‌کند. (کوکی نشست dm_session هم نیتیو مدیریت می‌شود)
    CapacitorHttp: {
      enabled: true,
    },
    // کیبورد: WebView با باز شدن کیبورد کوچک می‌شود تا فیلد فعال و
    // دکمه‌های چسبان پایین فرم‌ها همیشه قابل دسترس بمانند
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
    // اعلان‌های سیستم: آیکون تک‌رنگ برند در نوار وضعیت و رنگ برند برای آیکون اعلان
    // (آیکون با scripts/android-notification-icon.mjs در res/drawable ساخته می‌شود)
    LocalNotifications: {
      smallIcon: "ic_stat_karsaz",
      iconColor: "#2f7df6",
    },
  },
};

export default config;

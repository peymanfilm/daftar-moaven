import type { CapacitorConfig } from "@capacitor/cli";

/**
 * پیکربندی Capacitor برای تولید خروجی اندروید (APK / AAB)
 * — آماده انتشار در کافه‌بازار و مایکت
 */
const config: CapacitorConfig = {
  appId: "ir.karsaz.app",
  appName: "کارساز",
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
    // TODO: آدرس دامنه واقعی هاست را جایگزین کنید
    url: "https://your-domain.ir",
    cleartext: false,
  },
  plugins: {
    // کیبورد: WebView با باز شدن کیبورد کوچک می‌شود تا فیلد فعال و
    // دکمه‌های چسبان پایین فرم‌ها همیشه قابل دسترس بمانند
    Keyboard: {
      resize: "native",
      resizeOnFullScreen: true,
    },
  },
};

export default config;

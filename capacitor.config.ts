import type { CapacitorConfig } from "@capacitor/cli";

/**
 * پیکربندی Capacitor برای تولید خروجی اندروید (APK / AAB)
 * — آماده انتشار در کافه‌بازار و مایکت
 */
const config: CapacitorConfig = {
  appId: "ir.deputyship.executivetime",
  appName: "زمان مدیران",
  webDir: "out",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: "#040D1D",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;

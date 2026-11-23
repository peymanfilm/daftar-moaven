// نصب به‌روزرسانی از داخل خود اپ — پل جاوااسکریپت پلاگین محلی AppUpdater
//
// جریان: canInstall → (در صورت نبود مجوز) openInstallPermissionSettings →
// downloadAndInstall با رویداد پیشرفت → نصب‌کنندهٔ اندروید خودکار باز می‌شود.
// در وب (غیرنیتیو) به الگوی قبلی — بازکردن لینک در مرورگر سیستم — برمی‌گردد.

import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export type UpdatePhase = "download" | "install";

export interface UpdateProgress {
  phase: UpdatePhase;
  percent: number;
  received: number;
  total: number;
}

interface AppUpdaterPlugin {
  canInstall(): Promise<{ can: boolean }>;
  openInstallPermissionSettings(): Promise<void>;
  downloadAndInstall(options: { url: string }): Promise<void>;
  addListener(
    eventName: "progress",
    listenerFunc: (data: UpdateProgress) => void,
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>("AppUpdater");

/** آیا نصب درون‌برنامه‌ای در این محیط ممکن است؟ (فقط نیتیو) */
export function canInstallInApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** باز کردن صفحهٔ مجوز «نصب برنامه‌های ناشناس» — فقط نیتیو */
export async function openInstallPermissionSettings(): Promise<void> {
  await AppUpdater.openInstallPermissionSettings();
}

/**
 * دانلود نسخهٔ جدید داخل خود اپ و اجرای نصب‌کنندهٔ اندروید.
 * خروجی: "opened" نصب‌کننده باز شد، "permission-needed" ابتدا مجوز لازم است.
 * در وب همیشه fallback می‌شود (مرورگر سیستم).
 */
export async function installUpdateInApp(
  url: string,
  onProgress: (p: UpdateProgress) => void,
): Promise<"opened" | "permission-needed"> {
  if (!Capacitor.isNativePlatform()) {
    window.open(url, "_blank");
    return "opened";
  }
  const { can } = await AppUpdater.canInstall();
  if (!can) return "permission-needed";
  const handle = await AppUpdater.addListener("progress", (p) => onProgress(p));
  try {
    await AppUpdater.downloadAndInstall({ url });
    return "opened";
  } finally {
    void handle.remove();
  }
}

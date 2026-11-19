// پل Capacitor — همه قابلیت‌های نیتیو فقط روی پلتفرم بومی اجرا می‌شوند
// و نسخه وب کاملاً دست‌نخورده باقی می‌ماند (guard با isNativePlatform).

import { Capacitor, registerPlugin } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Keyboard } from "@capacitor/keyboard";
import { App as CapApp } from "@capacitor/app";
import { handleBack } from "./back-handler";

/** آیا روی پلتفرم نیتیو (اندروید/iOS از طریق Capacitor) اجرا می‌شود؟ */
export const isNative = (): boolean => Capacitor.isNativePlatform();

const templateFile = registerPlugin<{ save(options: { name: string; data: string }): Promise<void> }>("TemplateFile");

export async function saveNativeTemplate(name: string, bytes: Uint8Array): Promise<void> {
  if (!isNative()) throw new Error("ذخیره بومی فقط در اپ در دسترس است");
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  await templateFile.save({ name, data: btoa(binary) });
}

/** رنگ پس‌زمینه نوار وضعیت — هم‌تراز با توکن --bg در globals.css */
export const BG_COLOR = {
  dark: "#040d1d",
  light: "#eef2f9",
} as const;

export type ThemeName = keyof typeof BG_COLOR;

/**
 * هماهنگ‌سازی نوار وضعیت اندروید با تم برنامه:
 * - استایل تیره/روشن متن نوار
 * - رنگ پس‌زمینه هم‌رنگ پس‌زمینه اپ
 * - عدم هم‌پوشانی WebView با نوار وضعیت (محتوا زیر نوار سیستم نمی‌رود)
 */
export async function syncStatusBar(theme: ThemeName): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: BG_COLOR[theme] });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // بی‌صدا — پلتفرمِ فعلی این قابلیت را پشتیبانی نمی‌کند
  }
}

/**
 * اصلاح رفتار کیبورد در فرم‌ها (فقط نیتیو):
 * - با باز شدن کیبورد، فیلد فعال به مرکز دید اسکرول می‌شود
 * - کلاس kb-open روی <html> برای تنظیمات اختیاری CSS
 * - resize: "native" در capacitor.config باعث می‌شود WebView کوچک شود و
 *   دکمه‌های چسبان پایین فرم‌ها همیشه بالای کیبورد قابل دسترس بمانند.
 */
export function initKeyboardFix(): () => void {
  if (!isNative()) return () => {};

  const scrollFocusedIntoView = () => {
    window.setTimeout(() => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) {
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    }, 80);
  };

  const subs = [
    Keyboard.addListener("keyboardWillShow", () => {
      document.documentElement.classList.add("kb-open");
      scrollFocusedIntoView();
    }),
    Keyboard.addListener("keyboardWillHide", () => {
      document.documentElement.classList.remove("kb-open");
    }),
  ];
  return () => {
    Promise.all(subs)
      .then((handles) => handles.forEach((l) => l.remove()))
      .catch(() => {});
  };
}

/**
 * دکمه بازگشت سخت‌افزاری اندروید (فقط نیتیو):
 * ۱) اول نزدیک‌ترین دیالوگ/پنل/برگهٔ باز بسته می‌شود (پشتهٔ back-handler)
 * ۲) اگر چیزی باز نبود، onUnhandled مسیر صفحات را برمی‌گرداند
 * ۳) اگر آن هم مصرف نکرد، برنامه بسته می‌شود (رفتار استاندارد اندروید در ریشه)
 */
export function initAndroidBack(onUnhandled: () => boolean): () => void {
  if (!isNative()) return () => {};
  const sub = CapApp.addListener("backButton", () => {
    if (handleBack()) return; // پنل باز بسته شد
    if (!onUnhandled()) {
      CapApp.exitApp().catch(() => {});
    }
  });
  return () => {
    sub.then((l) => l.remove()).catch(() => {});
  };
}

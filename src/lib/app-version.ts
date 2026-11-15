// نسخهٔ اپ موبایل — مقایسهٔ semver، خواندن نسخهٔ نصب‌شده (نیتیو) و نسخهٔ فعال سرور
//
// منبع نسخهٔ نصب‌شده: versionName در android/app/build.gradle که پلاگین
// @capacitor/app (App.getInfo) آن را می‌دهد — فقط روی پلتفرم نیتیو معنا دارد.
// منبع نسخهٔ مجاز: GET /api/app-version (عمومی، بدون ورود) — آخرین انتشار دفتر.
// قاعدهٔ تصمیم:
//  - قدیمی‌تر از minVersion → بلاک کامل (اجباری)
//  - force فعال و قدیمی‌تر از نسخهٔ جدید → بلاک کامل
//  - فقط قدیمی‌تر از نسخهٔ جدید → هشدار غیرمسدودکننده
//  - خطای شبکه بحرانی نیست (fail-open) — در resume بعدی دوباره بررسی می‌شود

import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { apiUrl } from "./api-base";

/** نسخهٔ فعال اپ موبایل از سرور — پاسخ عمومی /api/app-version */
export interface AppReleaseInfo {
  /** نسخهٔ جدید — semver سه‌جزئی، هم‌ارز versionName در build.gradle */
  version: string;
  /** حداقل نسخهٔ مجاز — زیر این بلاک اجباری است */
  minVersion: string;
  /** لینک مستقیم دانلود APK — با مرورگر سیستم باز می‌شود */
  apkUrl: string;
  /** شرح تغییرات برای کاربر */
  notes: string;
  /** اجبار کامل برای هر نسخهٔ قدیمی‌تر از نسخهٔ جدید */
  force: boolean;
  publishedAt: string;
}

/** مقایسهٔ semver سه‌جزئی — عدد مثبت یعنی a جدیدتر از b */
export function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((x) => parseInt(x, 10) || 0);
  const pb = b.split(".").map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** نسخهٔ نصب‌شدهٔ اپ — فقط روی نیتیو؛ وب همیشه null برمی‌گرداند */
export async function getInstalledAppVersion(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const info = await CapApp.getInfo();
    return info.version || null;
  } catch {
    return null;
  }
}

/** نسخهٔ فعال سرور — بی‌صدا null در خطا تا قطعی شبکه اپ را قفل نکند */
export async function fetchAppRelease(): Promise<AppReleaseInfo | null> {
  try {
    const res = await fetch(apiUrl("/api/app-version"), { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as { release: AppReleaseInfo | null };
    return data.release ?? null;
  } catch {
    return null;
  }
}

/** وضعیت نسخهٔ نصب‌شده نسبت به انتشار فعال سرور */
export function releaseStatusFor(
  installed: string,
  release: AppReleaseInfo,
): "blocked" | "available" | "ok" {
  if (compareSemver(installed, release.minVersion) < 0) return "blocked";
  if (release.force && compareSemver(installed, release.version) < 0) return "blocked";
  if (compareSemver(installed, release.version) < 0) return "available";
  return "ok";
}

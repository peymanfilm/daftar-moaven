// سرویس نسخهٔ اپ موبایل — انتشار نسخهٔ جدید و خواندن نسخهٔ فعال
//
// چرخه: هر بار APK جدید تولید شد (versionName در android/app/build.gradle)،
// دفتر از تب «تنظیمات» پنل، همان نسخه را با لینک دانلود منتشر می‌کند.
// اپ موبایل هنگام اجرا و پس از هر resume نسخهٔ فعال را می‌خواند و اگر
// قدیمی‌تر از حد مجاز باشد، گیت به‌روزرسانی اجباری نشان می‌دهد.
//
// منبع نسخهٔ فعال: اول پایگاه‌داده (انتشار از پنل)، و اگر هیچ ردیف فعالی
// نبود، فایل پیکربندی داخل مخزن config/app-release.json — تا انتشار نسخهٔ
// جدید بدون وابستگی خارجی، صرفاً با آپدیت همین فایل در پروژه هم ممکن باشد.

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { prisma } from "@/lib/db";
import type { AppReleasePublishInput } from "@/server/validators";

export type AppReleaseRow = {
  id: string;
  version: string;
  minVersion: string;
  apkUrl: string;
  notes: string;
  force: boolean;
  active: boolean;
  publishedAt: Date;
  publishedByName: string | null;
};

/** انتشار نسخهٔ جدید — در یک تراکنش، انتشارهای قبلی غیرفعال و نسخهٔ جدید فعال می‌شود */
export async function publishAppRelease(
  input: AppReleasePublishInput,
  publisher: { id?: string; name?: string },
): Promise<AppReleaseRow> {
  return prisma.$transaction(async (tx) => {
    await tx.appRelease.updateMany({ where: { active: true }, data: { active: false } });
    return tx.appRelease.create({
      data: {
        version: input.version,
        minVersion: input.minVersion,
        apkUrl: input.apkUrl,
        notes: input.notes ?? "",
        force: input.force,
        active: true,
        publishedById: publisher.id ?? null,
        publishedByName: publisher.name ?? null,
      },
    });
  });
}

/** نسخهٔ فعال از فایل پیکربندی مخزن — bootstrap تا پیش از نخستین انتشار از پنل */
async function releaseFromFile(): Promise<AppReleaseRow | null> {
  try {
    const raw = await readFile(resolve(process.cwd(), "config/app-release.json"), "utf8");
    const cfg = JSON.parse(raw) as {
      version?: string;
      minVersion?: string;
      apkUrl?: string;
      notes?: string;
      force?: boolean;
      publishedAt?: string;
    };
    if (!cfg.version || !cfg.apkUrl) return null;
    return {
      id: "config-file",
      version: cfg.version,
      minVersion: cfg.minVersion ?? "0.0.0",
      apkUrl: cfg.apkUrl,
      notes: cfg.notes ?? "",
      force: cfg.force ?? false,
      active: true,
      publishedAt: cfg.publishedAt ? new Date(cfg.publishedAt) : new Date(0),
      publishedByName: "config/app-release.json",
    };
  } catch {
    return null; // فایل نبود یا نامعتبر بود — بی‌صدا مثل «نسخه‌ای منتشر نشده»
  }
}

/** نسخهٔ فعال فعلی — اول پایگاه‌داده، سپس فایل پیکربندی پروژه؛ مبنای گیت به‌روزرسانی اپ */
export async function getActiveAppRelease(): Promise<AppReleaseRow | null> {
  const row = await prisma.appRelease.findFirst({ where: { active: true }, orderBy: { publishedAt: "desc" } });
  if (row) return row;
  return releaseFromFile();
}

/** تاریخچهٔ انتشارها — فقط برای پنل مدیریت */
export async function listAppReleases(limit = 8): Promise<AppReleaseRow[]> {
  return prisma.appRelease.findMany({ orderBy: { publishedAt: "desc" }, take: limit });
}

/** نمای عمومی نسخهٔ فعال — همان چیزی که گیت اپ می‌خواند؛ بدون دادهٔ حساس */
export function publicReleaseView(r: AppReleaseRow | null) {
  if (!r) return null;
  return {
    version: r.version,
    minVersion: r.minVersion,
    apkUrl: r.apkUrl,
    notes: r.notes,
    force: r.force,
    publishedAt: r.publishedAt.toISOString(),
  };
}

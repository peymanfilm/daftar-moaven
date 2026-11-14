// تنظیمات دفتر — سینگلتون «global» (تنظیمات سطح سازمان، مشترک بین همهٔ کاربران)

import type { AppSetting, ThemeName } from "@prisma/client";
import { prisma } from "@/lib/db";

export const SETTINGS_ID = "global";

/** مقادیر پیش‌فرض — مطابق DEFAULT_SETTINGS در کلاینت (شنبه..چهارشنبه، ۸ تا ۱۵) */
const DEFAULTS = {
  workDays: [0, 1, 2, 3],
  workStart: 8 * 60,
  workEnd: 15 * 60,
  specialAlert: true,
  theme: "dark" as ThemeName,
  autoSync: true,
};

/** خواندن تنظیمات — اگر رکورد وجود نداشت، پیش‌فرض ساخته و برگردانده می‌شود */
export async function getSettings(): Promise<AppSetting> {
  return prisma.appSetting.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, ...DEFAULTS },
    update: {},
  });
}

/** ویرایش تنظیمات — فقط فیلدهای ارسالی تغییر می‌کنند */
export async function updateSettings(patch: {
  workDays?: number[];
  workStart?: number;
  workEnd?: number;
  specialAlert?: boolean;
  theme?: ThemeName;
  autoSync?: boolean;
  sysReminders?: boolean;
  reminderLead?: number;
  morningDigest?: boolean;
  digestMin?: number;
  autoSmsReminder?: boolean;
  autoSmsReminderLead?: number;
  /** عناوین جلسات پرتکرار برای نوع سند «مصوبه» */
  councilTitles?: string[];
}): Promise<AppSetting> {
  await getSettings();
  return prisma.appSetting.update({ where: { id: SETTINGS_ID }, data: patch });
}

// ---------------- تنظیمات ----------------

import type { AppSetting } from "@prisma/client";

export function serializeSettings(s: AppSetting) {
  return {
    workDays: s.workDays,
    workStart: s.workStart,
    workEnd: s.workEnd,
    specialAlert: s.specialAlert,
    theme: s.theme,
    autoSync: s.autoSync,
    sysReminders: s.sysReminders,
    reminderLead: s.reminderLead,
    morningDigest: s.morningDigest,
    digestMin: s.digestMin,
    autoSmsReminder: s.autoSmsReminder,
    autoSmsReminderLead: s.autoSmsReminderLead,
    // عناوین جلسات پرتکرار (مصوبه) — Json؟ با نرمال‌سازی به آرایهٔ رشتهٔ تمیز
    councilTitles: Array.isArray(s.councilTitles)
      ? s.councilTitles.filter((t): t is string => typeof t === "string" && t.trim().length > 0)
      : [],
  };
}

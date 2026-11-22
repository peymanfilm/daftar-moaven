import { z } from "zod";
import { minute } from "./common";

export const updateSettingsSchema = z.object({
  workDays: z.array(z.number().int().min(0).max(6)).min(1).optional(),
  workStart: minute.optional(),
  workEnd: minute.optional(),
  specialAlert: z.boolean().optional(),
  theme: z.enum(["dark", "light"]).optional(),
  autoSync: z.boolean().optional(),
  sysReminders: z.boolean().optional(),
  reminderLead: minute.optional(),
  morningDigest: z.boolean().optional(),
  digestMin: minute.optional(),
  // یادآور پیامکی خودکار پیش از رویداد — فقط دفتر می‌تواند تغییر دهد
  autoSmsReminder: z.boolean().optional(),
  autoSmsReminderLead: z.number().int().min(5, "حداقل ۵ دقیقه قبل از رویداد").max(10080, "حداکثر ۷ روز قبل از رویداد").optional(),
  // عناوین جلسات پرتکرار برای نوع سند «مصوبه» — انتخاب سریع در فرم تکلیف جدید
  councilTitles: z
    .array(z.string().trim().min(1).max(120))
    .max(100, "حداکثر ۱۰۰ عنوان جلسه قابل ثبت است")
    .optional(),
});

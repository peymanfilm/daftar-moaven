// ---------------- پیامک (دعوت / لغو) و یادآوری زمان‌بندی‌شده ----------------

import { z } from "zod";
import { ids, minute } from "./common";

export const smsInviteSchema = z.object({
  userIds: ids.optional(),
  guestIds: ids.optional(),
  /** متن دلخواه — خالی = قالب پیش‌فرض با عنوان/تاریخ/ساعت/مکان */
  message: z.string().max(500).optional(),
  /** ارسال مجدد باوجود دعوت اخیر — محافظ ارسال تکراری را باز می‌کند */
  resend: z.boolean().optional(),
});

export const smsCancelNotifySchema = z.object({
  /** درج علت لغو در پیامک — با پیش‌نمایش و تأیید کاربر انجام می‌شود */
  includeReason: z.boolean().optional(),
  message: z.string().max(500).optional(),
  resend: z.boolean().optional(),
});

/** گزارش ارسال دستگاه (پل دستگاه — گوشی شخصی) */
export const deviceReportSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        ok: z.boolean(),
        error: z.string().max(500).optional(),
        providerMessageId: z.string().max(100).optional(),
      }),
    )
    .min(1)
    .max(100),
});

/** عملیات روی پل دستگاه — فعال‌سازی / بازتولید توکن / غیرفعال‌سازی */
export const deviceTokenActionSchema = z.object({
  action: z.enum(["enable", "regenerate", "disable"]),
});

/** تنظیمات پنل پیامک از صفحهٔ تنظیمات — همهٔ فیلدها اختیاری؛ رشتهٔ خالی یعنی پاک شدن */
export const smsPanelSettingsSchema = z.object({
  smsPanelUrl: z
    .union([z.string().trim().url("آدرس پنل معتبر نیست (https://...)").max(500), z.literal(""), z.null()])
    .optional(),
  smsPanelApiKey: z.union([z.string().trim().max(200), z.literal(""), z.null()]).optional(),
  smsPanelSender: z.union([z.string().trim().max(32), z.literal(""), z.null()]).optional(),
});

/** پیامک آزمایشی از صفحهٔ تنظیمات — شمارهٔ گیرنده (نرمال‌سازی شماره سمت سرویس انجام می‌شود) */
export const smsTestSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(10, "شمارهٔ همراه را کامل وارد کنید")
    .max(16, "شمارهٔ همراه بیش از حد طولانی است"),
  message: z.string().trim().max(400).optional(),
});

/** یادآوری پیامکی — جایگزین کامل یادآوری‌های در صف رویداد */
export const remindersSchema = z.object({
  items: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("hours_24") }),
        z.object({ kind: z.literal("night_before"), nightHour: minute }),
        z.object({ kind: z.literal("custom_minutes"), leadMinutes: z.number().int().min(5).max(10080) }),
      ]),
    )
    .max(5),
});

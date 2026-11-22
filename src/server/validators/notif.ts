// ---------------- اعلان‌ها و تنظیمات ----------------

import { z } from "zod";
import { ids } from "./common";

export const markReadSchema = z.object({ ids: ids.min(1) });

/** فیلترهای فهرست اعلان‌ها */
export const notifListQuerySchema = z.object({
  unreadOnly: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
});

/** ساخت اعلان (فقط برای نقش‌های مدیریتی) */
export const createNotifSchema = z.object({
  kind: z.enum(["reminder", "moved", "invite", "cancel", "info", "accepted", "rejected"]),
  title: z.string().min(2, "عنوان اعلان را وارد کنید"),
  body: z.string().min(1, "متن اعلان را وارد کنید"),
});

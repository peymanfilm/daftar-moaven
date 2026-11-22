// ---------------- مکان‌ها و اتاق‌های رویداد ----------------

import { z } from "zod";

export const locationKindEnum = z.enum(["room", "hall", "external", "online", "other"]);

export const createLocationSchema = z.object({
  name: z.string().trim().min(2, "نام مکان را وارد کنید").max(120),
  kind: locationKindEnum.optional(),
  capacity: z.number().int().positive().max(100000).nullish(),
  sort: z.number().int().min(0).max(9999).optional(),
});

/** ویرایش جزئی مکان — شامل فعال/غیرفعال‌سازی */
export const updateLocationSchema = createLocationSchema.partial().extend({
  isActive: z.boolean().optional(),
});

/** فیلترهای فهرست مکان‌ها */
export const locationListQuerySchema = z.object({
  includeInactive: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  kind: locationKindEnum.optional(),
});

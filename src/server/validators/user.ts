// ---------------- کاربران ----------------

import { z } from "zod";
import { phone, username } from "./common";

export const userRoleEnum = z.enum(["boss", "director", "expert", "secretary"]);

export const createUserSchema = z.object({
  name: z.string().min(2),
  roleTitle: z.string().min(2),
  userRole: userRoleEnum,
  username,
  phone,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "رنگ باید کد hex باشد"),
  photo: z
    .string()
    .max(700_000, "حجم عکس بیش از حد مجاز است")
    .refine((v) => v.startsWith("/") || v.startsWith("data:image/"), "مسیر عکس نامعتبر است")
    .nullable()
    .optional(),
  outOfOffice: z.boolean().optional(),
  password: z.string().min(4).optional(),
});

// تغییر نقش از مسیر ویرایش عمومی کاربر ممنوع است — نقش فقط با endpoint اختصاصی
// «تخصیص نقش» (/api/access/users/:id/role) با ثبت دلیل و تاریخچه عوض می‌شود.
// اگر کلاینت فیلد userRole بفرستد، route با ۴۰۳ و پیام فارسی رد می‌کند.
export const updateUserSchema = createUserSchema.partial().omit({ userRole: true }).extend({
  isActive: z.boolean().optional(),
});

/** فیلترهای فهرست کاربران */
export const userListQuerySchema = z.object({
  /** نمایش کاربران بایگانی‌شده (حذف نرم) */
  includeDeleted: z
    .union([z.literal("true"), z.literal("false")])
    .transform((x) => x === "true")
    .optional(),
  includeInactive: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
  userRole: userRoleEnum.optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

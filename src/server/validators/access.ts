// ---------------- کنترل دسترسی (نقش‌ها و مجوزهای داینامیک) ----------------

import { z } from "zod";

const accessReason = z
  .string()
  .trim()
  .min(3, "دلیل تغییر را بنویسید (حداقل ۳ نویسه)")
  .max(300, "دلیل تغییر بیش از حد طولانی است");

export const assignableRoleEnum = z.enum(["boss", "secretary", "director"]);

/** تغییر مجوزهای یک نقش — با نسخهٔ انتظاری برای جلوگیری از بازنویسی بی‌اطلاع */
export const rolePermissionPatchSchema = z.object({
  changes: z
    .array(z.object({ permissionId: z.string().min(3).max(80), enabled: z.boolean() }))
    .min(1, "حداقل یک تغییر لازم است")
    .max(60),
  /** نسخه‌ای که کلاینت دیده بود — اگر سرور جلوتر باشد، ۴۰۹ برمی‌گردد */
  version: z.number().int().min(1),
  reason: accessReason,
});

/** تخصیص نقش به کاربر — با دلیل الزامی */
export const roleAssignSchema = z.object({
  role: assignableRoleEnum,
  reason: accessReason,
});

/** فیلترهای صفحهٔ «کاربران و نقش‌ها» */
export const accessUserListQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  userRole: assignableRoleEnum.optional(),
  active: z
    .union([z.literal("true"), z.literal("false")])
    .transform((v) => v === "true")
    .optional(),
});

/** پرس‌وجوی تاریخچهٔ تغییرات دسترسی */
export const auditQuerySchema = z.object({
  take: z.coerce.number().int().min(1).max(200).default(50),
  skip: z.coerce.number().int().min(0).max(10000).default(0),
  action: z.enum(["role_changed", "permission_changed"]).optional(),
});

/** ارزیابی مجوز روی یک رکورد مشخص — تفکیک مجوز کلی از مجوز رکوردی */
export const accessCheckSchema = z.object({
  permissionId: z.string().min(3).max(80),
  meetingId: z.string().min(3).optional(),
  assignmentId: z.string().min(3).optional(),
});

// ---------------- احراز هویت ----------------

import { z } from "zod";
import { phone, username } from "./common";

export const otpRequestSchema = z.object({
  phone,
});

/** ورود اصلی سامانه: نام کاربری + رمز عبور */
export const loginSchema = z.object({
  username,
  password: z.string().min(4, "رمز عبور حداقل ۴ کاراکتر است"),
});

/** ورود با کد یکبارمصرف — برای فازهای بعدی (پنل پیامک) نگه داشته شده است */
export const otpLoginSchema = z.object({
  phone,
  code: z.string().regex(/^\d{4,6}$/),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ---------------- ابزارهای پایه ----------------

import { z } from "zod";

/** تاریخ شمسی «1404-07-23» */
export const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "قالب تاریخ باید ۱۴۰۴-۰۷-۲۳ باشد");

/** دقیقه از نیمه‌شب */
export const minute = z.number().int().min(0).max(1439);

/** شماره همراه ایران — ارقام لاتین، ۱۱ رقم با ۰۹ */
export const phone = z
  .string()
  .regex(/^09\d{9}$/, "شماره همراه معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)");

/** نام کاربری ورود — لاتین/رقم، ۳ تا ۳۲ نویسه */
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,31}$/, "نام کاربری باید ۳ تا ۳۲ نویسهٔ لاتین/رقم باشد");

export const id = z.string().min(1);
export const ids = z.array(id);

/** شمارهٔ موبایل ایران — فقط ارقام؛ نرمال‌سازی سمت سرویس انجام می‌شود */
export const mobileString = z
  .string()
  .trim()
  .max(20)
  .regex(/^[+0-9][0-9\s-]*$/, "شمارهٔ موبایل معتبر نیست")
  .nullish();

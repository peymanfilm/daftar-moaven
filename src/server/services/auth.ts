// منطق دامنهٔ احراز هویت — ورود با نام کاربری و رمز عبور سازمانی
//
// یادداشت: مسیر OTP (کد یکبارمصرف پیامکی) در کد باقی مانده است تا در فازهای
// بعدی و پس از اتصال پنل پیامک سازمانی فعال شود؛ اما در UI فعلی استفاده نمی‌شود.
// شناسهٔ ورود «نام کاربری» است، نه شماره همراه.

import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { hashOtp, hashPassword, newOtpCode, normalizeUsername, verifyPassword } from "../crypto";
import { sendOtpSms, isSmsConfigured } from "../sms";

/** عمر کد یکبارمصرف (ثانیه) — پیش‌فرض ۲ دقیقه */
const OTP_TTL = Number(process.env.OTP_TTL ?? 120);
/** حداکثر تلاش برای هر کد */
const OTP_MAX_ATTEMPTS = 5;

export interface OtpIssueResult {
  /** در حالت توسعه (بدون پنل پیامک) کد برگردانده می‌شود تا تست ممکن باشد */
  devCode?: string;
  /** آیا پیامک واقعاً ارسال شد؟ */
  sent: boolean;
}

/** صدور کد یکبارمصرف برای شمارهٔ همراه یک کاربر فعال */
export async function issueOtp(phone: string): Promise<OtpIssueResult> {
  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user) throw ApiError.notFound("کاربری با این شماره همراه ثبت نشده است");
  if (!user.isActive || user.deletedAt) throw ApiError.forbidden("حساب کاربری شما غیرفعال است");

  // کدهای مصرف‌نشدهٔ قبلی همین شماره باطل می‌شوند تا فقط آخرین کد معتبر باشد
  await prisma.otpCode.updateMany({
    where: { phone, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  const code = newOtpCode(5);
  await prisma.otpCode.create({
    data: {
      phone,
      codeHash: hashOtp(phone, code),
      purpose: "login",
      maxAttempts: OTP_MAX_ATTEMPTS,
      expiresAt: new Date(Date.now() + OTP_TTL * 1000),
    },
  });

  const result = await sendOtpSms(phone, code);
  return { sent: result.sent, ...(result.sent ? {} : { devCode: code }) };
}

/** تایید کد یکبارمصرف و بازگرداندن شناسهٔ کاربر */
export async function verifyOtp(phone: string, code: string): Promise<string> {
  const record = await prisma.otpCode.findFirst({
    where: { phone, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!record) throw ApiError.badRequest("کدی برای این شماره صادر نشده است");
  if (record.expiresAt < new Date()) throw ApiError.badRequest("کد منقضی شده است؛ دوباره درخواست کنید");
  if (record.attempts >= record.maxAttempts) {
    throw ApiError.tooMany("تعداد تلاش‌های ناموفق زیاد است؛ کد جدید بگیرید");
  }

  if (record.codeHash !== hashOtp(phone, code)) {
    await prisma.otpCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    throw ApiError.badRequest("کد یکبارمصرف صحیح نیست");
  }

  await prisma.otpCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } });

  const user = await prisma.user.findUnique({ where: { phone } });
  if (!user || !user.isActive || user.deletedAt) throw ApiError.forbidden("حساب کاربری شما در دسترس نیست");
  return user.id;
}

/** ورود با نام کاربری و رمز عبور سازمانی */
export async function loginWithPassword(username: string, password: string): Promise<string> {
  const user = await prisma.user.findUnique({ where: { username: normalizeUsername(username) } });
  // پیام یکسان برای «کاربر ناموجود» و «رمز غلط» تا وجود نام کاربری لو نرود
  if (!user || !user.isActive || user.deletedAt) throw ApiError.unauthorized("نام کاربری یا رمز عبور نادرست است");

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw ApiError.unauthorized("نام کاربری یا رمز عبور نادرست است");
  return user.id;
}

/** تعیین/تغییر رمز عبور سازمانی کاربر */
export async function setPassword(userId: string, password: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password) },
  });
}

/** پاک‌سازی کدهای منقضی — برای اجرای دوره‌ای (نظافت دیتابیس) */
export async function purgeExpiredOtps(): Promise<number> {
  const result = await prisma.otpCode.deleteMany({
    where: { expiresAt: { lt: new Date() }, consumedAt: { not: null } },
  });
  return result.count;
}

export { isSmsConfigured };

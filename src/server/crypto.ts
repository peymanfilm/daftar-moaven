// رمزنگاری — هش رمز عبور و توکن نشست (بدون وابستگی خارجی)
//
// • رمز عبور: scrypt (ماژول crypto خود Node) با نمک تصادفی
// • توکن نشست: رشتهٔ تصادفی ۳۲ بایتی؛ فقط هش آن در دیتابیس ذخیره می‌شود
// • کد OTP: هش‌شده ذخیره می‌شود (هرگز متن خام)

import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(_scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEY_LEN = 64;

/** هش رمز عبور با scrypt — قالب: scrypt$<saltHex>$<hashHex> */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password.normalize("NFKC"), salt, KEY_LEN);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/** بررسی رمز عبور در برابر هش ذخیره‌شده */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const derived = await scrypt(password.normalize("NFKC"), salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/** توکن نشست تصادفی (متن خامی که فقط یک‌بار به کلاینت داده می‌شود) */
export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** هش توکن برای ذخیره در دیتابیس (SHA-256 کافی است؛ توکن پرآنتروپی است) */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** کد یکبارمصرف عددی با طول مشخص */
export function newOtpCode(digits = 5): string {
  const max = 10 ** digits;
  const n = randomBytes(4).readUInt32BE(0) % max;
  return String(n).padStart(digits, "0");
}

/** هش کد OTP (با نمک شماره تلفن تا هش‌های یکسان قابل استفاده نباشند) */
export function hashOtp(phone: string, code: string): string {
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

/**
 * نرمال‌سازی نام کاربری — تنها مرجع در کل پروژه (سرور و seed).
 * • حروف لاتین کوچک می‌شوند، فاصله‌های اطراف حذف می‌شود
 * • ارقام فارسی/عربی به لاتین تبدیل می‌شوند تا ورود با کیبورد فارسی هم کار کند
 * • نویسه‌های ZWNJ/نیم‌فاصله و فاصلهٔ داخلی حذف می‌شوند
 */
export function normalizeUsername(input: string): string {
  const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u200c\u200f\u200e]/g, "")
    .replace(/\s+/g, "")
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
}

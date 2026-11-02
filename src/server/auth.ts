// احراز هویت و کنترل دسترسی — مبتنی بر توکن نشست در کوکی HttpOnly

import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "./http";
import { hashToken, newSessionToken } from "./crypto";

export const SESSION_COOKIE = "dm_session";

/** عمر پیش‌فرض نشست (ثانیه) — ۷ روز */
const TTL = Number(process.env.AUTH_SESSION_TTL ?? 604800);

export interface AuthUser {
  id: string;
  name: string;
  roleTitle: string;
  userRole: UserRole;
  username: string;
  phone: string;
  color: string;
  photo: string | null;
}

/** ساخت نشست جدید و ست‌کردن کوکی HttpOnly */
export async function createSession(userId: string, req?: Request): Promise<string> {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + TTL * 1000);

  await prisma.authSession.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: req?.headers.get("user-agent") ?? null,
      ip: req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    },
  });

  // در پروداکشن کوکی باید SameSite=None باشد: اپ اندروید (Capacitor) صفحه را از
  // `https://localhost` سرو می‌کند و API روی دامنهٔ اصلی است، پس درخواست‌ها
  // cross-site‌اند و با SameSite=Lax کوکی نه فرستاده می‌شود و نه ذخیره.
  // محافظت CSRF از راه allowlist سخت‌گیرانهٔ CORS حفظ می‌شود (هیچ `*`ی وجود ندارد)
  // و همهٔ APIهای تغییردهنده JSON هستند، پس preflight درخواست غریبه را بلاک می‌کند.
  // در توسعه (http) مقدار lax می‌ماند، چون SameSite=None بدون Secure بی‌اعتبار است.
  const isProd = process.env.NODE_ENV === "production";
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/",
    maxAge: TTL,
  });

  return token;
}

/** خواندن کاربر از توکن کوکی — null اگر وارد نشده باشد */
export async function currentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (!session.user.isActive || session.user.deletedAt) return null;

  const { id, name, roleTitle, userRole, username, phone, color, photo } = session.user;
  return { id, name, roleTitle, userRole, username, phone, color, photo };
}

/** کاربر واردشده یا خطای ۴۰۱ */
export async function requireUser(): Promise<AuthUser> {
  const user = await currentUser();
  if (!user) throw ApiError.unauthorized();
  return user;
}

/** کاربر با یکی از نقش‌های مجاز یا خطای ۴۰۳ */
export async function requireRole(...roles: UserRole[]): Promise<AuthUser> {
  const user = await requireUser();
  if (!roles.includes(user.userRole)) {
    throw ApiError.forbidden("این عملیات برای نقش شما مجاز نیست");
  }
  return user;
}

/** پایان نشست جاری */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.authSession.updateMany({
      where: { tokenHash: hashToken(token) },
      data: { revokedAt: new Date() },
    });
  }
  store.delete(SESSION_COOKIE);
}

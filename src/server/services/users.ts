// منطق دامنهٔ کاربران — جدا از لایهٔ HTTP

import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { hashPassword, normalizeUsername } from "../crypto";
import type { CreateUserInput } from "../validators";

/** فیلدهای عمومی — هرگز passwordHash را برنمی‌گردانیم */
const userSelect = {
  id: true,
  name: true,
  roleTitle: true,
  userRole: true,
  username: true,
  phone: true,
  color: true,
  photo: true,
  outOfOffice: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type SafeUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** فهرست کاربران — پیش‌فرض فقط فعال‌ها */
export async function listUsers(filter: {
  includeInactive?: boolean;
  userRole?: UserRole;
} = {}): Promise<SafeUser[]> {
  return prisma.user.findMany({
    where: {
      ...(filter.includeInactive ? {} : { isActive: true }),
      ...(filter.userRole ? { userRole: filter.userRole } : {}),
    },
    select: userSelect,
    orderBy: [{ userRole: "asc" }, { name: "asc" }],
  });
}

export async function getUser(id: string): Promise<SafeUser> {
  const user = await prisma.user.findUnique({ where: { id }, select: userSelect });
  if (!user) throw ApiError.notFound("کاربر یافت نشد");
  return user;
}

/** نام کاربری → کاربر (برای ورود) */
export async function findUserByUsername(username: string) {
  return prisma.user.findUnique({ where: { username: normalizeUsername(username) } });
}

/** شمارهٔ همراه → کاربر */
export async function findUserByPhone(phone: string) {
  return prisma.user.findUnique({ where: { phone } });
}

/** ثبت کاربر جدید — رمز عبور (در صورت وجود) هش می‌شود */
export async function createUser(input: CreateUserInput): Promise<SafeUser> {
  const existing = await prisma.user.findUnique({ where: { phone: input.phone } });
  if (existing) throw ApiError.conflict("کاربری با این شماره همراه از قبل ثبت شده است");

  const clash = await prisma.user.findUnique({ where: { username: input.username } });
  if (clash) throw ApiError.conflict("این نام کاربری از قبل ثبت شده است");

  const { password, ...rest } = input;

  return prisma.user.create({
    data: {
      ...rest,
      photo: rest.photo ?? null,
      outOfOffice: rest.outOfOffice ?? false,
      passwordHash: password ? await hashPassword(password) : null,
    },
    select: userSelect,
  });
}

/** ویرایش کاربر — شمارهٔ همراه باید یکتا بماند */
export async function updateUser(
  id: string,
  patch: Partial<CreateUserInput> & { isActive?: boolean },
): Promise<SafeUser> {
  await getUser(id);
  const { password, phone, username, ...rest } = patch;

  if (phone) {
    const clash = await prisma.user.findUnique({ where: { phone } });
    if (clash && clash.id !== id) {
      throw ApiError.conflict("این شماره همراه برای کاربر دیگری ثبت شده است");
    }
  }

  if (username) {
    const clash = await prisma.user.findUnique({ where: { username } });
    if (clash && clash.id !== id) {
      throw ApiError.conflict("این نام کاربری برای کاربر دیگری ثبت شده است");
    }
  }

  return prisma.user.update({
    where: { id },
    data: {
      ...rest,
      ...(phone ? { phone } : {}),
      ...(username ? { username } : {}),
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
    },
    select: userSelect,
  });
}

/** غیرفعال‌سازی (حذف نرم) — تاریخچهٔ جلسات و تکالیف حفظ می‌شود */
export async function deactivateUser(id: string): Promise<SafeUser> {
  await getUser(id);
  return prisma.user.update({
    where: { id },
    data: { isActive: false, outOfOffice: false },
    select: userSelect,
  });
}

/** فعال‌سازی مجدد */
export async function activateUser(id: string): Promise<SafeUser> {
  await getUser(id);
  return prisma.user.update({
    where: { id },
    data: { isActive: true },
    select: userSelect,
  });
}

/** ابطال همهٔ نشست‌های فعال یک کاربر (مثلاً هنگام تغییر رمز یا غیرفعال‌سازی) */
export async function revokeUserSessions(id: string): Promise<number> {
  const result = await prisma.authSession.updateMany({
    where: { userId: id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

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
  deletedAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type SafeUser = Prisma.UserGetPayload<{ select: typeof userSelect }>;

/** فهرست کاربران — پیش‌فرض فقط فعال‌ها */
export async function listUsers(filter: {
  includeInactive?: boolean;
  includeDeleted?: boolean;
  userRole?: UserRole;
} = {}): Promise<SafeUser[]> {
  return prisma.user.findMany({
    where: {
      ...(filter.includeDeleted ? {} : { deletedAt: null }),
      ...(filter.includeInactive || filter.includeDeleted ? {} : { isActive: true }),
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
  const current = await getUser(id);
  const { password, phone, username, ...rest } = patch;

  // غیرفعال‌سازی تنها «رئیس» فعال سامانه مجاز نیست (هم‌تراز با حذف)
  if (patch.isActive === false && current.userRole === "boss") {
    const otherBosses = await prisma.user.count({
      where: { userRole: "boss", isActive: true, deletedAt: null, id: { not: id } },
    });
    if (otherBosses === 0) throw ApiError.conflict("تنها «رئیس» فعال سامانه قابل غیرفعال‌سازی نیست");
  }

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

/** شمارش ارجاع‌های سازمانی کاربر — مبنای تصمیم حذف کامل یا نرم */
async function countReferences(id: string): Promise<number> {
  const [main, executor, cc, owners, participants, required, events, notifs, reads, attachments, followUps, created] =
    await Promise.all([
      prisma.assignment.count({ where: { mainDgId: id } }),
      prisma.assignmentExecutor.count({ where: { userId: id } }),
      prisma.assignmentCc.count({ where: { userId: id } }),
      prisma.meetingOwner.count({ where: { userId: id } }),
      prisma.participant.count({ where: { userId: id } }),
      prisma.requiredParticipant.count({ where: { userId: id } }),
      prisma.assignmentEvent.count({ where: { actorId: id } }),
      prisma.notif.count({ where: { authorId: id } }),
      prisma.notifRead.count({ where: { userId: id } }),
      prisma.assignmentAttachment.count({ where: { createdById: id } }),
      prisma.assignmentFollowUp.count({ where: { createdById: id } }),
      prisma.assignment.count({ where: { createdById: id } }),
    ]);
  return (
    main + executor + cc + owners + participants + required + events + notifs + reads + attachments + followUps + created
  );
}

/**
 * حذف کاربر:
 *   • اگر هیچ سابقهٔ سازمانی نداشته باشد → حذف کامل (پاک‌سازی داده)
 *   • اگر سابقه داشته باشد → حذف نرم (بایگانی) تا تاریخچهٔ رویدادها/تکالیف نشکند
 */
export async function deleteUser(
  id: string,
  actorId: string,
): Promise<{ mode: "deleted" | "archived"; references: number }> {
  const user = await getUser(id);
  if (id === actorId) throw ApiError.badRequest("حذف حساب کاربری خودتان مجاز نیست");

  if (user.userRole === "boss") {
    const otherBosses = await prisma.user.count({
      where: { userRole: "boss", isActive: true, deletedAt: null, id: { not: id } },
    });
    if (otherBosses === 0) throw ApiError.conflict("تنها «رئیس» فعال سامانه قابل حذف نیست");
  }

  const references = await countReferences(id);
  if (references === 0) {
    await revokeUserSessions(id);
    await prisma.user.delete({ where: { id } });
    return { mode: "deleted", references: 0 };
  }

  await prisma.user.update({
    where: { id },
    data: { deletedAt: new Date(), isActive: false, outOfOffice: false },
    select: { id: true },
  });
  await revokeUserSessions(id);
  return { mode: "archived", references };
}

/** بازیابی کاربر بایگانی‌شده */
export async function restoreUser(id: string): Promise<SafeUser> {
  await getUser(id);
  return prisma.user.update({
    where: { id },
    data: { deletedAt: null, isActive: true },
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

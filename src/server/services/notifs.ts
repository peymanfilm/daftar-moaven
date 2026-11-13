// منطق دامنهٔ اعلان‌ها — اعلان سراسری + وضعیت خوانده‌شدن به تفکیک کاربر

import type { Notif, NotifKind, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";

const notifInclude = { reads: true } satisfies Prisma.NotifInclude;
export type NotifRecord = Prisma.NotifGetPayload<{ include: typeof notifInclude }>;

/**
 * اعلان‌ها از دید یک کاربر. در این نسخه همهٔ اعلان‌ها سراسری‌اند؛
 * ساختار `NotifRead` امکان هدف‌گیری آینده را بدون تغییر اسکیما می‌دهد.
 * وضعیت خواندن فقط برای همین کاربر واکشی می‌شود — ردیف‌های خواندنِ سایر
 * کاربران به کلاینت نمی‌آیند (هر اعلان تا ~۱۰۰ خواننده دارد؛ در فهرست
 * به‌جای همهٔ ردیف‌ها فقط همین‌قدر کافی است) و خروجی سریالایزر تغییر نمی‌کند.
 */
export async function listNotifs(
  filter: { unreadOnly?: boolean; limit?: number },
  userId: string,
) {
  return prisma.notif.findMany({
    where: filter.unreadOnly ? { reads: { none: {} } } : {},
    include: { reads: { where: { userId } } },
    orderBy: { at: "desc" },
    take: filter.limit ?? 100,
  });
}

export async function getNotif(id: string, userId: string): Promise<NotifRecord> {
  const n = await prisma.notif.findUnique({ where: { id }, include: { reads: { where: { userId } } } });
  if (!n) throw ApiError.notFound("اعلان یافت نشد");
  return n;
}

/** ثبت اعلان جدید (نویسنده اختیاری — اعلان سیستمی بدون نویسنده است) */
export async function createNotif(input: {
  kind: NotifKind;
  title: string;
  body: string;
  authorId?: string | null;
}): Promise<Notif> {
  return prisma.notif.create({
    data: {
      kind: input.kind,
      title: input.title,
      body: input.body,
      authorId: input.authorId ?? null,
    },
  });
}

/** علامت‌زدن چند اعلان به‌عنوان خوانده‌شده برای یک کاربر (idempotent) */
export async function markNotifsRead(userId: string, ids: string[]): Promise<number> {
  const found = await prisma.notif.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) throw ApiError.notFound("یکی از اعلان‌ها یافت نشد");

  await prisma.$transaction(
    found.map((n) =>
      prisma.notifRead.upsert({
        where: { notifId_userId: { notifId: n.id, userId } },
        create: { notifId: n.id, userId },
        update: {},
      }),
    ),
  );
  return found.length;
}

/** علامت‌زدن همهٔ اعلان‌ها به‌عنوان خوانده‌شده برای یک کاربر */
export async function markAllNotifsRead(userId: string): Promise<number> {
  const unread = await prisma.notif.findMany({
    where: { reads: { none: { userId } } },
    select: { id: true },
  });
  if (unread.length === 0) return 0;

  await prisma.$transaction(
    unread.map((n) =>
      prisma.notifRead.upsert({
        where: { notifId_userId: { notifId: n.id, userId } },
        create: { notifId: n.id, userId },
        update: {},
      }),
    ),
  );
  return unread.length;
}

/** پاک‌کردن اعلان‌های خوانده‌شدهٔ یک کاربر (حذف رکوردهای read) */
export async function clearReadNotifs(userId: string): Promise<number> {
  const result = await prisma.notifRead.deleteMany({ where: { userId } });
  return result.count;
}

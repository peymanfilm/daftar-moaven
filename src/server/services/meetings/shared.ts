// کمک‌تابع‌های مشترک ثبت/ویرایش رویداد — از crud.ts جدا شده (انتقال صرف، بدون تغییر منطق)
import type { ParticipantRole, ParticipantStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import type { dedupeGuests } from "./recurrence";

/**
 * محدودیت دعوت برای غیر-دفتری‌ها: مدیرکل فقط برای خودش رویداد ثبت می‌کند، پس
 * نمی‌تواند معاون یا مدیرکل دیگری را به‌عنوان شرکت‌کننده/مخاطب اجباری بیاورد
 * (دعوت مدیران کار دفتر است). دعوت سایر کاربران (مسئول دفتر/کارشناس) بلامانع است.
 */
export async function assertInviteTargetsAllowed(userIds: string[], actorId: string): Promise<void> {
  const ids = Array.from(new Set(userIds.filter((uid) => uid && uid !== actorId)));
  if (!ids.length) return;
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, userRole: true },
  });
  if (users.some((u) => u.userRole === "boss" || u.userRole === "director")) {
    throw ApiError.forbidden(
      "دعوت معاون یا مدیرکل دیگر به رویداد فقط توسط معاون یا مسئول دفتر مجاز است",
    );
  }
}

/**
 * معاون پژوهش (نقش boss) نیازی به تأیید حضور ندارد — حضورش همیشه تأیید است.
 * شناسهٔ کاربران با نقش boss را برمی‌گرداند تا در ایجاد/ویرایش رویداد، وضعیت
 * شرکت‌کنندگی‌شان خودکار «تأیید» ثبت شود.
 */
export async function bossUserIds(): Promise<Set<string>> {
  const rows = await prisma.user.findMany({
    where: { userRole: "boss", isActive: true },
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

/** وضعیت نهایی ثبت شرکت‌کننده — معاون (boss) همیشه «تأیید» با پاسخ ثبت‌شده */
export function participantData(
  p: { userId: string; status: ParticipantStatus; role?: ParticipantRole },
  bosses: Set<string>,
): { userId: string; status: ParticipantStatus; role?: ParticipantRole; respondedAt?: Date } {
  if (bosses.has(p.userId)) {
    return {
      userId: p.userId,
      status: "accepted",
      ...(p.role ? { role: p.role } : {}),
      respondedAt: new Date(),
    };
  }
  return {
    userId: p.userId,
    status: p.status,
    ...(p.role ? { role: p.role } : {}),
    ...(p.status === "pending" ? {} : { respondedAt: new Date() }),
  };
}

/**
 * حذف تکراری مهمانان — کلید یکتایی: نام نرمال + موبایل نرمال.
 * از افزودن دو ردیف یکسان به همان جلسه جلوگیری می‌شود.
 */

export async function validUnitIds(organizerUnitId?: string | null, hostUnitId?: string | null, relatedUnitIds?: string[]): Promise<{
  organizerUnitId: string | null | undefined;
  hostUnitId: string | null | undefined;
  relatedUnitIds: string[] | undefined;
}> {
  const requested = [...(organizerUnitId ? [organizerUnitId] : []), ...(hostUnitId ? [hostUnitId] : []), ...(relatedUnitIds ?? [])];
  if (requested.length === 0) {
    return { organizerUnitId, hostUnitId, relatedUnitIds };
  }
  const unique = Array.from(new Set(requested));
  const found = await prisma.orgUnit.findMany({ where: { id: { in: unique } }, select: { id: true } });
  const foundSet = new Set(found.map((u) => u.id));
  for (const uid of unique) {
    if (!foundSet.has(uid)) throw ApiError.badRequest("واحد سازمانی انتخاب‌شده یافت نشد");
  }
  return { organizerUnitId, hostUnitId, relatedUnitIds: relatedUnitIds ? Array.from(new Set(relatedUnitIds)) : undefined };
}

/** دادهٔ ایجاد مهمان‌ها برای tx */
export function guestCreate(guests: ReturnType<typeof dedupeGuests>) {
  return guests.map((g) => ({
    name: g.name,
    position: g.position ?? null,
    org: g.org ?? null,
    mobile: g.mobile ?? null,
    role: g.role ?? ("member" as ParticipantRole),
    contactId: g.contactId ?? null,
  }));
}

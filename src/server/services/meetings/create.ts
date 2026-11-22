// ثبت رویداد جدید — از crud.ts جدا شده (انتقال صرف، بدون تغییر منطق)
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { canManage } from "../../scope";
import { keyToDateUTC } from "../../date";
import type { CreateMeetingInput } from "../../validators";
import { resolveLocationId } from "../locations";
import { maybeAutoScheduleReminder } from "../meeting-sms";
import { dedupeGuests, recurrenceInstanceDateKeys } from "./recurrence";
import { meetingInclude } from "./crud";
import { assertInviteTargetsAllowed, bossUserIds, guestCreate, participantData, validUnitIds } from "./shared";

/** ساخت رویداد جدید + روابط وابسته در یک تراکنش */
export async function createMeeting(input: CreateMeetingInput, actor: { id: string; userRole: string }) {
  const { date, recurrence, missionId, guests, relatedUnitIds, ...rest } = input;
  const participants = input.participants ?? [];
  const required = input.required ?? [];
  // owners در اسکیمای ثبت با default([]) اختیاری شده — مانند participants/required اینجا نرمال می‌شود
  const ownersIn = input.owners ?? [];
  // قاعدهٔ دسترسی: معاون/مسئول دفتر می‌توانند برای هر کس رویداد ثبت کنند؛ مدیرکل
  // فقط برای خودش. تلاش برای تعیین گردانندهٔ دیگران صریحاً رد می‌شود.
  if (!canManage(actor.userRole)) {
    const others = ownersIn.filter((uid) => uid !== actor.id);
    if (others.length) {
      throw ApiError.forbidden("ثبت رویداد برای دیگران فقط توسط معاون یا مسئول دفتر مجاز است");
    }
    // دعوت مدیران دیگر و جعلِ پاسخ شرکت‌کنندگان برای غیر-دفتری‌ها ممنوع است:
    // پاسخ هر عضو باید خودش از مسیر «پاسخ به دعوت» ثبت کند، نه ثبت‌کننده.
    await assertInviteTargetsAllowed(
      [...participants.map((p) => p.userId), ...required],
      actor.id,
    );
  }
  const owners = canManage(actor.userRole) && ownersIn.length ? ownersIn : [actor.id];
  const safeParticipants = canManage(actor.userRole)
    ? participants
    : participants.map((p) => (p.userId === actor.id ? p : { ...p, status: "pending" as const }));
  // حضور معاون پژوهش همیشه خودکار تأیید است — حتی اگر ثبت‌کننده وضعیت دیگری بفرستد
  const bosses = await bossUserIds();
  // پیوند خودکار به فهرست مرجع مکان‌ها در صورت تطابق نام
  const locationId = await resolveLocationId(rest.location!);
  const units = await validUnitIds(rest.organizerUnitId, rest.hostUnitId, relatedUnitIds);
  const safeGuests = dedupeGuests(guests ?? []);

  // بسط رویداد تکراری — تاریخ‌های نمونه‌های آینده (ریشه خودش نمونهٔ اول است)
  const instanceKeys = recurrence ? recurrenceInstanceDateKeys(date, recurrence) : [];

  const created = await prisma.$transaction(async (tx) => {
    const created = await tx.meeting.create({
      data: {
        ...rest,
        ...(units.organizerUnitId !== undefined ? { organizerUnitId: units.organizerUnitId ?? null } : {}),
        ...(units.hostUnitId !== undefined ? { hostUnitId: units.hostUnitId ?? null } : {}),
        date: keyToDateUTC(date),
        locationId,
        missionId: missionId ?? null,
        status: "scheduled",
        createdById: actor.id,
        owners: { create: owners.map((userId) => ({ userId })) },
        participants: {
          create: safeParticipants.map((p) => participantData(p, bosses)),
        },
        required: { create: required.map((userId) => ({ userId })) },
        guests: { create: guestCreate(safeGuests) },
        ...(units.relatedUnitIds
          ? { relatedUnits: { create: units.relatedUnitIds.map((unitId) => ({ unitId })) } }
          : {}),
        ...(recurrence
          ? {
              recurrence: {
                create: {
                  pattern: recurrence.pattern,
                  daysOfWeek: recurrence.daysOfWeek ?? [],
                  dayOfMonth: recurrence.dayOfMonth ?? null,
                  endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                  occurrences: recurrence.occurrences ?? null,
                },
              },
            }
          : {}),
      },
      include: meetingInclude,
    });

    // هر نمونه یک رویداد مستقل با چرخهٔ عمر خودش است؛ فقط برای ردگیری به ریشه لینک می‌شود
    for (const k of instanceKeys) {
      await tx.meeting.create({
        data: {
          ...rest,
          ...(units.organizerUnitId !== undefined ? { organizerUnitId: units.organizerUnitId ?? null } : {}),
          ...(units.hostUnitId !== undefined ? { hostUnitId: units.hostUnitId ?? null } : {}),
          date: keyToDateUTC(k),
          locationId,
          missionId: missionId ?? null,
          status: "scheduled",
          createdById: actor.id,
          recurrenceOfId: created.id,
          owners: { create: owners.map((userId) => ({ userId })) },
          participants: {
            create: safeParticipants.map((p) => participantData(p, bosses)),
          },
          required: { create: required.map((userId) => ({ userId })) },
          guests: { create: guestCreate(safeGuests) },
          ...(units.relatedUnitIds
            ? { relatedUnits: { create: units.relatedUnitIds.map((unitId) => ({ unitId })) } }
            : {}),
        },
      });
    }

    return created;
  });

  // یادآور پیامکی خودکار پیش از رویداد (در صورت فعال‌بودن تنظیم دفتر) —
  // خارج از تراکنش اصلی؛ خطای آن هرگز ثبت رویداد را شکست نمی‌دهد.
  void maybeAutoScheduleReminder(created.id);
  for (const k of instanceKeys) {
    const inst = await prisma.meeting.findFirst({
      where: { recurrenceOfId: created.id, date: keyToDateUTC(k) },
      select: { id: true },
    });
    if (inst) void maybeAutoScheduleReminder(inst.id);
  }

  return created;
}

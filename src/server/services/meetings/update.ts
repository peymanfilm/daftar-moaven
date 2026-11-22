// ویرایش رویداد — از crud.ts جدا شده (انتقال صرف، بدون تغییر منطق)
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { canManage } from "../../scope";
import { keyToDateUTC, dateUTCToKey } from "../../date";
import type { CreateMeetingInput } from "../../validators";
import { resolveLocationId } from "../locations";
import { computeReminderSendAt, dedupeGuests, recurrenceInstanceDateKeys } from "./recurrence";
import { getMeeting, meetingInclude } from "./crud";
import { assertInviteTargetsAllowed, bossUserIds, guestCreate, participantData, validUnitIds } from "./shared";

/** ویرایش رویداد — مجموعه‌های وابسته در صورت ارسال جایگزین می‌شوند */
export async function updateMeeting(
  id: string,
  patch: Partial<CreateMeetingInput>,
  actor?: { id: string; userRole: string },
) {
  const existing = await getMeeting(id);
  const {
    date,
    owners,
    participants,
    required,
    recurrence,
    missionId,
    guests,
    relatedUnitIds,
    ...rest
  } = patch;
  // مدیرکل نمی‌تواند با ویرایش، گرداننده/سازنده را به دیگری تغییر دهد (دور زدن قاعدهٔ ایجاد)
  if (actor && !canManage(actor.userRole) && owners) {
    const others = owners.filter((uid) => uid !== actor.id);
    if (others.length) {
      throw ApiError.forbidden("تغییر گردانندهٔ رویداد فقط توسط معاون یا مسئول دفتر مجاز است");
    }
  }
  // همان محدودیت دعوت و جعل پاسخِ ایجاد، در ویرایش هم اعمال می‌شود (بستن مسیر دورزدن)
  let safeParticipants = participants;
  let safeRequired = required;
  if (actor && !canManage(actor.userRole)) {
    if (participants || required) {
      await assertInviteTargetsAllowed(
        [
          ...(participants?.map((p) => p.userId) ?? []),
          ...(required ?? []),
        ],
        actor.id,
      );
    }
    if (participants) {
      safeParticipants = participants.map((p) =>
        p.userId === actor.id ? p : { ...p, status: "pending" as const },
      );
    }
  }
  // اگر نام مکان تغییر کرد، پیوند مرجع هم بازمحاسبه می‌شود
  const locationId = rest.location !== undefined ? await resolveLocationId(rest.location) : undefined;
  // حضور معاون پژوهش همیشه خودکار تأیید است — در ویرایش هم (حتی با جایگزینی فهرست)
  const bosses = await bossUserIds();
  // واحدهای سازمانی — فقط در صورت ارسال فیلد اعتبارسنجی/جایگزین می‌شوند
  let unitPatch: {
    organizerUnitId?: string | null;
    hostUnitId?: string | null;
    relatedUnitIds?: string[];
  } = {};
  if (rest.organizerUnitId !== undefined || rest.hostUnitId !== undefined || relatedUnitIds !== undefined) {
    unitPatch = await validUnitIds(
      rest.organizerUnitId,
      rest.hostUnitId,
      relatedUnitIds,
    );
  }
  const safeGuests = guests !== undefined ? dedupeGuests(guests) : undefined;

  // تنظیمات نهایی تکرار پس از اعمال پچ (پچ یا مقدار موجود)
  const nextRecurrence =
    recurrence !== undefined
      ? recurrence
      : existing.recurrence
        ? {
            pattern: existing.recurrence.pattern,
            daysOfWeek: (existing.recurrence.daysOfWeek as number[]) ?? [],
            dayOfMonth: existing.recurrence.dayOfMonth,
            endDate: existing.recurrence.endDate ? dateUTCToKey(existing.recurrence.endDate) : null,
            occurrences: existing.recurrence.occurrences,
          }
        : null;
  const hadSeries = !!existing.recurrence || !!nextRecurrence;
  // بازتولید نمونه‌ها فقط وقتی ساختار سری عوض شده (تاریخ/الگو/حضور/مهمان/واحدها) —
  // ویرایش‌های متنی (عنوان/مکان/…) فقط به نمونه‌های آیندهٔ تنظیم‌شده «منتشر» می‌شوند
  const structuralChange =
    recurrence !== undefined ||
    date !== undefined ||
    owners !== undefined ||
    safeParticipants !== undefined ||
    safeRequired !== undefined ||
    safeGuests !== undefined ||
    relatedUnitIds !== undefined ||
    rest.organizerUnitId !== undefined ||
    rest.hostUnitId !== undefined;
  const rootDateKey = date ?? dateUTCToKey(existing.date) ?? "";
  const finalOwners = owners ?? existing.owners.map((o) => o.userId);
  const finalParticipants =
    safeParticipants ?? existing.participants.map((p) => ({ userId: p.userId, status: p.status, role: p.role ?? undefined }));
  const finalRequired = safeRequired ?? existing.required.map((r) => r.userId);
  const finalGuests = safeGuests ?? existing.guests.map((g) => ({
    name: g.name,
    position: g.position,
    org: g.org,
    mobile: g.mobile,
    role: g.role,
    contactId: g.contactId,
  }));
  const finalRelatedUnitIds = relatedUnitIds ?? existing.relatedUnits.map((r) => r.unitId);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.meeting.update({
      where: { id },
      data: {
        ...rest,
        ...(unitPatch.organizerUnitId !== undefined ? { organizerUnitId: unitPatch.organizerUnitId ?? null } : {}),
        ...(unitPatch.hostUnitId !== undefined ? { hostUnitId: unitPatch.hostUnitId ?? null } : {}),
        ...(locationId !== undefined ? { locationId } : {}),
        ...(date ? { date: keyToDateUTC(date) } : {}),
        ...(missionId !== undefined ? { missionId: missionId ?? null } : {}),
        ...(owners ? { owners: { deleteMany: {}, create: owners.map((userId) => ({ userId })) } } : {}),
        ...(safeParticipants
          ? {
              participants: {
                deleteMany: {},
                create: safeParticipants.map((p) => participantData(p, bosses)),
              },
            }
          : {}),
        ...(safeRequired ? { required: { deleteMany: {}, create: safeRequired.map((userId: string) => ({ userId: userId })) } } : {}),
        ...(safeGuests !== undefined
          ? { guests: { deleteMany: {}, create: guestCreate(safeGuests) } }
          : {}),
        ...(unitPatch.relatedUnitIds !== undefined
          ? { relatedUnits: { deleteMany: {}, create: unitPatch.relatedUnitIds.map((unitId) => ({ unitId })) } }
          : {}),
        ...(recurrence !== undefined
          ? recurrence
            ? {
                recurrence: {
                  upsert: {
                    create: {
                      pattern: recurrence.pattern,
                      daysOfWeek: recurrence.daysOfWeek ?? [],
                      dayOfMonth: recurrence.dayOfMonth ?? null,
                      endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                      occurrences: recurrence.occurrences ?? null,
                    },
                    update: {
                      pattern: recurrence.pattern,
                      daysOfWeek: recurrence.daysOfWeek ?? [],
                      dayOfMonth: recurrence.dayOfMonth ?? null,
                      endDate: recurrence.endDate ? keyToDateUTC(recurrence.endDate) : null,
                      occurrences: recurrence.occurrences ?? null,
                    },
                  },
                },
              }
            : existing.recurrence
              ? { recurrence: { delete: true } }
              : {}
          : {}),
      },
      include: meetingInclude,
    });

    if (hadSeries) {
      // ۱) انتشار تغییرات متنی روی نمونه‌های آیندهٔ تنظیم‌شده
      const instanceScalar = {
        ...rest,
        ...(unitPatch.organizerUnitId !== undefined ? { organizerUnitId: unitPatch.organizerUnitId ?? null } : {}),
        ...(unitPatch.hostUnitId !== undefined ? { hostUnitId: unitPatch.hostUnitId ?? null } : {}),
        ...(locationId !== undefined ? { locationId } : {}),
        ...(missionId !== undefined ? { missionId: missionId ?? null } : {}),
      };
      if (Object.keys(instanceScalar).length > 0) {
        await tx.meeting.updateMany({
          where: { recurrenceOfId: id, status: "scheduled" },
          data: instanceScalar,
        });
      }

      // ۲) ساختار سری عوض شده؟ نمونه‌های آیندهٔ تنظیم‌شده حذف و بازتولید می‌شوند
      //    (نمونه‌های «انجام شد»/«انجام نشد» به‌عنوان تاریخچه حفظ می‌مانند)
      if (structuralChange && rootDateKey) {
        await tx.meeting.deleteMany({ where: { recurrenceOfId: id, status: "scheduled" } });
        if (nextRecurrence) {
          for (const k of recurrenceInstanceDateKeys(rootDateKey, nextRecurrence)) {
            await tx.meeting.create({
              data: {
                title: updated.title,
                start: updated.start,
                end: updated.end,
                type: updated.type,
                location: updated.location,
                locationAddress: updated.locationAddress,
                locationNotes: updated.locationNotes,
                agenda: updated.agenda,
                note: updated.note,
                mealEnabled: updated.mealEnabled,
                mealType: updated.mealType,
                mealNotes: updated.mealNotes,
                term: updated.term,
                courseName: updated.courseName,
                className: updated.className,
                sessionNumber: updated.sessionNumber,
                organizerUnitId: updated.organizerUnitId,
                hostUnitId: updated.hostUnitId,
                date: keyToDateUTC(k),
                locationId: updated.locationId,
                missionId: updated.missionId,
                status: "scheduled",
                createdById: updated.createdById,
                recurrenceOfId: id,
                owners: { create: finalOwners.map((userId) => ({ userId })) },
                participants: { create: finalParticipants.map((p) => participantData(p, bosses)) },
                required: { create: finalRequired.map((userId) => ({ userId })) },
                guests: { create: guestCreate(finalGuests) },
                ...(finalRelatedUnitIds.length
                  ? { relatedUnits: { create: finalRelatedUnitIds.map((unitId) => ({ unitId })) } }
                  : {}),
              },
            });
          }
        }
      }
    }

    // تغییر زمان جلسه → یادآوری‌های پیامکی در صف باید با تنظیمات فعلی بازمحاسبه شوند
    if (date !== undefined || rest.start !== undefined) {
      const dateKey2 = date ?? dateUTCToKey(existing.date) ?? "";
      const startMin = rest.start ?? existing.start;
      await reschedulePendingReminders(tx, id, dateKey2, startMin);
    }

    return updated;
  });
}

// ---------------------------------------------------------------------------
// یادآوری پیامکی زمان‌بندی‌شده
// ---------------------------------------------------------------------------


async function reschedulePendingReminders(
  tx: Prisma.TransactionClient,
  meetingId: string,
  dateKey: string,
  startMin: number,
): Promise<void> {
  const pending = await tx.smsReminder.findMany({
    where: { meetingId, status: "pending" },
    select: { id: true, kind: true, nightHour: true, leadMinutes: true },
  });
  for (const r of pending) {
    await tx.smsReminder.update({
      where: { id: r.id },
      data: { sendAt: computeReminderSendAt(r, dateKey, startMin) },
    });
  }
}

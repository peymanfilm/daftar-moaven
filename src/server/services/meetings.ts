// منطق دامنهٔ جلسات — چرخهٔ عمر، شرکت‌کنندگان، چک‌لیست و تکرار

import type { MeetingStatus, MeetingType, ParticipantStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { keyToDateUTC, todayKey } from "../date";
import type { CreateMeetingInput } from "../validators";
import { resolveLocationId } from "./locations";

/** روابطی که همیشه همراه جلسه برگردانده می‌شوند */
export const meetingInclude = {
  owners: true,
  participants: true,
  checklist: true,
  required: true,
  recurrence: true,
} satisfies Prisma.MeetingInclude;

export type MeetingRecord = Prisma.MeetingGetPayload<{ include: typeof meetingInclude }>;

/** لیست جلسات — به‌صورت پیش‌فرض لغوشده‌ها حذف می‌شوند (حفظ تاریخچه در دیتابیس) */
export async function listMeetings(filter: {
  fromKey?: string;
  toKey?: string;
  ownerId?: string;
  missionId?: string;
  type?: MeetingType;
  status?: MeetingStatus;
  includeCancelled?: boolean;
} = {}): Promise<MeetingRecord[]> {
  const dateFilter: Prisma.DateTimeFilter = {};
  if (filter.fromKey) dateFilter.gte = keyToDateUTC(filter.fromKey);
  if (filter.toKey) dateFilter.lte = keyToDateUTC(filter.toKey);

  return prisma.meeting.findMany({
    where: {
      ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
      ...(filter.ownerId ? { owners: { some: { userId: filter.ownerId } } } : {}),
      ...(filter.missionId ? { missionId: filter.missionId } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.status
        ? { status: filter.status }
        : filter.includeCancelled
          ? {}
          : { status: "scheduled" }),
    },
    include: meetingInclude,
    orderBy: [{ date: "asc" }, { start: "asc" }],
  });
}

export async function getMeeting(id: string): Promise<MeetingRecord> {
  const m = await prisma.meeting.findUnique({ where: { id }, include: meetingInclude });
  if (!m) throw ApiError.notFound("جلسه یافت نشد");
  return m;
}

/** ساخت جلسه جدید + روابط وابسته در یک تراکنش */
export async function createMeeting(input: CreateMeetingInput, _actorId: string) {
  const { date, owners, participants, checklist, required, recurrence, missionId, ...rest } = input;
  // پیوند خودکار به فهرست مرجع مکان‌ها در صورت تطابق نام
  const locationId = await resolveLocationId(rest.location);

  return prisma.meeting.create({
    data: {
      ...rest,
      date: keyToDateUTC(date),
      locationId,
      missionId: missionId ?? null,
      status: "scheduled",
      owners: { create: owners.map((userId) => ({ userId })) },
      participants: {
        create: participants.map((p) => ({
          userId: p.userId,
          status: p.status,
          ...(p.status === "pending" ? {} : { respondedAt: new Date() }),
        })),
      },
      checklist: {
        create: checklist.map((c, i) => ({ text: c.text, isDone: c.isDone, sort: i })),
      },
      required: { create: required.map((userId) => ({ userId })) },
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
}

/** ویرایش جلسه — مجموعه‌های وابسته در صورت ارسال جایگزین می‌شوند */
export async function updateMeeting(id: string, patch: Partial<CreateMeetingInput>) {
  await getMeeting(id);
  const { date, owners, participants, checklist, required, recurrence, missionId, ...rest } = patch;
  // اگر نام مکان تغییر کرد، پیوند مرجع هم بازمحاسبه می‌شود
  const locationId = rest.location !== undefined ? await resolveLocationId(rest.location) : undefined;

  return prisma.meeting.update({
    where: { id },
    data: {
      ...rest,
      ...(locationId !== undefined ? { locationId } : {}),
      ...(date ? { date: keyToDateUTC(date) } : {}),
      ...(missionId !== undefined ? { missionId: missionId ?? null } : {}),
      ...(owners ? { owners: { deleteMany: {}, create: owners.map((userId) => ({ userId })) } } : {}),
      ...(participants
        ? {
            participants: {
              deleteMany: {},
              create: participants.map((p) => ({
                userId: p.userId,
                status: p.status,
                ...(p.status === "pending" ? {} : { respondedAt: new Date() }),
              })),
            },
          }
        : {}),
      ...(checklist
        ? {
            checklist: {
              deleteMany: {},
              create: checklist.map((c, i) => ({ text: c.text, isDone: c.isDone, sort: i })),
            },
          }
        : {}),
      ...(required ? { required: { deleteMany: {}, create: required.map((userId) => ({ userId })) } } : {}),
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
          : { recurrence: { delete: true } }
        : {}),
    },
    include: meetingInclude,
  });
}

/** لغو جلسه — حذف فیزیکی ممنوع؛ فقط وضعیت و دلیل ثبت می‌شود (حفظ تاریخچه) */
export async function cancelMeeting(id: string, reason?: string) {
  const current = await getMeeting(id);
  if (current.status === "cancelled") throw ApiError.conflict("این جلسه قبلاً لغو شده است");

  return prisma.meeting.update({
    where: { id },
    data: {
      status: "cancelled",
      cancelledAt: new Date(),
      cancelReason: reason?.trim() ? reason.trim() : null,
    },
    include: meetingInclude,
  });
}

/** احیای جلسهٔ لغوشده */
export async function restoreMeeting(id: string) {
  const current = await getMeeting(id);
  if (current.status !== "cancelled") throw ApiError.badRequest("این جلسه لغو نشده است");

  return prisma.meeting.update({
    where: { id },
    data: { status: "scheduled", cancelledAt: null, cancelReason: null },
    include: meetingInclude,
  });
}

/** پاسخ شرکت‌کننده به دعوت (حاضر / عذرخواهی) */
export async function respondToInvite(
  meetingId: string,
  userId: string,
  status: ParticipantStatus,
) {
  const participant = await prisma.participant.findUnique({
    where: { meetingId_userId: { meetingId, userId } },
  });
  if (!participant) throw ApiError.notFound("شما در فهرست شرکت‌کنندگان این جلسه نیستید");

  await prisma.participant.update({
    where: { meetingId_userId: { meetingId, userId } },
    data: { status, respondedAt: new Date() },
  });

  return getMeeting(meetingId);
}

/** علامت‌زدن یک آیتم چک‌لیست */
export async function toggleChecklistItem(meetingId: string, itemId: string, isDone: boolean) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.meetingId !== meetingId) {
    throw ApiError.notFound("آیتم چک‌لیست یافت نشد");
  }

  await prisma.checklistItem.update({ where: { id: itemId }, data: { isDone } });
  return getMeeting(meetingId);
}

/** افزودن آیتم چک‌لیست به انتهای فهرست */
export async function addChecklistItem(meetingId: string, text: string) {
  await getMeeting(meetingId);
  const last = await prisma.checklistItem.findFirst({
    where: { meetingId },
    orderBy: { sort: "desc" },
    select: { sort: true },
  });

  await prisma.checklistItem.create({
    data: { meetingId, text, sort: (last?.sort ?? -1) + 1 },
  });
  return getMeeting(meetingId);
}

/** حذف آیتم چک‌لیست */
export async function removeChecklistItem(meetingId: string, itemId: string) {
  const item = await prisma.checklistItem.findUnique({ where: { id: itemId } });
  if (!item || item.meetingId !== meetingId) {
    throw ApiError.notFound("آیتم چک‌لیست یافت نشد");
  }
  await prisma.checklistItem.delete({ where: { id: itemId } });
  return getMeeting(meetingId);
}

/** ثبت یادآوری ارسال‌شده — هر روز برای هر نوع یادآوری یک‌بار */
export async function markReminderDispatched(
  meetingId: string,
  kind: "pre_15_minutes" | "start",
  dateKey = todayKey(),
) {
  await prisma.reminderDispatch.upsert({
    where: { meetingId_kind_date: { meetingId, kind, date: keyToDateUTC(dateKey) } },
    create: { meetingId, kind, date: keyToDateUTC(dateKey) },
    update: {},
  });
}

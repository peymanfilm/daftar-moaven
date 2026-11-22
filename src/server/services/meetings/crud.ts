// CRUD رویدادها — فهرست، جزئیات، ثبت، ویرایش — از meetings.ts جدا شده (طرح تقسیم، ردیف ۲۲)
import type { MeetingStatus, MeetingType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../../http";
import { meetingVisibility, type Viewer } from "../../scope";
import { keyToDateUTC } from "../../date";

/** روابطی که همیشه همراه رویداد برگردانده می‌شوند */
export const meetingInclude = {
  owners: true,
  participants: true,
  required: true,
  recurrence: true,
  guests: true,
  relatedUnits: { include: { unit: true } },
  organizerUnit: true,
  hostUnit: true,
} satisfies Prisma.MeetingInclude;

export type MeetingRecord = Prisma.MeetingGetPayload<{ include: typeof meetingInclude }>;

/** سقف امن تعداد نمونه‌های تولیدشده برای یک سری تکراری */

export async function listMeetings(
  filter: {
  fromKey?: string;
  toKey?: string;
  ownerId?: string;
  missionId?: string;
  type?: MeetingType;
  status?: MeetingStatus;
  includeCancelled?: boolean;
  },
  viewer?: Viewer,
): Promise<MeetingRecord[]> {
  const dateFilter: Prisma.DateTimeFilter = {};
  if (filter.fromKey) dateFilter.gte = keyToDateUTC(filter.fromKey);
  if (filter.toKey) dateFilter.lte = keyToDateUTC(filter.toKey);

  return prisma.meeting.findMany({
    where: {
      ...(viewer ? meetingVisibility(viewer) : {}),
      ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
      ...(filter.ownerId ? { owners: { some: { userId: filter.ownerId } } } : {}),
      ...(filter.missionId ? { missionId: filter.missionId } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.status
        ? { status: filter.status }
        : filter.includeCancelled
          ? {}
          // پیش‌فرض: رویدادهای تنظیم‌شده + انجام‌شده؛ لغوشده فقط با includeCancelled
          : { status: { in: ["scheduled", "done"] as const } }),
    },
    include: meetingInclude,
    orderBy: [{ date: "asc" }, { start: "asc" }],
  });
}

export async function getMeeting(id: string): Promise<MeetingRecord> {
  const m = await prisma.meeting.findUnique({ where: { id }, include: meetingInclude });
  if (!m) throw ApiError.notFound("رویداد یافت نشد");
  return m;
}

// ---------------------------------------------------------------------------
// لغو و حذف فیزیکی
// ---------------------------------------------------------------------------

/** لغو رویداد — حفظ رکورد با وضعیت «لغوشده»؛ صف پیامک/یادآوری متوقف می‌شود */

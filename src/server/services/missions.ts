// منطق دامنهٔ ماموریت‌ها — بازهٔ سفر و پیوند جلسات/تکالیف

import type { Mission } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { dateUTCToKey, keyToDateUTC } from "../date";
import type { CreateMissionInput } from "../validators";

export async function listMissions(filter: { includeClosed?: boolean } = {}): Promise<Mission[]> {
  return prisma.mission.findMany({
    where: filter.includeClosed ? {} : { isClosed: false },
    orderBy: [{ startDate: "desc" }],
  });
}

export async function getMission(id: string): Promise<Mission> {
  const m = await prisma.mission.findUnique({ where: { id } });
  if (!m) throw ApiError.notFound("ماموریت یافت نشد");
  return m;
}

export async function createMission(input: CreateMissionInput, _actorId: string): Promise<Mission> {
  const { startDate, endDate, ...rest } = input;
  return prisma.mission.create({
    data: { ...rest, startDate: keyToDateUTC(startDate), endDate: keyToDateUTC(endDate) },
  });
}

export async function updateMission(
  id: string,
  patch: Partial<CreateMissionInput> & { isClosed?: boolean },
): Promise<Mission> {
  await getMission(id);
  const { startDate, endDate, ...rest } = patch;

  return prisma.mission.update({
    where: { id },
    data: {
      ...rest,
      ...(startDate ? { startDate: keyToDateUTC(startDate) } : {}),
      ...(endDate ? { endDate: keyToDateUTC(endDate) } : {}),
      ...(patch.isClosed !== undefined
        ? { closedAt: patch.isClosed ? new Date() : null }
        : {}),
    },
  });
}

/**
 * حذف ماموریت — پیوند جلسات و تکالیف باز می‌شود (SetNull) و خودِ ماموریت
 * حذف می‌گردد. برای حفظ تاریخچه، «بستن» (`isClosed`) گزینهٔ ترجیحی است.
 */
export async function removeMission(id: string): Promise<void> {
  await getMission(id);
  await prisma.mission.delete({ where: { id } });
}

/** جلسات و تکالیف پیوندخورده به یک ماموریت */
export async function getMissionLinks(id: string) {
  await getMission(id);
  const [meetings, assignments] = await Promise.all([
    prisma.meeting.findMany({
      where: { missionId: id },
      select: { id: true, title: true, date: true, start: true, end: true, status: true },
      orderBy: [{ date: "asc" }, { start: "asc" }],
    }),
    prisma.assignment.findMany({
      where: { missionId: id },
      select: { id: true, title: true, status: true, progress: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return {
    meetings: meetings.map((m) => ({
      id: m.id,
      title: m.title,
      dateKey: dateUTCToKey(m.date),
      start: m.start,
      end: m.end,
      status: m.status,
    })),
    assignments,
  };
}

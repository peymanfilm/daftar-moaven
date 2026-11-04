// منطق دامنهٔ ماموریت‌ها — بازهٔ سفر و پیوند رویدادها/تکالیف

import type { Mission } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ApiError } from "../http";
import { dateUTCToKey, keyToDateUTC } from "../date";
import type { CreateMissionInput } from "../validators";

type MissionWithRelations = Prisma.MissionGetPayload<{ include: { companions: true; stops: true } }>;

export async function listMissions(filter: { includeClosed?: boolean } = {}): Promise<MissionWithRelations[]> {
  return prisma.mission.findMany({
    where: filter.includeClosed ? {} : { isClosed: false },
    orderBy: [{ startDate: "desc" }],
    include: { companions: true, stops: true },
  });
}

export async function getMission(id: string): Promise<MissionWithRelations> {
  const m = await prisma.mission.findUnique({ where: { id }, include: { companions: true, stops: true } });
  if (!m) throw ApiError.notFound("ماموریت یافت نشد");
  return m;
}

export async function createMission(input: CreateMissionInput, _actorId: string): Promise<MissionWithRelations> {
  const { startDate, endDate, stops, companions, ...rest } = input;
  const mission = await prisma.mission.create({
    data: { ...rest, startDate: keyToDateUTC(startDate), endDate: keyToDateUTC(endDate) },
  });
  if (companions) {
    await addMissionCompanions(mission.id, companions);
  }
  if (stops) {
    await addTripStops(mission.id, stops);
  }
  return getMission(mission.id);
}

export async function updateMission(
  id: string,
  patch: Partial<CreateMissionInput> & { isClosed?: boolean },
): Promise<MissionWithRelations> {
  await getMission(id);
  const {
    startDate,
    endDate,
    stops,
    companions,
    contactFrom,
    contactTo,
    ...rest
  } = patch;

  const data: Record<string, unknown> = { ...rest };
  if (startDate) data["startDate"] = keyToDateUTC(startDate);
  if (endDate) data["endDate"] = keyToDateUTC(endDate);
  if (contactFrom !== undefined) data["contactFrom"] = contactFrom;
  if (contactTo !== undefined) data["contactTo"] = contactTo;
  if (patch.isClosed !== undefined) {
    data["closedAt"] = patch.isClosed ? new Date() : null;
  }

  await prisma.mission.update({ where: { id }, data });

  // همسفران: اگر در پچ آمده باشد، کل فهرست جایگزین می‌شود (خالی = پاک شدن)
  if (companions !== undefined) {
    await prisma.missionCompanion.deleteMany({ where: { missionId: id } });
    if (companions.length > 0) {
      await addMissionCompanions(id, companions);
    }
  }

  return getMission(id);
}

/**
 * حذف ماموریت — پیوند رویدادها و تکالیف باز می‌شود (SetNull) و خودِ ماموریت
 * حذف می‌گردد. برای حفظ تاریخچه، «بستن» (`isClosed`) گزینهٔ ترجیحی است.
 */
export async function removeMission(id: string): Promise<void> {
  await getMission(id);
  await prisma.mission.delete({ where: { id } });
}

/** رویدادها و تکالیف پیوندخورده به یک ماموریت */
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

export async function addMissionCompanions(missionId: string, userIds: string[]): Promise<void> {
  const uniq = Array.from(new Set(userIds));
  if (uniq.length === 0) return;
  await prisma.missionCompanion.createMany({
    data: uniq.map((uid) => ({ missionId, userId: uid })),
  });
}

export async function removeMissionCompanions(missionId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  await prisma.missionCompanion.deleteMany({
    where: { missionId, userId: { in: userIds } },
  });
}

export async function addTripStops(missionId: string, stops: Array<{
  kind: string;
  title: string;
  location?: string;
  date: string;
  startMin: number;
  endMin?: number;
  note?: string;
  sort?: number;
}>): Promise<void> {
  if (stops.length === 0) return;
  await prisma.tripStop.createMany({
    data: stops.map((st) => ({
      missionId,
      kind: st.kind as any,
      title: st.title,
      location: st.location,
      date: keyToDateUTC(st.date),
      startMin: st.startMin,
      endMin: st.endMin,
      note: st.note,
      sort: st.sort ?? 0,
    })),
  });
}

export async function removeTripStop(missionId: string, stopId: string): Promise<void> {
  await prisma.tripStop.deleteMany({ where: { missionId, id: stopId } });
}

// رویدادها، واحدهای سازمانی و ماموریت‌ها — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { CreateMeetingInput, UpdateMeetingInput } from "../../server/validators";
import type { Meeting, Mission, OrgUnit } from "../types";

// ---------------- رویدادها ----------------

export async function fetchAllMeetings(): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>("/api/meetings", {
    query: { includeCancelled: "true" },
  });
  return data.meetings;
}

export async function cancelMeeting(id: string, reason?: string): Promise<Meeting> {
  const data = await apiDelete<{ meeting: Meeting }>(`/api/meetings/${id}`, {
    body: reason ? { reason } : {},
  });
  return data.meeting;
}

export async function createMeeting(input: CreateMeetingInput): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>("/api/meetings", input);
  return data.meeting;
}

export async function updateMeeting(id: string, patch: UpdateMeetingInput): Promise<Meeting> {
  const data = await apiPatch<{ meeting: Meeting }>(`/api/meetings/${id}`, patch);
  return data.meeting;
}

// ---------------- بازگردانی رویداد ----------------
export async function restoreMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/restore`);
  return data.meeting;
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است */
export async function markMeetingDone(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/complete`);
  return data.meeting;
}

/** حذف فیزیکی و دائمی رویداد — فقط دفتر؛ تأیید دوم با عنوان رویداد */
export async function purgeMeeting(id: string, confirmTitle: string): Promise<void> {
  await apiPost<{ deleted: boolean }>(`/api/meetings/${id}/purge`, { confirmTitle });
}


// ---------------- واحدهای سازمانی ----------------

export async function fetchOrgUnits(): Promise<OrgUnit[]> {
  const data = await apiGet<{ units: OrgUnit[] }>("/api/org-units");
  return data.units;
}

export async function createOrgUnit(name: string): Promise<OrgUnit> {
  const data = await apiPost<{ unit: OrgUnit }>("/api/org-units", { name });
  return data.unit;
}


// ---------------- ماموریت‌ها ----------------

export async function fetchAllMissions(): Promise<Mission[]> {
  const data = await apiGet<{ missions: Mission[] }>("/api/missions", {
    query: { includeClosed: "true" },
  });
  return data.missions;
}

export interface MissionInput {
  title: string;
  destination: string;
  startDateKey: string;
  endDateKey: string;
  note: string;
  companions?: string[];
  contactFrom?: number;
  contactTo?: number;
}

export async function createMission(input: MissionInput): Promise<Mission> {
  const data = await apiPost<{ mission: Mission }>("/api/missions", {
    title: input.title,
    destination: input.destination,
    startDate: input.startDateKey,
    endDate: input.endDateKey,
    note: input.note,
    ...(input.companions !== undefined ? { companions: input.companions } : {}),
    ...(input.contactFrom !== undefined ? { contactFrom: input.contactFrom } : {}),
    ...(input.contactTo !== undefined ? { contactTo: input.contactTo } : {}),
  });
  return data.mission;
}

export async function updateMission(
  id: string,
  patch: Partial<MissionInput> & { closed?: boolean },
): Promise<Mission> {
  const data = await apiPatch<{ mission: Mission }>(`/api/missions/${id}`, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.destination !== undefined ? { destination: patch.destination } : {}),
    ...(patch.startDateKey !== undefined ? { startDate: patch.startDateKey } : {}),
    ...(patch.endDateKey !== undefined ? { endDate: patch.endDateKey } : {}),
    ...(patch.note !== undefined ? { note: patch.note } : {}),
    ...(patch.companions !== undefined ? { companions: patch.companions } : {}),
    ...(patch.contactFrom !== undefined ? { contactFrom: patch.contactFrom } : {}),
    ...(patch.contactTo !== undefined ? { contactTo: patch.contactTo } : {}),
    ...(patch.closed !== undefined ? { isClosed: patch.closed } : {}),
  });
  return data.mission;
}

export async function deleteMission(id: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${id}`);
}


// رویدادها، واحدهای سازمانی، الگوهای رویداد، مکان‌ها و ماموریت‌ها — از endpoints.ts جدا شده (طرح تقسیم، ردیف ۱۵)
import { apiDelete, apiGet, apiPatch, apiPost } from "../api";
import type { Meeting, MeetingTemplate, Mission, OrgUnit, TripStop } from "../types";
// ---------------- رویدادها ----------------

export async function fetchMeetings(): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>("/api/meetings");
  return data.meetings;
}

/** فقط رویدادهای یک بازهٔ شمسی — داشبورد تنها «امروز» را لازم دارد؛ واکشی کل فهرست برای آن اتلاف است */
export async function fetchMeetingsRange(fromKey: string, toKey: string): Promise<Meeting[]> {
  const data = await apiGet<{ meetings: Meeting[] }>(
    `/api/meetings?from=${encodeURIComponent(fromKey)}&to=${encodeURIComponent(toKey)}`,
  );
  return data.meetings;
}

/** مدل کلاینت → بدنهٔ POST/PATCH سرور */
function meetingPayload(m: Partial<Meeting>) {
  return {
    ...(m.title !== undefined ? { title: m.title } : {}),
    ...(m.dateKey !== undefined ? { date: m.dateKey } : {}),
    ...(m.start !== undefined ? { start: m.start } : {}),
    ...(m.end !== undefined ? { end: m.end } : {}),
    ...(m.type !== undefined ? { type: m.type } : {}),
    ...(m.location !== undefined ? { location: m.location } : {}),
    ...(m.note !== undefined ? { note: m.note } : {}),
    ...(m.owners !== undefined ? { owners: m.owners } : {}),
    // مدل کلاینت participants را با personId نگه می‌دارد؛ قرارداد سرور userId است —
    // بدون این تبدیل، ویرایش/ثبت از موبایل با خطای «داده‌های ورودی نامعتبر» رد می‌شد
    ...(m.participants !== undefined
      ? {
          participants: m.participants.map((p) => ({
            userId: p.personId,
            status: p.status,
            ...(p.role ? { role: p.role } : {}),
          })),
        }
      : {}),
    ...(m.requiredParticipants !== undefined ? { required: m.requiredParticipants } : {}),
    ...(m.missionId !== undefined ? { missionId: m.missionId ?? null } : {}),
    ...(m.term !== undefined ? { term: m.term ?? null } : {}),
    ...(m.courseName !== undefined ? { courseName: m.courseName ?? null } : {}),
    ...(m.className !== undefined ? { className: m.className ?? null } : {}),
    ...(m.sessionNumber !== undefined ? { sessionNumber: m.sessionNumber ?? null } : {}),
    ...(m.recurring !== undefined
      ? {
          recurrence: m.recurring
            ? {
                pattern: m.recurring.pattern,
                daysOfWeek: m.recurring.daysOfWeek,
                dayOfMonth: m.recurring.dayOfMonth,
                endDate: m.recurring.endDateKey,
                occurrences: m.recurring.occurrences,
              }
            : null,
        }
      : {}),
    ...(m.agenda !== undefined ? { agenda: m.agenda ?? null } : {}),
    ...(m.mealEnabled !== undefined ? { mealEnabled: m.mealEnabled } : {}),
    ...(m.mealType !== undefined ? { mealType: m.mealType ?? null } : {}),
    ...(m.mealNotes !== undefined ? { mealNotes: m.mealNotes ?? null } : {}),
    ...(m.locationAddress !== undefined ? { locationAddress: m.locationAddress ?? null } : {}),
    ...(m.locationNotes !== undefined ? { locationNotes: m.locationNotes ?? null } : {}),
    ...(m.organizerUnitId !== undefined ? { organizerUnitId: m.organizerUnitId ?? null } : {}),
    ...(m.hostUnitId !== undefined ? { hostUnitId: m.hostUnitId ?? null } : {}),
    ...(m.relatedUnitIds !== undefined ? { relatedUnitIds: m.relatedUnitIds } : {}),
    ...(m.guests !== undefined
      ? {
          guests: (m.guests ?? []).map((g) => ({
            name: g.name,
            position: g.position ?? null,
            org: g.org ?? null,
            mobile: g.mobile ?? null,
            role: g.role,
            contactId: g.contactId ?? null,
          })),
        }
      : {}),
  };
}

export async function createMeeting(m: Omit<Meeting, "id" | "createdAt">): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>("/api/meetings", meetingPayload(m));
  return data.meeting;
}

export async function patchMeeting(id: string, patch: Partial<Meeting>): Promise<Meeting> {
  const data = await apiPatch<{ meeting: Meeting }>(`/api/meetings/${id}`, meetingPayload(patch));
  return data.meeting;
}

export async function cancelMeeting(id: string, reason?: string): Promise<Meeting> {
  const data = await apiDelete<{ meeting: Meeting }>(`/api/meetings/${id}`, {
    body: reason ? { reason } : {},
  });
  return data.meeting;
}

/** حذف فیزیکی و دائمی — فقط دفتر؛ تأیید دوم عنوان رویداد */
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

// ---------------- الگوهای رویداد پرتکرار (ثبت سریع با تاریخ نامنظم) ----------------

export async function fetchMeetingTemplates(q?: string): Promise<MeetingTemplate[]> {
  const data = await apiGet<{ templates: MeetingTemplate[] }>(
    "/api/meetings/templates" + (q && q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""),
  );
  return data.templates;
}

export type MeetingTemplateInput = Omit<
  MeetingTemplate,
  "id" | "createdById" | "createdByName" | "lastUsedAt" | "createdAt" | "participants" | "guests"
> & {
  /** اعضای الگو — فقط شناسه و نقش؛ وضعیت پاسخ در رویداد جدید همیشه pending می‌شود */
  participants?: { userId: string; role?: MeetingTemplate["participants"][number]["role"] }[];
  /** مهمانان الگو هنوز شناسه ندارند — snapshot بدون id */
  guests?: Array<Omit<MeetingTemplate["guests"][number], "id"> & { id?: string }>;
};

export async function createMeetingTemplate(input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPost<{ template: MeetingTemplate }>("/api/meetings/templates", {
    name: input.name,
    title: input.title,
    type: input.type,
    start: input.start,
    end: input.end,
    location: input.location,
    locationAddress: input.locationAddress ?? null,
    locationNotes: input.locationNotes ?? null,
    agenda: input.agenda ?? null,
    mealEnabled: input.mealEnabled ?? false,
    mealType: input.mealType ?? null,
    mealNotes: input.mealNotes ?? null,
    term: input.term ?? null,
    courseName: input.courseName ?? null,
    participants: input.participants ?? [],
    guests: input.guests ?? [],
    organizerUnitId: input.organizerUnitId ?? null,
    hostUnitId: input.hostUnitId ?? null,
    relatedUnitIds: input.relatedUnitIds ?? [],
  });
  return data.template;
}

export async function updateMeetingTemplate(id: string, input: MeetingTemplateInput): Promise<MeetingTemplate> {
  const data = await apiPatch<{ template: MeetingTemplate }>(`/api/meetings/templates/${id}`, {
    name: input.name,
    title: input.title,
    type: input.type,
    start: input.start,
    end: input.end,
    location: input.location,
    locationAddress: input.locationAddress ?? null,
    locationNotes: input.locationNotes ?? null,
    agenda: input.agenda ?? null,
    mealEnabled: input.mealEnabled ?? false,
    mealType: input.mealType ?? null,
    mealNotes: input.mealNotes ?? null,
    term: input.term ?? null,
    courseName: input.courseName ?? null,
    participants: input.participants ?? [],
    guests: input.guests ?? [],
    organizerUnitId: input.organizerUnitId ?? null,
    hostUnitId: input.hostUnitId ?? null,
    relatedUnitIds: input.relatedUnitIds ?? [],
  });
  return data.template;
}

export async function deleteMeetingTemplate(id: string): Promise<void> {
  await apiDelete(`/api/meetings/templates/${id}`);
}

/** ثبت استفاده از الگو — پس از ساخت موفق رویداد از روی الگو (بی‌صدا، بدون توقف) */
export async function touchMeetingTemplate(id: string): Promise<void> {
  try {
    await apiPost(`/api/meetings/templates/${id}/touch`, {});
  } catch {
    /* ثبت استفاده بحرانی نیست */
  }
}

export async function restoreMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/restore`);
  return data.meeting;
}

/** ثبت «انجام شد» — جلسه برگزار و تمام شده است */
export async function completeMeeting(id: string): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${id}/complete`);
  return data.meeting;
}

// ---------------- مکان‌ها ----------------

export interface LocationItem {
  id: string;
  name: string;
  kind: "room" | "hall" | "external" | "online" | "other";
}

export async function fetchLocations(): Promise<LocationItem[]> {
  const data = await apiGet<{ locations: LocationItem[] }>("/api/locations", {
    query: { includeInactive: "false" },
  });
  return data.locations;
}

export async function respondToMeeting(
  meetingId: string,
  status: "accepted" | "pending" | "declined",
): Promise<Meeting> {
  const data = await apiPost<{ meeting: Meeting }>(`/api/meetings/${meetingId}/response`, { status });
  return data.meeting;
}

// ---------------- ماموریت‌ها ----------------

export async function fetchMissions(): Promise<Mission[]> {
  const data = await apiGet<{ missions: Mission[] }>("/api/missions");
  return data.missions;
}

export async function createMission(
  input: Omit<Mission, "id" | "createdAt" | "closed">,
): Promise<Mission> {
  const data = await apiPost<{ mission: Mission }>("/api/missions", {
    title: input.title,
    destination: input.destination,
    startDate: input.startDateKey,
    endDate: input.endDateKey,
    note: input.note,
  });
  return data.mission;
}

export async function patchMission(id: string, patch: Partial<Mission>): Promise<Mission> {
  const data = await apiPatch<{ mission: Mission }>(`/api/missions/${id}`, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.destination !== undefined ? { destination: patch.destination } : {}),
    ...(patch.startDateKey !== undefined ? { startDate: patch.startDateKey } : {}),
    ...(patch.endDateKey !== undefined ? { endDate: patch.endDateKey } : {}),
    ...(patch.note !== undefined ? { note: patch.note } : {}),
    ...(patch.closed !== undefined ? { isClosed: patch.closed } : {}),
  });
  return data.mission;
}

export async function deleteMission(id: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${id}`);
}
export async function addTripStop(missionId: string, stop: Omit<TripStop, "id">): Promise<void> {
  await apiPost<{ ok: boolean }>(`/api/missions/${missionId}/stops`, {
    kind: stop.kind,
    title: stop.title,
    location: stop.location,
    date: stop.dateKey,
    startMin: stop.startMin,
    endMin: stop.endMin,
    note: stop.note,
    sort: 0,
  });
}

export async function removeTripStop(missionId: string, stopId: string): Promise<void> {
  await apiDelete<{ deleted: boolean }>(`/api/missions/${missionId}/stops?stopId=${encodeURIComponent(stopId)}`);
}


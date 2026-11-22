// ---------------- رویداد ----------------

import type {
  EventGuest,
  Meeting,
  MeetingOrgUnit,
  MeetingOwner,
  OrgUnit,
  Participant,
  Recurrence,
  RequiredParticipant,
} from "@prisma/client";
import { dateUTCToKey } from "../date";

type MeetingWithRelations = Meeting & {
  owners: MeetingOwner[];
  participants: Participant[];
  required: RequiredParticipant[];
  recurrence: Recurrence | null;
  guests: EventGuest[];
  relatedUnits: (MeetingOrgUnit & { unit: OrgUnit })[];
  organizerUnit: OrgUnit | null;
  hostUnit: OrgUnit | null;
};

/** نقش‌هایی که یادداشت محرمانهٔ رویداد را می‌بینند (رئیس و مسئول دفتر) */
const MEETING_NOTE_ROLES: readonly string[] = ["boss", "secretary"];

/**
 * رویداد را برای قرارداد API می‌سازد.
 * `note` یادداشت «محرمانهٔ مسئول دفتر» است و تنها برای رئیس/مسئول دفتر
 * برگردانده می‌شود؛ برای سایر نقش‌ها رشتهٔ خالی می‌شود (وگرنه رازداری نقض می‌شد).
 */
export function serializeMeeting(m: MeetingWithRelations, viewer?: { userRole: string }) {
  const canSeeNote = !viewer || MEETING_NOTE_ROLES.includes(viewer.userRole);
  return {
    id: m.id,
    title: m.title,
    dateKey: dateUTCToKey(m.date),
    start: m.start,
    end: m.end,
    type: m.type,
    location: m.location,
    locationId: m.locationId,
    locationAddress: m.locationAddress ?? null,
    locationNotes: m.locationNotes ?? null,
    note: canSeeNote ? m.note : "",
    agenda: m.agenda ?? null,
    mealEnabled: m.mealEnabled,
    mealType: m.mealType ?? null,
    mealNotes: m.mealNotes ?? null,
    status: m.status,
    cancelReason: m.cancelReason,
    createdById: m.createdById ?? null,
    missionId: m.missionId,
    term: m.term,
    courseName: m.courseName,
    className: m.className,
    sessionNumber: m.sessionNumber,
    owners: m.owners.map((o) => o.userId),
    participants: m.participants.map((p) => ({
      personId: p.userId,
      status: p.status,
      ...(p.role ? { role: p.role } : {}),
    })),
    requiredParticipants: m.required.map((r) => r.userId),
    guests: m.guests.map((g) => ({
      id: g.id,
      name: g.name,
      position: g.position,
      org: g.org,
      mobile: g.mobile,
      role: g.role,
      contactId: g.contactId,
    })),
    organizerUnitId: m.organizerUnitId,
    organizerUnitName: m.organizerUnit?.name ?? null,
    hostUnitId: m.hostUnitId,
    hostUnitName: m.hostUnit?.name ?? null,
    relatedUnitIds: m.relatedUnits.map((r) => r.unitId),
    relatedUnitNames: m.relatedUnits.map((r) => r.unit.name),
    recurring: m.recurrence
      ? {
          pattern: m.recurrence.pattern,
          daysOfWeek: m.recurrence.daysOfWeek,
          dayOfMonth: m.recurrence.dayOfMonth ?? undefined,
          endDateKey: dateUTCToKey(m.recurrence.endDate) ?? undefined,
          occurrences: m.recurrence.occurrences ?? undefined,
        }
      : undefined,
    createdAt: m.createdAt.getTime(),
  };
}

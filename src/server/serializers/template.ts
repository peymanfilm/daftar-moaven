import type { TemplateRecord } from "../services/meeting-templates";

/** الگوی رویداد پرتکرار — کتابخانهٔ مشترک ثبت سریع */
export function serializeTemplate(t: TemplateRecord) {
  return {
    id: t.id,
    name: t.name,
    title: t.title,
    type: t.type,
    start: t.start,
    end: t.end,
    location: t.location,
    locationAddress: t.locationAddress,
    locationNotes: t.locationNotes,
    agenda: t.agenda,
    mealEnabled: t.mealEnabled,
    mealType: t.mealType,
    mealNotes: t.mealNotes,
    term: t.term,
    courseName: t.courseName,
    participants: t.participants,
    guests: t.guests,
    organizerUnitId: t.organizerUnitId,
    hostUnitId: t.hostUnitId,
    relatedUnitIds: t.relatedUnitIds,
    createdById: t.createdById,
    createdByName: t.createdBy?.name ?? null,
    lastUsedAt: t.lastUsedAt ? t.lastUsedAt.getTime() : null,
    createdAt: t.createdAt.getTime(),
  };
}

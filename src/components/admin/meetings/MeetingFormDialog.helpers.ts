// توابع محض دیالوگ ثبت/ویرایش رویداد — ساخت payload ثبت/ویرایش و تشخیص مهمان تکراری
// جابه‌جایی‌شده از MeetingFormDialog.tsx (فقط-جابه‌جایی، بدون تغییر رفتار)

import { clockToMin } from "@/lib/format";
import type {
  MealType,
  Meeting,
  MeetingType,
  ParticipantRole,
  ParticipantStatus,
} from "@/lib/types";
import type { GuestRow } from "./GuestsEditor";

/** ساخت payload ثبت/ویرایش رویداد از وضعیت فعلی فرم */
export function buildMeetingPayload(args: {
  title: string;
  date: string;
  start: string;
  end: string;
  type: MeetingType;
  location: string;
  meeting?: Meeting | null;
  participants: string[];
  roles: Record<string, ParticipantRole>;
  priorStatus: Map<string, ParticipantStatus>;
  guests: GuestRow[];
  agenda: string;
  locationAddress: string;
  locationNotes: string;
  organizerUnitId: string;
  hostUnitId: string;
  relatedUnitIds: string[];
  mealEnabled: boolean;
  mealType: MealType;
  mealNotes: string;
  missionId: string;
  note: string;
  isTeaching: boolean;
  term: string;
  courseName: string;
  className: string;
  sessionNumber: string;
  recurring: boolean;
  recurPattern: "weekly" | "monthly";
  recurDays: number[];
  recurDayOfMonth: number;
  recurEnd: string;
}) {
  const {
    title,
    date,
    start,
    end,
    type,
    location,
    meeting,
    participants,
    roles,
    priorStatus,
    guests,
    agenda,
    locationAddress,
    locationNotes,
    organizerUnitId,
    hostUnitId,
    relatedUnitIds,
    mealEnabled,
    mealType,
    mealNotes,
    missionId,
    note,
    isTeaching,
    term,
    courseName,
    className,
    sessionNumber,
    recurring,
    recurPattern,
    recurDays,
    recurDayOfMonth,
    recurEnd,
  } = args;
  return {
    title: title.trim(),
    date,
    start: clockToMin(start),
    end: clockToMin(end),
    type,
    location: location.trim(),
    owners: meeting?.owners ?? [],
    participants: participants.map((id) => ({
      userId: id,
      // وضعیت پاسخ قبلی حفظ می‌شود؛ اعضای تازه pending می‌مانند
      status: priorStatus.get(id) ?? ("pending" as const),
      role: roles[id],
    })),
    required: participants,
    guests: guests
      .filter((g) => g.name.trim())
      .map((g) => ({
        name: g.name.trim(),
        position: g.position.trim() || null,
        org: g.org.trim() || null,
        mobile: g.mobile.trim() || null,
        role: g.role,
        contactId: g.contactId ?? null,
      })),
    agenda: agenda.trim() || null,
    locationAddress: locationAddress.trim() || null,
    locationNotes: locationNotes.trim() || null,
    organizerUnitId: organizerUnitId || null,
    hostUnitId: hostUnitId || null,
    relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
    mealEnabled,
    mealType: mealEnabled ? mealType : null,
    mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
    missionId: missionId || null,
    note,
    ...(isTeaching
      ? {
          term: term.trim() || null,
          courseName: courseName.trim() || null,
          className: className.trim() || null,
          sessionNumber: sessionNumber ? Number(sessionNumber) : null,
        }
      : {}),
    ...(recurring
      ? {
          recurrence: {
            ...(recurPattern === "weekly"
              ? { pattern: "weekly" as const, daysOfWeek: recurDays }
              : { pattern: "monthly" as const, dayOfMonth: recurDayOfMonth }),
            endDate: recurEnd || undefined,
          },
        }
      : { recurrence: null }),
  };
}

/** اعتبارسنجی مهمان‌ها — مهمان تکراری (نام+شماره یکسان) */
export function hasDuplicateGuests(guests: GuestRow[]): boolean {
  const seen = new Set<string>();
  for (const g of guests) {
    const key = `${g.name.trim()}::${g.mobile.replace(/[^\d]/g, "")}`;
    if (seen.has(key)) return true;
    if (g.name.trim()) seen.add(key);
  }
  return false;
}

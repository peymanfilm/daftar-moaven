"use client";

// نگاشت رویداد → ورودی الگو — بدون دادهٔ اختصاصی اجرا
// (وضعیت برگزاری، وضعیت پاسخ حاضرین، یادداشت محرمانه و نتیجه عمداً منتقل نمی‌شود)

import type { Meeting } from "@/lib/types";

export function meetingToTemplateInput(m: Meeting, name: string) {
  return {
    name,
    title: m.title,
    type: m.type,
    start: m.start,
    end: m.end,
    location: m.location,
    locationAddress: m.locationAddress ?? null,
    locationNotes: m.locationNotes ?? null,
    agenda: m.agenda ?? null,
    mealEnabled: Boolean(m.mealEnabled),
    mealType: m.mealType ?? null,
    mealNotes: m.mealNotes ?? null,
    term: m.term ?? null,
    courseName: m.courseName ?? null,
    participants: m.participants.map((p) => ({ userId: p.personId, ...(p.role ? { role: p.role } : {}) })),
    guests: (m.guests ?? []).map((g) => ({
      name: g.name,
      position: g.position ?? null,
      org: g.org ?? null,
      mobile: g.mobile ?? null,
      role: g.role ?? "member",
      contactId: g.contactId ?? null,
    })),
    organizerUnitId: m.organizerUnitId ?? null,
    hostUnitId: m.hostUnitId ?? null,
    relatedUnitIds: m.relatedUnitIds ?? [],
  };
}

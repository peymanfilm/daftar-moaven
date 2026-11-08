// لایه دامنهٔ زمان‌بندی — منطق تداخل و وقت آزاد (جدا از store، قابل تست واحد)
// منتقل‌شده از lib/store.ts بدون هیچ تغییر رفتاری.

import type { CalendarOwner, Meeting } from "./types";

export interface ConflictInfo {
  personId: string;
  meeting: Meeting;
}

/** آیا شخص در این رویداد دخیل است (عضو یا مالک تقویم)؟ */
function involvesPerson(m: Meeting, personId: string): boolean {
  if (m.participants.some((p) => p.personId === personId)) return true;
  const owners = m.owners as string[];
  return (["boss", "dg", "me"] as const).some(
    (owner: CalendarOwner) => personId === owner && owners.includes(owner),
  );
}

/** بازهٔ اشغال‌شدهٔ رویداد با احتساب بافر (دقیقه از نیمه‌شب) */
function busyRange(m: Meeting, before = 0, after = 0): { s: number; e: number } {
  return { s: m.start - (m.bufferBefore ?? 0) - before, e: m.end + (m.bufferAfter ?? 0) + after };
}

/** آیا دو بازه هم‌پوشانی دارند؟ */
function overlaps(a: { s: number; e: number }, b: { s: number; e: number }): boolean {
  return a.s < b.e && b.s < a.e;
}

/** رویدادها همپوشان یک شخص در تاریخ مشخص */
export function conflictsFor(
  meetings: Meeting[],
  personId: string,
  dateKey: string,
  start: number,
  end: number,
  bufferBefore = 0,
  bufferAfter = 0,
): Meeting[] {
  const want = { s: start - bufferBefore, e: end + bufferAfter };
  return meetings.filter(
    (m) =>
      m.dateKey === dateKey && involvesPerson(m, personId) && overlaps(want, busyRange(m)),
  );
}

/** ادغام بازه‌های هم‌پوشان — ورودی مرتب‌نشده هم قبول می‌کند */
function mergeRanges(ranges: { s: number; e: number }[]): { s: number; e: number }[] {
  const sorted = [...ranges].sort((a, b) => a.s - b.s);
  const merged: { s: number; e: number }[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.s <= last.e) last.e = Math.max(last.e, r.e);
    else merged.push({ ...r });
  }
  return merged;
}

/** اولین بازه خالی مشترک برای افراد انتخابی در طول روز کاری */
export function findCommonFreeSlot(
  meetings: Meeting[],
  personIds: string[],
  dateKey: string,
  duration: number,
  workStart: number,
  workEnd: number,
): { start: number; end: number } | null {
  const busy = mergeRanges(
    meetings
      .filter((m) => m.dateKey === dateKey)
      .filter((m) => personIds.some((pid) => involvesPerson(m, pid)))
      .map((m) => busyRange(m)),
  );

  let cursor = workStart;
  for (const b of busy) {
    if (b.s - cursor >= duration) return { start: cursor, end: cursor + duration };
    cursor = Math.max(cursor, b.e);
  }
  if (workEnd - cursor >= duration) return { start: cursor, end: cursor + duration };
  return null;
}

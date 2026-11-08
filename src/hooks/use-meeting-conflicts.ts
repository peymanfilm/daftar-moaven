// هوک بررسی تداخل فرم رویداد — استخراج از CreateMeetingScreen (بدون تغییر رفتار)
import { useMemo } from "react";
import type { Meeting } from "@/lib/types";
import { conflictsFor, findCommonFreeSlot } from "@/lib/scheduling";

export interface FormConflict {
  personId: string;
  meeting: Meeting;
}

interface Args {
  meetings: Meeting[];
  participants: string[];
  dateKey: string;
  start: number;
  end: number;
  bufferMin: number;
  editingId?: string;
  workStart: number;
  workEnd: number;
}

/** تداخل‌های یکتا + پیشنهاد اولین بازهٔ خالی مشترک */
export function useMeetingConflicts({
  meetings,
  participants,
  dateKey,
  start,
  end,
  bufferMin,
  editingId,
  workStart,
  workEnd,
}: Args): { conflicts: FormConflict[]; suggested: { start: number; end: number } | null; duration: number } {
  const duration = Math.max(15, end - start);

  const conflicts = useMemo(() => {
    const ids = [...participants, "boss"];
    const out: FormConflict[] = [];
    for (const pid of ids) {
      for (const m of conflictsFor(meetings, pid, dateKey, start, end, bufferMin, bufferMin)) {
        if (editingId && m.id === editingId) continue;
        out.push({ personId: pid, meeting: m });
      }
    }
    // حذف تکراری‌ها (یک رویداد که همزمان با چند نفر تداخل دارد)
    const seen = new Set<string>();
    return out.filter((c) => {
      if (seen.has(c.meeting.id)) return false;
      seen.add(c.meeting.id);
      return true;
    });
  }, [meetings, participants, dateKey, start, end, bufferMin, editingId]);

  const suggested = useMemo(
    () =>
      conflicts.length > 0
        ? findCommonFreeSlot(
            meetings.filter((m) => !editingId || m.id !== editingId),
            [...participants, "boss"],
            dateKey,
            duration,
            workStart,
            workEnd,
          )
        : null,
    [conflicts, meetings, participants, dateKey, duration, workStart, workEnd, editingId],
  );

  return { conflicts, suggested, duration };
}

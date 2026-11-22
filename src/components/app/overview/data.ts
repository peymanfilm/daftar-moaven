// محاسبات خالص داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم).
// هر سازنده فقط ورودی‌های صریح می‌گیرد؛ memo و وابستگی‌های دستی آن در
// OverviewScreen با همان آرایه‌های قبلی می‌مانند (preserve-manual-memoization).

import { addDaysKey, diffDaysKeys } from "@/lib/jalali";
import { minutesToDeadline } from "@/lib/deadlines";
import {
  ASSIGNMENT_STATUS_LABEL,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  isPrayerMeeting,
  type Assignment,
  type AssignmentStatus,
  type DocType,
  type Meeting,
  type Person } from "@/lib/types";
import { C, CATS, MAX_EVENT_ROWS, STATUSES, dayLabelFor } from "./constants";

/** یک ردیف نمایشی رویداد — سرگروه روز یا خود رویداد */
export type EventListRow = { kind: "day"; key: string; label: string } | { kind: "event"; m: Meeting };
export type TypeDistRow = { key: DocType; label: string; count: number };
export type StatusDistRow = { key: AssignmentStatus; label: string; count: number };
export type ImportanceRow = { key: string; label: string; count: number; color: string };
export type PerfRow = {
  id: string;
  name: string;
  color: string;
  photo?: string;
  active: number;
  overdue: number;
  archived: number;
  onTime: number;
  onTimeRate: number | null;
};

/** ===== رویدادهای ۷ روز آینده ===== */
export function buildUpcomingMeetings(meetings: Meeting[], todayKey: string): Meeting[] {
  return meetings
    .filter(
      (m) =>
        m.dateKey >= todayKey &&
        m.dateKey <= addDaysKey(todayKey, 7) &&
        m.status !== "cancelled" &&
        !isPrayerMeeting(m),
    )
    .sort((a, b) => (a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1));
}

// گروه‌بندی روزانه — حداکثر ۳ روز نخست
export function buildEventGroups(upcomingMeetings: Meeting[]): { key: string; items: Meeting[] }[] {
  const groups: { key: string; items: Meeting[] }[] = [];
  for (const m of upcomingMeetings) {
    const last = groups[groups.length - 1];
    if (last && last.key === m.dateKey) {
      last.items.push(m);
    } else if (groups.length < 3) {
      groups.push({ key: m.dateKey, items: [m] });
    } else {
      break;
    }
  }
  return groups;
}

// ردیف‌های نمایشی — سقف ۶ ردیف رویداد؛ اگر بیشتر شد، «مشاهدهٔ همه» ظاهر می‌شود
export function buildEventRows(
  eventGroups: { key: string; items: Meeting[] }[],
  todayKey: string,
): { eventRows: EventListRow[]; shownEvents: number } {
  const rows: ({ kind: "day"; key: string; label: string } | { kind: "event"; m: Meeting })[] = [];
  let shown = 0;
  for (const g of eventGroups) {
    if (shown >= MAX_EVENT_ROWS) break;
    rows.push({ kind: "day", key: g.key, label: dayLabelFor(g.key, todayKey) });
    for (const m of g.items) {
      if (shown >= MAX_EVENT_ROWS) break;
      rows.push({ kind: "event", m });
      shown += 1;
    }
  }
  return { eventRows: rows, shownEvents: shown };
}

// ===== توزیع‌ها (تب تکالیف) =====
export function buildByType(live: Assignment[]): TypeDistRow[] {
  return CATS.map((c) => ({
    key: c,
    label: DOC_TYPE_LABEL[c],
    count: live.filter((a) => a.docType === c).length,
  }));
}

export function buildByStatus(assignments: Assignment[]): StatusDistRow[] {
  return STATUSES.map((s) => ({
    key: s,
    label: ASSIGNMENT_STATUS_LABEL[s],
    count: assignments.filter((a) => a.status === s).length,
  }));
}

export function buildByImportance(assignments: Assignment[]): ImportanceRow[] {
  return [
    { key: "normal", label: IMPORTANCE_LABEL.normal, count: assignments.filter((a) => a.importance === "normal").length, color: C.muted },
    { key: "urgent", label: IMPORTANCE_LABEL.urgent, count: assignments.filter((a) => a.importance === "urgent").length, color: C.warn },
    { key: "critical", label: IMPORTANCE_LABEL.critical, count: assignments.filter((a) => a.importance === "critical").length, color: C.danger },
  ];
}

// ===== عملکرد مجریان (تب عملکرد) — تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود =====
export function buildPerf(assignments: Assignment[], people: Person[], now: Date): PerfRow[] {
  const map = new Map<string, { active: number; overdue: number; archived: number; onTime: number }>();
  for (const a of assignments) {
    for (const id of new Set(a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId])) {
      const row = map.get(id) ?? { active: 0, overdue: 0, archived: 0, onTime: 0 };
      if (a.status === "archived") {
        row.archived += 1;
        if ((a.delayDays ?? 0) <= 0) row.onTime += 1;
      } else {
        row.active += 1;
        if (a.status === "active" && minutesToDeadline(a, now) < 0) row.overdue += 1;
      }
      map.set(id, row);
    }
  }
  return [...map.entries()]
    .map(([id, s]) => {
      const p = people.find((x) => x.id === id);
      return {
        id,
        name: p?.name ?? id,
        color: p?.color ?? "#64748b",
        photo: p?.photo,
        ...s,
        onTimeRate: s.archived > 0 ? Math.round((s.onTime / s.archived) * 100) : null,
      };
    })
    .filter((r) => r.active > 0 || r.archived > 0)
    .sort((x, y) => y.active - x.active || y.overdue - x.overdue);
}

// نرخ تحقق کل — از تکالیف خاتمه‌یافته
export function buildOnTimeOverall(assignments: Assignment[]): number | null {
  const closed = assignments.filter((a) => a.status === "archived");
  if (closed.length === 0) return null;
  const onTime = closed.filter((a) => (a.delayDays ?? 0) <= 0).length;
  return Math.round((onTime / closed.length) * 100);
}

// ===== میانگین زمان رسیدگی =====
export function buildAvgDays(assignments: Assignment[]): number | null {
  const closed = assignments.filter((a) => a.status === "archived" && a.closedDateKey);
  if (closed.length === 0) return null;
  const sum = closed.reduce(
    (acc, a) => acc + Math.max(diffDaysKeys(a.closedDateKey!, a.regDateKey), 0),
    0,
  );
  return Math.round((sum / closed.length) * 10) / 10;
}

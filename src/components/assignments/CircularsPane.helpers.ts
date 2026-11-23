"use client";

// گزارش‌های محاسباتی پنجرهٔ «ابلاغیه‌ها» — اقدام مخاطبان، ارسال‌کننده و روند هفتگی
// (جابه‌جایی‌شده از CircularsPane.tsx — فقط-جابه‌جایی، بدون تغییر رفتار)

import { useMemo } from "react";
import { type Assignment, type Person } from "@/lib/types";
import { circularStatusOf } from "@/lib/assignment-query";
import { diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";

/** گزارش اقدام مخاطبان، تفکیک ارسال‌کننده و روند ۶ هفته‌ای — از فهرست فیلترشده */
export function useCircularsReports(
  list: Assignment[],
  people: Person[],
  now: Date,
  todayKey: string,
) {
  // گزارش اقدام مخاطبان — از فهرست فیلترشده
  const actionByPerson = useMemo(() => {
    const map = new Map<string, { id: string; name: string; total: number; done: number }>();
    for (const a of list) {
      for (const r of a.circular?.recipients ?? []) {
        if (r.isInternal === false) continue;
        const cur = map.get(r.personId) ?? {
          id: r.personId,
          name: people.find((p) => p.id === r.personId)?.name ?? r.name ?? r.personId,
          total: 0,
          done: 0,
        };
        cur.total += 1;
        if (r.actionStatus === "done") cur.done += 1;
        map.set(r.personId, cur);
      }
    }
    return [...map.values()].sort((x, y) => y.total - x.total);
  }, [list, people]);

  const bySender = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()].map(([id, count]) => ({ id, count })).sort((x, y) => y.count - x.count);
  }, [list]);

  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; completed: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7;
      const regs = list.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      const completed = list.filter((a) => {
        const st = circularStatusOf(a, now);
        if (st !== "completed") return false;
        const d = diffDaysKeys(a.circular?.completionDateKey ?? a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, completed });
    }
    return weeks;
  }, [list, now, todayKey]);

  const maxTrend = Math.max(1, ...trend.flatMap((t) => [t.regs, t.completed]));
  const maxSender = Math.max(1, ...bySender.map((b) => b.count));

  return { actionByPerson, bySender, trend, maxTrend, maxSender };
}

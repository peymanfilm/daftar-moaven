// محاسبات مشتق‌شدهٔ تقویم (پنجرهٔ هفته، گروه‌بندی روزها، خلاصهٔ هفته) — از CalendarTab
// به‌صورت مکانیکی جدا شده‌اند (فقط جابجایی کد). useMemoها و وابستگی‌هایشان در
// CalendarTab با همان ترتیب قبلی می‌مانند.

import { addDaysKey, jalaliDow, keyToDate, parseJKey, J_MONTHS } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import type { Meeting } from "@/lib/types";

/** آغاز هفتهٔ روز داده‌شده — همان عبارت قبلیِ todayWeekStart */
export function weekStartOf(todayKey: string): string {
  return addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey)));
}

/** کلیدهای هفت روز هفته از آغاز هفته */
export function weekDayKeysOf(weekStartKey: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i));
}

/** رویدادهای یک روز — مرتب بر اساس ساعت شروع */
export function meetingsOfDay(scoped: Meeting[], selectedDate: string): Meeting[] {
  return scoped.filter((m) => m.dateKey === selectedDate).sort((a, b) => a.start - b.start);
}

/** گروه‌بندی رویدادهای هفته بر اساس روز — هر روز مرتب بر اساس ساعت شروع */
export function groupMeetingsByDay(scoped: Meeting[], weekDayKeys: string[]): Record<string, Meeting[]> {
  const map: Record<string, Meeting[]> = {};
  for (const k of weekDayKeys) map[k] = [];
  for (const m of scoped) {
    if (map[m.dateKey]) map[m.dateKey].push(m);
  }
  for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
  return map;
}

/** برچسب بازهٔ هفته — همان عبارت قبلیِ weekLabel */
export function formatWeekLabel(weekDayKeys: string[]): string {
  const a = parseJKey(weekDayKeys[0]);
  const b = parseJKey(weekDayKeys[6]);
  return `${toFa(a.jd)} ${J_MONTHS[a.jm - 1]} تا ${toFa(b.jd)} ${J_MONTHS[b.jm - 1]} ${toFa(b.jy)}`;
}

/** خلاصهٔ هفته — تعداد کل، امروز، در حال برگزاری، پرکارترین روز */
export function summarizeWeek(
  weekByDay: Record<string, Meeting[]>,
  weekDayKeys: string[],
  todayKey: string,
  nowMin: number,
) {
  let total = 0;
  let busiestKey = "";
  let busiestCount = 0;
  let ongoing = 0;
  for (const k of weekDayKeys) {
    const list = weekByDay[k] ?? [];
    total += list.length;
    if (list.length > busiestCount) {
      busiestCount = list.length;
      busiestKey = k;
    }
    if (k === todayKey) {
      ongoing += list.filter((m) => m.start <= nowMin && nowMin < m.end).length;
    }
  }
  const todayCount = (weekByDay[todayKey] ?? []).length;
  return { total, busiestKey, busiestCount, todayCount, ongoing };
}

/** مجموع دقیقه‌های رویدادهای روز */
export function sumDayMinutes(dayMeetings: Meeting[]): number {
  return dayMeetings.reduce((sum, m) => sum + Math.max(0, m.end - m.start), 0);
}

/** نخستین رویداد جاری/آیندهٔ روز جاری — برای نشانگر «اکنون» */
export function nextMeetingOf(dayMeetings: Meeting[], isToday: boolean, nowMin: number): Meeting | null {
  return dayMeetings.find((m) => isToday && m.end > nowMin) ?? null;
}

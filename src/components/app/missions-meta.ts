// متادیتا و کمک‌تابع‌های وضعیت ماموریت — استخراج‌شده به‌صورت مکانیکی از MissionsScreen.
import { diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { type Mission, type MissionStatusKey } from "@/lib/types";

/** وضعیت ماموریت نسبت به امروز */
export function missionStatus(m: Mission, todayKey: string): MissionStatusKey {
  if (m.closed) return "closed";
  if (m.endDateKey < todayKey) return "past";
  if (m.startDateKey <= todayKey) return "ongoing";
  return "upcoming";
}

export const STATUS_TONE: Record<MissionStatusKey, { bg: string; fg: string }> = {
  ongoing: { bg: "color-mix(in srgb, var(--success) 14%, transparent)", fg: "var(--success)" },
  upcoming: { bg: "color-mix(in srgb, var(--primary) 12%, transparent)", fg: "var(--primary)" },
  past: { bg: "var(--ccard2)", fg: "var(--muted)" },
  closed: { bg: "var(--ccard2)", fg: "var(--muted)" },
};

/** برچسب شمارش نسبت به امروز: «۲ روز مانده» / «روز دوم ماموریت» */
export function countdownLabel(m: Mission, todayKey: string): string | null {
  const st = missionStatus(m, todayKey);
  if (st === "upcoming") {
    const d = diffDaysKeys(m.startDateKey, todayKey);
    return d === 1 ? "فردا شروع می‌شود" : `شروع تا ${toFa(d)} روز دیگر`;
  }
  if (st === "ongoing") {
    const d = diffDaysKeys(todayKey, m.startDateKey) + 1;
    return `روز ${toFa(d)} ماموریت`;
  }
  return null;
}

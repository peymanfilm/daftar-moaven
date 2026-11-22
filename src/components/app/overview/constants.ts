// ثابت‌ها و کمک‌تابع‌های داشبورد موبایل — از OverviewScreen جدا شده (طرح تقسیم، ردیف ۹)
import { diffDaysKeys, fmtJDate } from "@/lib/jalali";
import type { AssignmentStatus, DocType } from "@/lib/types";
export const CATS: DocType[] = ["note", "council", "memo", "verbal"];
export const STATUSES: AssignmentStatus[] = ["active", "awaiting_ext", "awaiting_closure", "archived"];

/** پالت معنایی توکن‌محور — رنگ‌ها فقط از متغیرهای تم می‌آیند */
export const C = {
  primary: "var(--primary)",
  indigo: "var(--indigo)",
  cyan: "var(--cyan)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  muted: "var(--muted)",
} as const;

/** لایهٔ تُنال تخت: رنگ متن + پس‌زمینهٔ نرمِ هم‌خانواده (بدون hex و سایه) */
export function tonal(color: string): { color: string; background: string } {
  return { color, background: `color-mix(in srgb, ${color} 14%, transparent)` };
}


export const INSIGHT_TAKE = 5;
/** آستانهٔ رکود — روز */
export const STALE_DAYS = 14;
export const DAY_MS = 86400000;

/** یک ردیف گزارش مدیریتی موبایل */
export type ReportRowData = { id: string; title: string; meta: string; chip: { text: string; tone: string } | null };

/** حداکثر ردیف رویداد در داشبورد — مابقی با «مشاهدهٔ همه» به صفحهٔ رویدادها می‌رود */
export const MAX_EVENT_ROWS = 6;

/** برچسب گروه روزانه: امروز / فردا / «شنبه ۱۲ آبان» */
export function dayLabelFor(key: string, todayKey: string): string {
  const d = diffDaysKeys(key, todayKey);
  if (d <= 0) return "امروز";
  if (d === 1) return "فردا";
  return fmtJDate(key, { withYear: false, withWeekday: true });
}


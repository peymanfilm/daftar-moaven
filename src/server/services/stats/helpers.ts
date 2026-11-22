// توابع خالص و ثابت‌های محاسبات آمار — قابل تست واحد (طرح تقسیم، ردیف ۱۷)
import { addDaysKey } from "@/lib/jalali";
import { dateUTCToKey } from "../../date";
import type { CycleHealth } from "./types";

export const DUE_SOON_DAYS = 3;
/** عمق روند داشبورد — هشت هفتهٔ اخیر */
export const TREND_WEEKS = 8;
/** سقف فید فعالیت‌ها */
export const ACTIVITY_TAKE = 15;
/** آستانهٔ رکود — تکلیف فعال با بیش از این تعداد روز بی‌به‌روزرسانی */
export const STALE_DAYS = 14;
/** سقف ردیف هر گزارش مدیریتی */
export const INSIGHT_TAKE = 5;
/** پنجرهٔ سلامت چرخه — رویدادهای این روزهای اخیر */
export const CYCLE_WINDOW_DAYS = 90;
/** رخدادهای مؤثر در سلامت چرخهٔ اختتام/تمدید */
export const CYCLE_ACTIONS = ["submit_closure", "approve_closure", "reject_closure", "terminate", "approve_ext", "reject_ext"] as const;

/** فاصلهٔ دو تاریخ UTC به روز (to - from) */
export function daysBetweenUTC(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/** برچسب مجری ردیف گزارش — «نام» یا «نام و N نفر دیگر» بر پایهٔ تعداد مجریان */
export function executorLabelOf(mainName: string | null, executorCount: number): string {
  const base = mainName ?? "—";
  return executorCount > 1 ? `${base} و ${executorCount - 1} نفر دیگر` : base;
}

/** سلامت چرخه از شمارش رخدادها — ورودی: نقشهٔ action → count در پنجرهٔ ۹۰ روزه */
export function cycleHealthOf(counts: Map<string, number>): CycleHealth {
  const submitted = counts.get("submit_closure") ?? 0;
  const approved = (counts.get("approve_closure") ?? 0) + (counts.get("terminate") ?? 0);
  const rejected = counts.get("reject_closure") ?? 0;
  return {
    closureSubmitted: submitted,
    closureApproved: approved,
    closureRejected: rejected,
    closureDefectRate: submitted > 0 ? Math.round((rejected / submitted) * 100) : null,
    extApproved: counts.get("approve_ext") ?? 0,
    extRejected: counts.get("reject_ext") ?? 0,
  };
}

/** پنجره‌های هفتگی روند — هر بازهٔ ۷ روزهٔ بسته، آخرین آن امروز است */
export function trendWindows(today: string): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (let w = TREND_WEEKS - 1; w >= 0; w--) {
    const to = addDaysKey(today, -7 * w);
    out.push({ from: addDaysKey(to, -6), to });
  }
  return out;
}

/** شمارش ردیف‌ها در پنجره‌های هفتگی بر پایهٔ کلید شمسی استخراج‌شده از تاریخ میلادی */
export function bucketIntoWindows(
  windows: { from: string; to: string }[],
  dates: (Date | null)[],
): number[] {
  const counts = windows.map(() => 0);
  for (const d of dates) {
    const key = dateUTCToKey(d);
    if (!key) continue;
    const idx = windows.findIndex((w) => key >= w.from && key <= w.to);
    if (idx >= 0) counts[idx] += 1;
  }
  return counts;
}

/** نرخ تحقق به‌موقع یک مجری — تا بایگانی‌شده نداشته باشد null */
export function onTimeRateOf(onTime: number, archived: number): number | null {
  return archived > 0 ? Math.round((onTime / archived) * 100) : null;
}

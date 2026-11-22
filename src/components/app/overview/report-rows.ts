// سازنده‌های ردیف‌های «گزارش‌های مدیریتی» (تب گزارش‌ها) — از OverviewScreen جدا شده (طرح تقسیم).
// همه از دادهٔ محلی همگام‌شده می‌سازند؛ memo و وابستگی‌های دستی در OverviewScreen می‌مانند.

import { addDaysKey, diffDaysKeys } from "@/lib/jalali";
import { minutesToDeadline } from "@/lib/deadlines";
import { toFa } from "@/lib/format";
import { ASSIGNMENT_STATUS_LABEL, type Assignment } from "@/lib/types";
import { C, DAY_MS, INSIGHT_TAKE, ReportRowData, STALE_DAYS } from "./constants";

type MoreOf = (a: Assignment) => string;

// درخواست‌های معلق — قدیمی‌ترین نخست؛ سن درخواست از آخرین به‌روزرسانی
export function buildPendingExtRows(live: Assignment[], andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.status === "awaiting_ext")
    .sort((x, y) => x.updatedAt - y.updatedAt)
    .slice(0, INSIGHT_TAKE)
    .map((a) => ({
      id: a.id,
      title: a.title,
      meta: `${andMoreOf(a)} · در انتظار تصمیم معاون`,
      chip: null,
    }));
}

export function buildPendingClosureRows(live: Assignment[], andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.status === "awaiting_closure")
    .sort((x, y) => x.updatedAt - y.updatedAt)
    .slice(0, INSIGHT_TAKE)
    .map((a) => ({
      id: a.id,
      title: a.title,
      meta: `${andMoreOf(a)} · در انتظار تصمیم دبیرخانه`,
      chip: null,
    }));
}

// تکالیف راکد — فعال با بیش از ۱۴ روز بی‌به‌روزرسانی، کهنه‌ترین نخست
export function buildStaleRows(live: Assignment[], nowMs: number, andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.status === "active" && nowMs - a.updatedAt > STALE_DAYS * DAY_MS)
    .sort((x, y) => x.updatedAt - y.updatedAt)
    .slice(0, INSIGHT_TAKE)
    .map((a) => ({
      id: a.id,
      title: a.title,
      meta: `${andMoreOf(a)}${a.lastAction ? ` · آخرین اقدام: ${a.lastAction}` : ""}`,
      chip: { text: `${toFa(Math.floor((nowMs - a.updatedAt) / DAY_MS))} روز رکود`, tone: C.warn },
    }));
}

// بیشترین تأخیرها — فعال با مهلت گذشته، بزرگ‌ترین تأخیر نخست
export function buildTopOverdueRows(live: Assignment[], now: Date, andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.status === "active")
    .map((a) => ({ a, min: minutesToDeadline(a, now) }))
    .filter((x) => x.min < 0)
    .sort((x, y) => x.min - y.min)
    .slice(0, INSIGHT_TAKE)
    .map(({ a, min }) => ({
      id: a.id,
      title: a.title,
      meta: andMoreOf(a),
      chip: { text: `${toFa(Math.max(1, Math.ceil(-min / 1440)))} روز تأخیر`, tone: C.danger },
    }));
}

// بحرانی در جریان — اهمیت «آنی و حائز اهمیت»، نزدیک‌ترین مهلت نخست
export function buildCriticalRows(live: Assignment[], now: Date, andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.importance === "critical")
    .map((a) => ({ a, min: minutesToDeadline(a, now) }))
    .sort((x, y) => x.min - y.min)
    .slice(0, INSIGHT_TAKE)
    .map(({ a, min }) => {
      const chip =
        min < 0
          ? { text: `${toFa(Math.max(1, Math.ceil(-min / 1440)))} روز گذشته`, tone: C.danger }
          : min < 1440
            ? { text: "مهلت امروز", tone: C.warn }
            : { text: `${toFa(Math.ceil(min / 1440))} روز مانده`, tone: min <= 2 * 1440 ? C.warn : C.success };
      return {
        id: a.id,
        title: a.title,
        meta: `${andMoreOf(a)} · ${ASSIGNMENT_STATUS_LABEL[a.status]}`,
        chip,
      };
    });
}

// پیگیری‌های هفتهٔ جاری — تعیین‌شده برای ۷ روز آینده
export function buildFollowUpRows(live: Assignment[], todayKey: string, andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.followUpDateKey && a.followUpDateKey >= todayKey && a.followUpDateKey <= addDaysKey(todayKey, 7))
    .sort((x, y) => (x.followUpDateKey! < y.followUpDateKey! ? -1 : 1))
    .slice(0, INSIGHT_TAKE)
    .map((a) => {
      const d = diffDaysKeys(a.followUpDateKey!, todayKey);
      return {
        id: a.id,
        title: a.title,
        meta: `${andMoreOf(a)}${a.followUpLabel ? ` · ${a.followUpLabel}` : ""}`,
        chip: { text: d === 0 ? "امروز" : `${toFa(d)} روز دیگر`, tone: d === 0 ? C.warn : C.cyan },
      };
    });
}

// بیشترین تذکر پیامکی — کاندیدای مداخله
export function buildTopReminderRows(live: Assignment[], andMoreOf: MoreOf): ReportRowData[] {
  return live
    .filter((a) => a.remindersSent > 0)
    .sort((x, y) => y.remindersSent - x.remindersSent)
    .slice(0, INSIGHT_TAKE)
    .map((a) => ({
      id: a.id,
      title: a.title,
      meta: `${andMoreOf(a)} · آخرین اقدام: ${a.lastAction || "—"}`,
      chip: { text: `${toFa(a.remindersSent)} تذکر`, tone: C.warn },
    }));
}

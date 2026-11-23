// مسیر aggregate محاسبات داشبورد آمار — برای دامنهٔ دفتر (رئیس/مسئول دفتر)؛ همهٔ شمارش‌ها در دیتابیس
// تفکیک‌شده از dashboard.ts (فقط جابه‌جایی، بدون تغییر منطق)؛ مسیر سبکِ ردیفی در dashboard.inmemory.ts
import { assignmentVisibility, meetingVisibility, isOffice, type Viewer } from "../../scope";
import { todayKey, keyToDateUTC } from "../../date";
import {
 bucketIntoWindows,
 CYCLE_WINDOW_DAYS,
 DUE_SOON_DAYS,
 STALE_DAYS,
 trendWindows,
} from "./helpers";
import type {
 ActivityItem,
 AdminStats,
 AssignmentStats,
 DocTypeStat,
 MeetingStats,
 WeekTrendPoint,
} from "./types";
import { getStatsInMemoryScope } from "./dashboard.inmemory";
import {
 buildDashboardInsights,
 fetchDashboardAggregates,
 fetchSmsReminderStats,
 fetchUserWorkload,
} from "./dashboard.aggregate.helpers";
export async function getAdminStats(viewer?: Viewer): Promise<AdminStats> {
  // دامنهٔ دیدِ دفتر (رئیس/مسئول دفتر) = کل سامانه بدون شرط OR → مسیر aggregate
  // سنگین‌ترین حالت است. برای سایر نقش‌ها شرط دید ۴شاخهٔ OR است؛ گذاشتن آن در
  // ۱۲ aggregate یعنی ۱۲ بار subquery سنگین — آن‌جا مسیر سبکِ ردیفی (بازدید
  // یک‌بارهٔ دامنهٔ کوچک خودِ کاربر) سریع‌تر است. خروجی هر دو مسیر یکسان است.
  if (viewer && !isOffice(viewer.userRole)) return getStatsInMemoryScope(viewer);
  return getStatsAggregated(viewer);
}

/** مسیر aggregate برای دامنهٔ دفتر — همهٔ شمارش‌ها در دیتابیس */
async function getStatsAggregated(viewer?: Viewer): Promise<AdminStats> {
  const today = todayKey();
  const todayDate = keyToDateUTC(today);
  const dueSoonDate = new Date(todayDate);
  dueSoonDate.setUTCDate(dueSoonDate.getUTCDate() + DUE_SOON_DAYS);

  const visWhere = viewer ? assignmentVisibility(viewer) : {};
  const meetingVisWhere = viewer ? meetingVisibility(viewer) : {};
  const windows = trendWindows(today);
  const trendFrom = keyToDateUTC(windows[0].from);

  // پارامترهای گزارش‌های مدیریتی
  const nowTs = new Date();
  const staleCutoff = new Date(nowTs.getTime() - STALE_DAYS * 86400000);
  const cycleCutoff = new Date(nowTs.getTime() - CYCLE_WINDOW_DAYS * 86400000);
  const weekEndDate = new Date(todayDate);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);

  const rows = await fetchDashboardAggregates({
    visWhere, meetingVisWhere, todayDate, dueSoonDate, trendFrom, staleCutoff, cycleCutoff, weekEndDate,
  });
  const [
    pairCounts, overdueCount, dueSoonCount, onTimeAgg, delayAgg, scheduledCount, todayMeetingCount, upcomingCount, typeGroups,
    docTypePairs, trendRegs, trendClosures, , , activityRows,
  ] = rows;

  const statusCount = new Map<string, number>();
  const importanceCount: Record<string, number> = { normal: 0, urgent: 0, critical: 0 };
  let total = 0;
  for (const row of pairCounts) {
    total += row._count._all;
    // هر ردیف یک زوج (status, importance) است — شمارش وضعیت باید روی اهمیت‌ها جمع شود
    statusCount.set(row.status, (statusCount.get(row.status) ?? 0) + row._count._all);
    importanceCount[row.importance] = (importanceCount[row.importance] ?? 0) + row._count._all;
  }

  // گروه‌بندی روند هفتگی در حافظه — ورودی فقط دو ستون تاریخ است
  const trendCreatedCounts = bucketIntoWindows(windows, trendRegs.map((r) => r.regDate));
  const trendClosedCounts = bucketIntoWindows(windows, trendClosures.map((r) => r.closedDate));

  const closedOnTime = onTimeAgg._count._all;
  const closedWithDelay = delayAgg._count.delayDays ?? 0;
  const closedTotal = closedOnTime + closedWithDelay;
  const delaySum = delayAgg._sum.delayDays ?? 0;
  const delayCount = closedWithDelay;

  const a = {
    total,
    active: statusCount.get("active") ?? 0,
    awaitingExt: statusCount.get("awaiting_ext") ?? 0,
    awaitingClosure: statusCount.get("awaiting_closure") ?? 0,
    archived: statusCount.get("archived") ?? 0,
    overdue: overdueCount,
    dueSoon: dueSoonCount,
    byImportance: {
      normal: importanceCount.normal ?? 0,
      urgent: importanceCount.urgent ?? 0,
      critical: importanceCount.critical ?? 0,
    },
    onTimeRate: closedTotal > 0 ? Math.round((closedOnTime / closedTotal) * 100) : 0,
    avgDelayDays: delayCount > 0 ? Math.round((delaySum / delayCount) * 10) / 10 : 0,
  } satisfies AssignmentStats;

  const mTotal = typeGroups.reduce((s, g) => s + g._count._all, 0);
  const m = {
    total: mTotal,
    scheduled: scheduledCount,
    // در نسخهٔ JS قبلی هر وضعیتِ غیر از scheduled در «لغوشده» جمع می‌شد — حفظ همان معنا
    cancelled: mTotal - scheduledCount,
    upcoming: upcomingCount,
    today: todayMeetingCount,
    byType: typeGroups
      .map((g) => ({ type: g.type, count: g._count._all }))
      .sort((x, y) => y.count - x.count || (x.type < y.type ? -1 : 1)),
  } satisfies MeetingStats;

  const workload = await fetchUserWorkload({ rows, visWhere, todayDate });

  // ---- روند هفتگی، توزیع نوع سند و فعالیت‌های اخیر ----
  const trend: WeekTrendPoint[] = windows.map((w, i) => ({
    from: w.from,
    to: w.to,
    created: trendCreatedCounts[i],
    closed: trendClosedCounts[i],
  }));

  const docTypeStats = new Map<string, DocTypeStat>();
  for (const g of docTypePairs) {
    const row = docTypeStats.get(g.docType) ?? { docType: g.docType, total: 0, active: 0 };
    row.total += g._count._all;
    if (g.status === "active") row.active += g._count._all;
    docTypeStats.set(g.docType, row);
  }
  const byDocType = [...docTypeStats.values()].sort((x, y) => y.total - x.total);

  const activity: ActivityItem[] = activityRows.map((e) => ({
    id: e.id,
    at: e.at.getTime(),
    action: e.action,
    detail: e.detail,
    assignmentTitle: e.assignment?.title ?? "—",
    actorName: e.actor?.name ?? null,
  }));

  const insights = buildDashboardInsights({ rows, nowTs, todayDate });

  const reminders = await fetchSmsReminderStats({ viewer, todayDate });

  return {
    assignments: a,
    meetings: m,
    workload,
    trend,
    byDocType,
    activity,
    insights,
    reminders,
    generatedAt: Date.now(),
    todayKey: today,
  };
}

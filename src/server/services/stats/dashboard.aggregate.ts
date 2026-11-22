// مسیر aggregate محاسبات داشبورد آمار — برای دامنهٔ دفتر (رئیس/مسئول دفتر)؛ همهٔ شمارش‌ها در دیتابیس
// تفکیک‌شده از dashboard.ts (فقط جابه‌جایی، بدون تغییر منطق)؛ مسیر سبکِ ردیفی در dashboard.inmemory.ts
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { toFa } from "@/lib/format";
import { assignmentVisibility, meetingVisibility, isOffice, type Viewer } from "../../scope";
import { canUser } from "../../access";
import { todayKey, keyToDateUTC } from "../../date";
import {
 ACTIVITY_TAKE,
 bucketIntoWindows,
 CYCLE_ACTIONS,
 CYCLE_WINDOW_DAYS,
 daysBetweenUTC,
 DUE_SOON_DAYS,
 executorLabelOf,
 cycleHealthOf,
 INSIGHT_TAKE,
 onTimeRateOf,
 STALE_DAYS,
 trendWindows,
} from "./helpers";
import type {
 ActivityItem,
 AdminStats,
 AssignmentStats,
 DashboardInsights,
 DocTypeStat,
 MeetingStats,
 ReminderStats,
 UserLoad,
 WeekTrendPoint,
} from "./types";
import { getStatsInMemoryScope } from "./dashboard.inmemory";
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

  // همهٔ شمارش‌ها با aggregate دیتابیس انجام می‌شود — به‌جای واکشی همهٔ ردیف‌های
  // تکلیف/جلسه و جمع زدن در حافظه؛ خروجی با نسخهٔ قبلی «برابری محتوایی پس از نرمال‌سازی» (مرتب‌سازی بر اساس id و حذف فیلد فرّار generatedAt) تایید شد — نه برابری بایت‌به‌بایت خام.
  const [
    pairCounts, overdueCount, dueSoonCount, onTimeAgg, delayAgg, scheduledCount, todayMeetingCount, upcomingCount, typeGroups,
    docTypePairs, trendRegs, trendClosures, execOnTime, soloOnTime, activityRows,
    pendingExtRows, pendingClosureRows, staleRows, topOverdueRows, criticalRows, followUpRows, topReminderRows, cycleGroups,
  ] = await Promise.all([
      prisma.assignment.groupBy({ by: ["status", "importance"], where: visWhere, _count: { _all: true } }),
      prisma.assignment.count({
        where: { AND: [visWhere, { status: { not: "archived" } }, { deadlineDate: { lt: todayDate } }] },
      }),
      prisma.assignment.count({
        where: { AND: [visWhere, { status: { not: "archived" } }, { deadlineDate: { gte: todayDate, lte: dueSoonDate } }] },
      }),
      // بسته‌شدهٔ به‌موقع = بایگانی‌شده با تأخیر صفر یا نامشخص (رفتار JS قبلی: (delayDays ?? 0) > 0)
      prisma.assignment.aggregate({
        where: { AND: [visWhere, { status: "archived" }, { OR: [{ delayDays: { lte: 0 } }, { delayDays: null }] }] },
        _count: { _all: true },
      }),
      prisma.assignment.aggregate({
        where: { AND: [visWhere, { status: "archived" }, { delayDays: { gt: 0 } }] },
        _count: { delayDays: true },
        _sum: { delayDays: true },
      }),
      prisma.meeting.count({ where: { AND: [meetingVisWhere, { status: "scheduled" }] } }),
      prisma.meeting.count({ where: { AND: [meetingVisWhere, { date: todayDate }] } }),
      prisma.meeting.count({ where: { AND: [meetingVisWhere, { status: "scheduled" }, { date: { gt: todayDate } }] } }),
      prisma.meeting.groupBy({ by: ["type"], where: meetingVisWhere, _count: { _all: true } }),
      // توزیع نوع سند — کل و فعالِ هر دسته
      prisma.assignment.groupBy({ by: ["docType", "status"], where: visWhere, _count: { _all: true } }),
      // روند هفتگی — فقط دو ستون تاریخ واکشی می‌شود (سبک؛ گروه‌بندی در حافظه)
      prisma.assignment.findMany({
        where: { AND: [visWhere, { regDate: { gte: trendFrom } }] },
        select: { regDate: true },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: "archived" }, { closedDate: { gte: trendFrom } }] },
        select: { closedDate: true },
      }),
      // نرخ تحقق به‌موقع هر مجری — بایگانی‌شدهٔ بدون تأخیر
      prisma.assignmentExecutor.groupBy({
        by: ["userId"],
        where: {
          assignment: {
            AND: [visWhere, { status: "archived" }, { OR: [{ delayDays: { lte: 0 } }, { delayDays: null }] }],
          },
        },
        _count: { _all: true },
      }),
      prisma.assignment.groupBy({
        by: ["mainDgId"],
        where: { AND: [visWhere, { status: "archived" }, { OR: [{ delayDays: { lte: 0 } }, { delayDays: null }] }, { executors: { none: {} } }] },
        _count: { _all: true },
      }),
      // فید فعالیت‌های اخیر — آخرین رخدادهای چرخهٔ تکالیفِ در دید
      prisma.assignmentEvent.findMany({
        where: { assignment: visWhere },
        orderBy: { at: "desc" },
        take: ACTIVITY_TAKE,
        select: {
          id: true,
          at: true,
          action: true,
          detail: true,
          assignment: { select: { title: true } },
          actor: { select: { name: true } },
        },
      }),
      // ---- گزارش‌های مدیریتی استخراجی (هر فهرست ۵ ردیف اولویت‌دار) ----
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: "awaiting_ext" }] },
        orderBy: { updatedAt: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, updatedAt: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: "awaiting_closure" }] },
        orderBy: { updatedAt: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, updatedAt: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      // راکد — فعال با بیش از ۱۴ روز بی‌به‌روزرسانی، کهنه‌ترین نخست
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: "active" }, { updatedAt: { lt: staleCutoff } }] },
        orderBy: { updatedAt: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, updatedAt: true, lastAction: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: "active" }, { deadlineDate: { lt: todayDate } }] },
        orderBy: { deadlineDate: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, deadlineDate: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: { not: "archived" } }, { importance: "critical" }] },
        orderBy: { deadlineDate: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, deadlineDate: true, status: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: { not: "archived" } }, { followUpDate: { gte: todayDate, lte: weekEndDate } }] },
        orderBy: { followUpDate: "asc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, followUpDate: true, followUpLabel: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      prisma.assignment.findMany({
        where: { AND: [visWhere, { status: { not: "archived" } }, { remindersSent: { gt: 0 } }] },
        orderBy: { remindersSent: "desc" },
        take: INSIGHT_TAKE,
        select: { id: true, title: true, remindersSent: true, mainDg: { select: { name: true } }, executors: { select: { userId: true } } },
      }),
      // سلامت چرخه — شمارش رخدادهای اختتام/تمدید در پنجرهٔ ۹۰ روزه
      prisma.assignmentEvent.groupBy({
        by: ["action"],
        where: { AND: [{ assignment: visWhere }, { action: { in: [...CYCLE_ACTIONS] } }, { at: { gte: cycleCutoff } }] },
        _count: { _all: true },
      }),
    ]);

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

  // بار کاری هر کاربر: تکالیفِ مجری‌دار به‌ازای هر مجری + fallback تکالیفِ بدون
  // مجریِ رابطه‌ای (مجری نخست ستونی). ترتیب ردیف‌ها مثل قبل از ترتیب کاربران
  // (userRole, name) پیروی می‌کند تا ترتیبِ برابرها هم پایدار بماند.
  const activeWhere: Prisma.AssignmentWhereInput = { AND: [visWhere, { status: { not: "archived" } }] };
  const overdueWhere: Prisma.AssignmentWhereInput = {
    AND: [visWhere, { status: { not: "archived" } }, { deadlineDate: { lt: todayDate } }],
  };
  const archivedWhere: Prisma.AssignmentWhereInput = { AND: [visWhere, { status: "archived" }] };
  const [execActive, execOverdue, execArchived, soloActive, soloOverdue, soloArchived, users] = await Promise.all([
    prisma.assignmentExecutor.groupBy({ by: ["userId"], where: { assignment: activeWhere }, _count: { _all: true } }),
    prisma.assignmentExecutor.groupBy({ by: ["userId"], where: { assignment: overdueWhere }, _count: { _all: true } }),
    prisma.assignmentExecutor.groupBy({ by: ["userId"], where: { assignment: archivedWhere }, _count: { _all: true } }),
    prisma.assignment.groupBy({ by: ["mainDgId"], where: { AND: [activeWhere, { executors: { none: {} } }] }, _count: { _all: true } }),
    prisma.assignment.groupBy({ by: ["mainDgId"], where: { AND: [overdueWhere, { executors: { none: {} } }] }, _count: { _all: true } }),
    prisma.assignment.groupBy({ by: ["mainDgId"], where: { AND: [archivedWhere, { executors: { none: {} } }] }, _count: { _all: true } }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, roleTitle: true },
      orderBy: [{ userRole: "asc" }, { name: "asc" }],
    }),
  ]);

  const byUser = new Map<string, UserLoad>();
  for (const u of users) {
    byUser.set(u.id, { userId: u.id, name: u.name, roleTitle: u.roleTitle, active: 0, overdue: 0, archived: 0, onTime: null });
  }
  const addCounts = (
    groups: Array<{ userId?: string; mainDgId?: string | null; _count: { _all: number } }>,
    kind: "active" | "overdue" | "archived",
  ) => {
    for (const g of groups) {
      const uid = g.userId ?? g.mainDgId;
      if (!uid) continue;
      const row = byUser.get(uid);
      if (!row) continue;
      row[kind] += g._count._all;
    }
  };
  addCounts(execActive, "active");
  addCounts(execOverdue, "overdue");
  addCounts(execArchived, "archived");
  addCounts(soloActive, "active");
  addCounts(soloOverdue, "overdue");
  addCounts(soloArchived, "archived");

  // نرخ تحقق به‌موقع هر مجری — جمع هر دو مسیر (رابطه‌ای + fallback ستونی)
  const onTimeByUser = new Map<string, number>();
  for (const g of [...execOnTime, ...soloOnTime] as Array<{ userId?: string; mainDgId?: string | null; _count: { _all: number } }>) {
    const uid = g.userId ?? g.mainDgId;
    if (!uid) continue;
    onTimeByUser.set(uid, (onTimeByUser.get(uid) ?? 0) + g._count._all);
  }

  const workload = [...byUser.values()]
    .filter((r) => r.active > 0 || r.archived > 0)
    .map((r) => ({ ...r, onTime: onTimeRateOf(onTimeByUser.get(r.userId) ?? 0, r.archived) }))
    .sort((x, y) => y.active - x.active || y.overdue - x.overdue);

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

  // ---- گزارش‌های مدیریتی استخراجی ----
  const CRIT_META: Record<string, string> = {
    active: "در حال اقدام",
    awaiting_ext: "در انتظار تمدید",
    awaiting_closure: "در انتظار اختتام",
  };
  const cycleCountMap = new Map<string, number>();
  for (const g of cycleGroups) cycleCountMap.set(g.action, g._count._all);

  const insights: DashboardInsights = {
    pendingExt: pendingExtRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: daysBetweenUTC(r.updatedAt, nowTs),
      meta: "در انتظار تصمیم معاون",
    })),
    pendingClosure: pendingClosureRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: daysBetweenUTC(r.updatedAt, nowTs),
      meta: "در انتظار تصمیم دبیرخانه",
    })),
    stale: staleRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: daysBetweenUTC(r.updatedAt, nowTs),
      meta: r.lastAction ? `آخرین اقدام: ${r.lastAction}` : "بدون اقدام ثبت‌شده",
    })),
    topOverdue: topOverdueRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: daysBetweenUTC(r.deadlineDate, todayDate),
    })),
    criticalActive: criticalRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: daysBetweenUTC(todayDate, r.deadlineDate),
      meta: CRIT_META[r.status] ?? "در جریان",
    })),
    followUpsWeek: followUpRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: r.followUpDate ? daysBetweenUTC(todayDate, r.followUpDate) : null,
      meta: r.followUpLabel ?? "پیگیری تعیین‌شده",
    })),
    topReminders: topReminderRows.map((r) => ({
      id: r.id,
      title: r.title,
      executor: executorLabelOf(r.mainDg?.name ?? null, Math.max(r.executors.length, 1)),
      days: null,
      meta: `${toFa(r.remindersSent)} تذکر پیامکی`,
    })),
    cycle: cycleHealthOf(cycleCountMap),
  };

  // وضعیت یادآوری‌های پیامکی — فقط ابزار دفتر (مجوز settings.manage)؛ برای بقیه null
  let reminders: ReminderStats | null = null;
  if (viewer && (await canUser(viewer, "settings.manage"))) {
    const [pending, sentToday, failed] = await Promise.all([
      prisma.smsReminder.count({ where: { status: "pending" } }),
      prisma.smsReminder.count({ where: { status: "sent", sentAt: { gte: todayDate } } }),
      prisma.smsReminder.count({ where: { status: "failed" } }),
    ]);
    reminders = { pending, sentToday, failed };
  }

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

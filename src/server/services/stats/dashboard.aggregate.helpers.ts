// توابع کمکی مسیر aggregate محاسبات داشبورد آمار — جدا شده از dashboard.aggregate.ts
// (فقط جابه‌جایی، بدون تغییر منطق): دستهٔ اول کوئری‌ها، بار کاری کاربران، نگاشت
// گزارش‌های مدیریتی و وضعیت یادآوری‌های پیامکی. صادرکنندهٔ اصلی همچنان
// dashboard.aggregate.ts است (getAdminStats).
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { toFa } from "@/lib/format";
import { canUser } from "../../access";
import type { Viewer } from "../../scope";
import {
 ACTIVITY_TAKE,
 CYCLE_ACTIONS,
 daysBetweenUTC,
 executorLabelOf,
 cycleHealthOf,
 INSIGHT_TAKE,
 onTimeRateOf,
} from "./helpers";
import type { DashboardInsights, ReminderStats, UserLoad } from "./types";

/** همهٔ شمارش‌ها با aggregate دیتابیس انجام می‌شود — به‌جای واکشی همهٔ ردیف‌های
 * تکلیف/جلسه و جمع زدن در حافظه؛ خروجی با نسخهٔ قبلی «برابری محتوایی پس از نرمال‌سازی»
 * (مرتب‌سازی بر اساس id و حذف فیلد فرّار generatedAt) تایید شد — نه برابری بایت‌به‌بایت خام. */
export async function fetchDashboardAggregates(args: {
  visWhere: Prisma.AssignmentWhereInput;
  meetingVisWhere: Prisma.MeetingWhereInput;
  todayDate: Date;
  dueSoonDate: Date;
  trendFrom: Date;
  staleCutoff: Date;
  cycleCutoff: Date;
  weekEndDate: Date;
}) {
  const { visWhere, meetingVisWhere, todayDate, dueSoonDate, trendFrom, staleCutoff, cycleCutoff, weekEndDate } = args;
  return await Promise.all([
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
}

/** نوع ردیف‌های دستهٔ اول کوئری‌ها — برای نگاشت‌های بعدی (execOnTime/soloOnTime/ردیف گزارش‌ها) */
export type DashboardAggregateRows = Awaited<ReturnType<typeof fetchDashboardAggregates>>;

/** بار کاری هر کاربر: تکالیفِ مجری‌دار به‌ازای هر مجری + fallback تکالیفِ بدون
 * مجریِ رابطه‌ای (مجری نخست ستونی). ترتیب ردیف‌ها مثل قبل از ترتیب کاربران
 * (userRole, name) پیروی می‌کند تا ترتیبِ برابرها هم پایدار بماند. */
export async function fetchUserWorkload(args: {
  rows: DashboardAggregateRows;
  visWhere: Prisma.AssignmentWhereInput;
  todayDate: Date;
}): Promise<UserLoad[]> {
  const { visWhere, todayDate } = args;
  const execOnTime = args.rows[12];
  const soloOnTime = args.rows[13];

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
  return workload;
}

/** گزارش‌های مدیریتی استخراجی — نگاشت ردیف‌های دستهٔ اول به DashboardInsights
 * (کد منتقل‌شده از بدنهٔ getStatsAggregated) */
export function buildDashboardInsights(args: {
  rows: DashboardAggregateRows;
  nowTs: Date;
  todayDate: Date;
}): DashboardInsights {
  const { nowTs, todayDate } = args;
  const pendingExtRows = args.rows[15];
  const pendingClosureRows = args.rows[16];
  const staleRows = args.rows[17];
  const topOverdueRows = args.rows[18];
  const criticalRows = args.rows[19];
  const followUpRows = args.rows[20];
  const topReminderRows = args.rows[21];
  const cycleGroups = args.rows[22];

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
  return insights;
}

/** وضعیت یادآوری‌های پیامکی — فقط ابزار دفتر (مجوز settings.manage)؛ برای بقیه null */
export async function fetchSmsReminderStats(args: {
  viewer?: Viewer;
  todayDate: Date;
}): Promise<ReminderStats | null> {
  const { viewer, todayDate } = args;
  let reminders: ReminderStats | null = null;
  if (viewer && (await canUser(viewer, "settings.manage"))) {
    const [pending, sentToday, failed] = await Promise.all([
      prisma.smsReminder.count({ where: { status: "pending" } }),
      prisma.smsReminder.count({ where: { status: "sent", sentAt: { gte: todayDate } } }),
      prisma.smsReminder.count({ where: { status: "failed" } }),
    ]);
    reminders = { pending, sentToday, failed };
  }
  return reminders;
}

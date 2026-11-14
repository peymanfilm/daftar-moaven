// منطق دامنهٔ «گزارش‌ها و آمار» — تحلیل تحقق تکالیف، تأخیرها و بار کاری
//
// همهٔ محاسبات روی دیتابیس انجام می‌شود (aggregate) تا پنل مدیریت سریع بماند.
// مرجع «تأخیر» = تکلیف فعال با مهلت گذشته (بر پایهٔ dateKey امروز).

import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { addDaysKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { assignmentVisibility, meetingVisibility, isOffice, type Viewer } from "../scope";
import { canRole } from "../access";
import { todayKey } from "../date";
import { keyToDateUTC, dateUTCToKey } from "../date";

export interface AssignmentStats {
  total: number;
  active: number;
  awaitingExt: number;
  awaitingClosure: number;
  archived: number;
  overdue: number;
  dueSoon: number;
  byImportance: { normal: number; urgent: number; critical: number };
  onTimeRate: number;
  avgDelayDays: number;
}

export interface MeetingStats {
  total: number;
  scheduled: number;
  cancelled: number;
  upcoming: number;
  today: number;
  byType: { type: string; count: number }[];
}

export interface UserLoad {
  userId: string;
  name: string;
  roleTitle: string;
  active: number;
  overdue: number;
  archived: number;
  /** نرخ تحقق به‌موقع این مجری (٪) — تا بایگانی‌شده نداشته باشد null */
  onTime: number | null;
}

/** نقطهٔ روند هفتگی — بازهٔ شمسی بسته + شمارش ثبت و خاتمه در همان بازه */
export interface WeekTrendPoint {
  from: string;
  to: string;
  created: number;
  closed: number;
}

/** توزیع نوع سند — کل و فعالِ هر دسته */
export interface DocTypeStat {
  docType: string;
  total: number;
  active: number;
}

/** یک رخداد اخیر چرخهٔ تکلیف — فید «فعالیت‌های اخیر» داشبورد */
export interface ActivityItem {
  id: string;
  at: number;
  action: string;
  detail: string;
  assignmentTitle: string;
  actorName: string | null;
}

/** یک ردیف گزارش مدیریتی — days عدد کلیدی گزارش بر حسب روز (منفی = گذشته) */
export interface InsightRow {
  id: string;
  title: string;
  executor: string;
  days: number | null;
  meta?: string;
}

/** سلامت چرخهٔ اختتام و تمدید — بر پایهٔ رویدادهای پنجرهٔ ۹۰ روزه در دامنهٔ دید */
export interface CycleHealth {
  closureSubmitted: number;
  closureApproved: number;
  closureRejected: number;
  /** نرخ نقص = رد اختتام ÷ ثبت اختتام — تا ثبت اختتامی نباشد null */
  closureDefectRate: number | null;
  extApproved: number;
  extRejected: number;
}

/** گزارش‌های استخراجی داشبورد — هر فهرست حداکثر ۵ ردیف اولویت‌دار */
export interface DashboardInsights {
  /** درخواست‌های تمدید معلق — قدیمی‌ترین نخست (سن درخواست از updatedAt) */
  pendingExt: InsightRow[];
  /** درخواست‌های اختتام معلق — قدیمی‌ترین نخست */
  pendingClosure: InsightRow[];
  /** تکالیف راکد — فعال با بیش از ۱۴ روز بی‌به‌روزرسانی */
  stale: InsightRow[];
  /** بیشترین تأخیرها — فعال، قدیمی‌ترین مهلت نخست (days = روز تأخیر) */
  topOverdue: InsightRow[];
  /** بحرانی در جریان — نزدیک‌ترین مهلت نخست (days = روز تا مهلت، منفی = گذشته) */
  criticalActive: InsightRow[];
  /** پیگیری‌های هفتهٔ جاری — تعیین‌شده برای ۷ روز آینده (days = روز تا پیگیری) */
  followUpsWeek: InsightRow[];
  /** بیشترین تذکر پیامکی — تکالیف فعالی که بیشترین یادآوری را خورده‌اند */
  topReminders: InsightRow[];
  cycle: CycleHealth;
}

/** وضعیت واقعی یادآوری‌های پیامکی — فقط برای نقش‌های دفتر (رئیس/مسئول دفتر) */
export interface ReminderStats {
  pending: number;
  sentToday: number;
  failed: number;
}

export interface AdminStats {
  assignments: AssignmentStats;
  meetings: MeetingStats;
  workload: UserLoad[];
  /** روند هفتگی ثبت/خاتمه — ۸ هفتهٔ اخیر تا امروز */
  trend: WeekTrendPoint[];
  /** توزیع کل/فعال هر نوع سند */
  byDocType: DocTypeStat[];
  /** آخرین رخدادهای چرخهٔ تکالیف در دامنهٔ دید کاربر */
  activity: ActivityItem[];
  /** گزارش‌های مدیریتی استخراجی — معلق‌ها، رکود، تأخیر، بحرانی، پیگیری، تذکر، سلامت چرخه */
  insights: DashboardInsights;
  /** فقط دفتر — برای سایر نقش‌ها null است (دادهٔ خارج از مجوز افشا نمی‌شود) */
  reminders: ReminderStats | null;
  generatedAt: number;
  todayKey: string;
}

/** بازهٔ «نزدیک به مهلت» — ۳ روز آینده */
const DUE_SOON_DAYS = 3;
/** عمق روند داشبورد — هشت هفتهٔ اخیر */
const TREND_WEEKS = 8;
/** سقف فید فعالیت‌ها */
const ACTIVITY_TAKE = 15;
/** آستانهٔ رکود — تکلیف فعال با بیش از این تعداد روز بی‌به‌روزرسانی */
const STALE_DAYS = 14;
/** سقف ردیف هر گزارش مدیریتی */
const INSIGHT_TAKE = 5;
/** پنجرهٔ سلامت چرخه — رویدادهای این روزهای اخیر */
const CYCLE_WINDOW_DAYS = 90;
/** رخدادهای مؤثر در سلامت چرخهٔ اختتام/تمدید */
const CYCLE_ACTIONS = ["submit_closure", "approve_closure", "reject_closure", "terminate", "approve_ext", "reject_ext"] as const;

/** فاصلهٔ دو تاریخ UTC به روز (to - from) */
function daysBetweenUTC(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/** برچسب مجری ردیف گزارش — «نام» یا «نام و N نفر دیگر» بر پایهٔ تعداد مجریان */
function executorLabelOf(mainName: string | null, executorCount: number): string {
  const base = mainName ?? "—";
  return executorCount > 1 ? `${base} و ${executorCount - 1} نفر دیگر` : base;
}

/** سلامت چرخه از شمارش رخدادها — ورودی: نقشهٔ action → count در پنجرهٔ ۹۰ روزه */
function cycleHealthOf(counts: Map<string, number>): CycleHealth {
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
function trendWindows(today: string): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (let w = TREND_WEEKS - 1; w >= 0; w--) {
    const to = addDaysKey(today, -7 * w);
    out.push({ from: addDaysKey(to, -6), to });
  }
  return out;
}

/** شمارش ردیف‌ها در پنجره‌های هفتگی بر پایهٔ کلید شمسی استخراج‌شده از تاریخ میلادی */
function bucketIntoWindows(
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
function onTimeRateOf(onTime: number, archived: number): number | null {
  return archived > 0 ? Math.round((onTime / archived) * 100) : null;
}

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
  if (viewer && (await canRole(viewer.userRole, "settings.manage"))) {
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

/** مسیر سبک برای دامنهٔ کوچکِ نقش‌های غیر-دفتری — واکشی یک‌بارهٔ ردیف‌های در دیدِ کاربر و جمع در حافظه */
async function getStatsInMemoryScope(viewer: Viewer): Promise<AdminStats> {
  const today = todayKey();
  const todayDate = keyToDateUTC(today);
  const dueSoonDate = new Date(todayDate);
  dueSoonDate.setUTCDate(dueSoonDate.getUTCDate() + DUE_SOON_DAYS);

  const windows = trendWindows(today);
  const trendFrom = keyToDateUTC(windows[0].from);

  // پارامترهای گزارش‌های مدیریتی (هم‌تراز با مسیر aggregate)
  const nowTs = new Date();
  const staleCutoff = new Date(nowTs.getTime() - STALE_DAYS * 86400000);
  const cycleCutoff = new Date(nowTs.getTime() - CYCLE_WINDOW_DAYS * 86400000);
  const weekEndDate = new Date(todayDate);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 7);

  const [assignments, meetings, users] = await Promise.all([
    prisma.assignment.findMany({
      where: assignmentVisibility(viewer),
      select: {
        status: true,
        importance: true,
        deadlineDate: true,
        mainDgId: true,
        executors: { select: { userId: true } },
        delayDays: true,
        id: true,
        docType: true,
        regDate: true,
        closedDate: true,
        title: true,
        updatedAt: true,
        lastAction: true,
        followUpDate: true,
        followUpLabel: true,
        remindersSent: true,
      },
    }),
    prisma.meeting.findMany({
      where: meetingVisibility(viewer),
      select: { status: true, type: true, date: true },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, roleTitle: true },
      orderBy: [{ userRole: "asc" }, { name: "asc" }],
    }),
  ]);

  const a = {
    total: assignments.length,
    active: 0,
    awaitingExt: 0,
    awaitingClosure: 0,
    archived: 0,
    overdue: 0,
    dueSoon: 0,
    byImportance: { normal: 0, urgent: 0, critical: 0 },
    onTimeRate: 0,
    avgDelayDays: 0,
  } satisfies AssignmentStats;

  let closedOnTime = 0;
  let closedWithDelay = 0;
  let delaySum = 0;
  let delayCount = 0;

  for (const item of assignments) {
    if (item.status === "active") a.active += 1;
    else if (item.status === "awaiting_ext") a.awaitingExt += 1;
    else if (item.status === "awaiting_closure") a.awaitingClosure += 1;
    else a.archived += 1;

    a.byImportance[item.importance] += 1;

    if (item.status !== "archived") {
      if (item.deadlineDate < todayDate) a.overdue += 1;
      else if (item.deadlineDate <= dueSoonDate) a.dueSoon += 1;
    } else {
      if ((item.delayDays ?? 0) > 0) {
        closedWithDelay += 1;
        delaySum += item.delayDays ?? 0;
        delayCount += 1;
      } else {
        closedOnTime += 1;
      }
    }
  }

  const closedTotal = closedOnTime + closedWithDelay;
  a.onTimeRate = closedTotal > 0 ? Math.round((closedOnTime / closedTotal) * 100) : 0;
  a.avgDelayDays = delayCount > 0 ? Math.round((delaySum / delayCount) * 10) / 10 : 0;

  const m = {
    total: meetings.length,
    scheduled: 0,
    cancelled: 0,
    upcoming: 0,
    today: 0,
    byType: [] as { type: string; count: number }[],
  } satisfies MeetingStats;

  const typeCount = new Map<string, number>();
  for (const meeting of meetings) {
    if (meeting.status === "scheduled") m.scheduled += 1;
    else m.cancelled += 1;
    if (meeting.date.getTime() === todayDate.getTime()) m.today += 1;
    if (meeting.date > todayDate && meeting.status === "scheduled") m.upcoming += 1;
    typeCount.set(meeting.type, (typeCount.get(meeting.type) ?? 0) + 1);
  }
  m.byType = [...typeCount.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((x, y) => y.count - x.count);

  // گروه‌بندی روند هفتگی — از همین ردیف‌ها (تاریخ ثبت و تاریخ خاتمهٔ بایگانی‌شده‌ها)
  const trendCreatedCounts = bucketIntoWindows(windows, assignments.map((r) => r.regDate));
  const trendClosedCounts = bucketIntoWindows(
    windows,
    assignments.map((r) => (r.status === "archived" ? r.closedDate : null)),
  );

  // بار کاری هر کاربر بر پایهٔ تکالیفِ «مجری» — تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود
  const byUser = new Map<string, UserLoad>();
  for (const u of users) {
    byUser.set(u.id, { userId: u.id, name: u.name, roleTitle: u.roleTitle, active: 0, overdue: 0, archived: 0, onTime: null });
  }
  // شمارش جداگانهٔ «بسته‌شدهٔ به‌موقع» هر مجری — مبنای نرخ تحقق
  const onTimeByUser = new Map<string, number>();
  for (const item of assignments) {
    // fallback ستون قدیمی mainDgId — برای ردیف‌هایی که هنوز مجری رابطه‌ای ندارند
    const executorIds = item.executors.length > 0 ? item.executors.map((e) => e.userId) : [item.mainDgId];
    const closedOnTime = item.status === "archived" && (item.delayDays ?? 0) <= 0;
    for (const eid of new Set(executorIds)) {
      const row = byUser.get(eid);
      if (!row) continue;
      if (item.status === "archived") {
        row.archived += 1;
        if (closedOnTime) onTimeByUser.set(eid, (onTimeByUser.get(eid) ?? 0) + 1);
      } else {
        row.active += 1;
        if (item.deadlineDate < todayDate) row.overdue += 1;
      }
    }
  }

  const workload = [...byUser.values()]
    .filter((r) => r.active > 0 || r.archived > 0)
    .map((r) => ({ ...r, onTime: onTimeRateOf(onTimeByUser.get(r.userId) ?? 0, r.archived) }))
    .sort((x, y) => y.active - x.active || y.overdue - x.overdue);

  // ---- روند هفتگی + توزیع نوع سند از همان ردیف‌های واکشی‌شده ----
  const trend: WeekTrendPoint[] = windows.map((w, i) => ({
    from: w.from,
    to: w.to,
    created: trendCreatedCounts[i],
    closed: trendClosedCounts[i],
  }));
  const docTypeStats = new Map<string, DocTypeStat>();
  for (const item of assignments) {
    const row = docTypeStats.get(item.docType) ?? { docType: item.docType, total: 0, active: 0 };
    row.total += 1;
    if (item.status === "active") row.active += 1;
    docTypeStats.set(item.docType, row);
  }
  const byDocType = [...docTypeStats.values()].sort((x, y) => y.total - x.total);

  // ---- گزارش‌های مدیریتی از همین ردیف‌ها (هم‌تراز با مسیر aggregate) ----
  const nameByUser = new Map(users.map((u) => [u.id, u.name] as const));
  const execLabel = (mainDgId: string, executorCount: number) =>
    executorLabelOf(nameByUser.get(mainDgId) ?? null, executorCount);

  const CRIT_META: Record<string, string> = {
    active: "در حال اقدام",
    awaiting_ext: "در انتظار تمدید",
    awaiting_closure: "در انتظار اختتام",
  };

  /** مرتب‌سازی ردیف‌های واجد شرایط با کلید عددی و سقف ۵ ردیف */
  const insightList = (
    pred: (x: (typeof assignments)[number]) => boolean,
    key: (x: (typeof assignments)[number]) => number,
    map: (x: (typeof assignments)[number]) => InsightRow,
  ) => assignments.filter(pred).sort((x, y) => key(x) - key(y)).slice(0, INSIGHT_TAKE).map(map);

  // سلامت چرخه — شمارش رخدادهای اختتام/تمدید در پنجرهٔ ۹۰ روزه برای تکالیفِ در دید
  const cycleRows = await prisma.assignmentEvent.findMany({
    where: {
      AND: [
        { assignmentId: { in: assignments.map((x) => x.id) } },
        { action: { in: [...CYCLE_ACTIONS] } },
        { at: { gte: cycleCutoff } },
      ],
    },
    select: { action: true },
  });
  const cycleCountMap = new Map<string, number>();
  for (const r of cycleRows) cycleCountMap.set(r.action, (cycleCountMap.get(r.action) ?? 0) + 1);

  const insights: DashboardInsights = {
    pendingExt: insightList(
      (x) => x.status === "awaiting_ext",
      (x) => x.updatedAt.getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: daysBetweenUTC(x.updatedAt, nowTs), meta: "در انتظار تصمیم معاون" }),
    ),
    pendingClosure: insightList(
      (x) => x.status === "awaiting_closure",
      (x) => x.updatedAt.getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: daysBetweenUTC(x.updatedAt, nowTs), meta: "در انتظار تصمیم دبیرخانه" }),
    ),
    stale: insightList(
      (x) => x.status === "active" && x.updatedAt < staleCutoff,
      (x) => x.updatedAt.getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: daysBetweenUTC(x.updatedAt, nowTs), meta: x.lastAction ? `آخرین اقدام: ${x.lastAction}` : "بدون اقدام ثبت‌شده" }),
    ),
    topOverdue: insightList(
      (x) => x.status === "active" && x.deadlineDate < todayDate,
      (x) => x.deadlineDate.getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: daysBetweenUTC(x.deadlineDate, todayDate) }),
    ),
    criticalActive: insightList(
      (x) => x.status !== "archived" && x.importance === "critical",
      (x) => x.deadlineDate.getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: daysBetweenUTC(todayDate, x.deadlineDate), meta: CRIT_META[x.status] ?? "در جریان" }),
    ),
    followUpsWeek: insightList(
      (x) => x.status !== "archived" && x.followUpDate !== null && x.followUpDate >= todayDate && x.followUpDate <= weekEndDate,
      (x) => (x.followUpDate ?? todayDate).getTime(),
      (x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: x.followUpDate ? daysBetweenUTC(todayDate, x.followUpDate) : null, meta: x.followUpLabel ?? "پیگیری تعیین‌شده" }),
    ),
    topReminders: assignments
      .filter((x) => x.status !== "archived" && x.remindersSent > 0)
      .sort((x, y) => y.remindersSent - x.remindersSent)
      .slice(0, INSIGHT_TAKE)
      .map((x) => ({ id: x.id, title: x.title, executor: execLabel(x.mainDgId, Math.max(x.executors.length, 1)), days: null, meta: `${toFa(x.remindersSent)} تذکر پیامکی` })),
    cycle: cycleHealthOf(cycleCountMap),
  };

  // فید فعالیت‌ها — آخرین رخدادهای تکالیفِ در دید
  const activityRows = await prisma.assignmentEvent.findMany({
    where: { assignmentId: { in: assignments.map((a) => a.id) } },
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
  });
  const activity: ActivityItem[] = activityRows.map((e) => ({
    id: e.id,
    at: e.at.getTime(),
    action: e.action,
    detail: e.detail,
    assignmentTitle: e.assignment?.title ?? "—",
    actorName: e.actor?.name ?? null,
  }));

  // وضعیت یادآوری‌های پیامکی — فقط ابزار دفتر (مجوز settings.manage)؛ برای بقیه null
  let reminders: ReminderStats | null = null;
  if (await canRole(viewer.userRole, "settings.manage")) {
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

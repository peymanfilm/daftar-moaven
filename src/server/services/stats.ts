// منطق دامنهٔ «گزارش‌ها و آمار» — تحلیل تحقق تکالیف، تأخیرها و بار کاری
//
// همهٔ محاسبات روی دیتابیس انجام می‌شود (aggregate) تا پنل مدیریت سریع بماند.
// مرجع «تأخیر» = تکلیف فعال با مهلت گذشته (بر پایهٔ dateKey امروز).

import { prisma } from "@/lib/db";
import { assignmentVisibility, meetingVisibility, type Viewer } from "../scope";
import { canRole } from "../access";
import { todayKey } from "../date";
import { keyToDateUTC } from "../date";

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
  /** فقط دفتر — برای سایر نقش‌ها null است (دادهٔ خارج از مجوز افشا نمی‌شود) */
  reminders: ReminderStats | null;
  generatedAt: number;
  todayKey: string;
}

/** بازهٔ «نزدیک به مهلت» — ۳ روز آینده */
const DUE_SOON_DAYS = 3;

export async function getAdminStats(viewer?: Viewer): Promise<AdminStats> {
  const today = todayKey();
  const todayDate = keyToDateUTC(today);
  const dueSoonDate = new Date(todayDate);
  dueSoonDate.setUTCDate(dueSoonDate.getUTCDate() + DUE_SOON_DAYS);

  const [assignments, meetings, users] = await Promise.all([
    prisma.assignment.findMany({
      where: viewer ? assignmentVisibility(viewer) : {},
      select: {
        status: true,
        importance: true,
        deadlineDate: true,
        mainDgId: true,
        executors: { select: { userId: true } },
        delayDays: true,
      },
    }),
    prisma.meeting.findMany({
      where: viewer ? meetingVisibility(viewer) : {},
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

  // بار کاری هر کاربر بر پایهٔ تکالیفِ «مجری» — تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود
  const byUser = new Map<string, UserLoad>();
  for (const u of users) {
    byUser.set(u.id, { userId: u.id, name: u.name, roleTitle: u.roleTitle, active: 0, overdue: 0, archived: 0 });
  }
  for (const item of assignments) {
    // fallback ستون قدیمی mainDgId — برای ردیف‌هایی که هنوز مجری رابطه‌ای ندارند
    const executorIds = item.executors.length > 0 ? item.executors.map((e) => e.userId) : [item.mainDgId];
    for (const eid of new Set(executorIds)) {
      const row = byUser.get(eid);
      if (!row) continue;
      if (item.status === "archived") row.archived += 1;
      else {
        row.active += 1;
        if (item.deadlineDate < todayDate) row.overdue += 1;
      }
    }
  }

  const workload = [...byUser.values()]
    .filter((r) => r.active > 0 || r.archived > 0)
    .sort((x, y) => y.active - x.active || y.overdue - x.overdue);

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
    reminders,
    generatedAt: Date.now(),
    todayKey: today,
  };
}

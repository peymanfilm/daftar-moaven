// آمار پنل مدیریت — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiGet } from "../api";

export interface AdminStats {
  assignments: {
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
  };
  meetings: {
    total: number;
    scheduled: number;
    cancelled: number;
    upcoming: number;
    today: number;
    byType: { type: string; count: number }[];
  };
  workload: {
    userId: string;
    name: string;
    roleTitle: string;
    active: number;
    overdue: number;
    archived: number;
    /** نرخ تحقق به‌موقع این مجری (٪) — تا بایگانی‌شده نداشته باشد null */
    onTime: number | null;
  }[];
  /** روند هفتگی ثبت/خاتمه — ۸ هفتهٔ اخیر تا امروز (بازهٔ شمسی بسته) */
  trend: { from: string; to: string; created: number; closed: number }[];
  /** توزیع کل/فعال هر نوع سند */
  byDocType: { docType: string; total: number; active: number }[];
  /** آخرین رخدادهای چرخهٔ تکالیف در دامنهٔ دید کاربر */
  activity: {
    id: string;
    at: number;
    action: string;
    detail: string;
    assignmentTitle: string;
    actorName: string | null;
  }[];
  /** گزارش‌های مدیریتی استخراجی — هر فهرست حداکثر ۵ ردیف اولویت‌دار */
  insights: {
    pendingExt: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    pendingClosure: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    stale: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    topOverdue: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    criticalActive: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    followUpsWeek: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    topReminders: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
    cycle: {
      closureSubmitted: number;
      closureApproved: number;
      closureRejected: number;
      closureDefectRate: number | null;
      extApproved: number;
      extRejected: number;
    };
  };
  /** فقط نقش‌های دفتر — برای سایر کاربران null */
  reminders: {
    pending: number;
    sentToday: number;
    failed: number;
  } | null;
  generatedAt: number;
  todayKey: string;
}

export async function fetchStats(): Promise<AdminStats> {
  return apiGet<AdminStats>("/api/stats");
}


// ---------------- کنترل دسترسی (RBAC داینامیک) ----------------


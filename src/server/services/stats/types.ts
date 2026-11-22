// تایپ‌های خروجی داشبورد آمار — از stats.ts جدا شده (طرح تقسیم، ردیف ۱۷)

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

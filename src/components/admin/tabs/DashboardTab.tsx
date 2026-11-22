"use client";

// تب «داشبورد» — بازطراحی چندتبی (۴ تب متوالی برای خلوت‌ماندن صفحه):
//   ۱) خلاصه — شاخص‌های کلیدی، تصمیم‌های منتظر، وضعیت امروز و بار کاری برترین‌ها
//   ۲) گزارش‌های مدیریتی — کارت‌های گزارش استخراجی از داده: معلق‌ها با سن، رکود،
//      بیشترین تأخیر، بحرانی، پیگیری هفته، تذکرها، سلامت چرخه و ترکیب تکالیف.
//      بر پایهٔ دستورالعمل UI/UX Pro Max (الگوی Data-Dense Dashboard): فهرست‌های
//      وضعیت با نشان شدت به‌جای نمودار تزئینی — «تشخیص فوری وضعیت + فهرست
//      اولویت‌دار»؛ هیچ نموداری در این صفحه نیست.
//   ۳) عملکرد واحدها — جدول کامل بار کاری با نرخ تحقق به‌موقع + خروجی CSV
//   ۴) فعالیت‌های اخیر — فید رخدادهای چرخهٔ تکالیف در دامنهٔ دید کاربر
//
// فقط شاخص و گزارش؛ کارهای روزانه و میان‌برها در «صفحه اصلی» هستند تا محتوای
// دو صفحه یکسان نباشد. هر سنجه کلیک‌پذیر است و به فهرست مرتبط می‌رود.

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BellRing, CalendarClock, Gavel, Hourglass } from "lucide-react";
import { toast } from "sonner";
import { fetchStats, type AdminStats } from "@/lib/admin-api";
import { fetchMeetingsRange } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import type { AdminTabKey } from "../AdminShell";
import { addDaysKey, dateToKey } from "@/lib/jalali";
import type { Meeting } from "@/lib/types";
import { PERF_PAGE_SIZE } from "./DashboardTabMeta";
import type { DashTab, PerfSortKey } from "./DashboardTabMeta";
import { DashboardTabActivity } from "./DashboardTabActivity";
import { DashboardTabHeader } from "./DashboardTabHeader";
import { DashboardTabPerformance } from "./DashboardTabPerformance";
import { DashboardTabReports } from "./DashboardTabReports";
import { DashboardTabSummary } from "./DashboardTabSummary";
import { DashboardTabToday } from "./DashboardTabToday";

// کش سشن داشبورد (module-level) — بازگشت به تب، بلافاصله با دادهٔ پیشین رندر می‌شود
// و در پس‌زمینه تازه‌سازی می‌شود (الگوی stale-while-revalidate از اسکیل UI/UX Pro Max).
// فقط خواندنی است، پس کش کهنهٔ حداکثر ۲ دقیقه‌ای بی‌خطر است.
const DASH_CACHE_TTL = 120_000;
let dashCache: { stats: AdminStats; meetings: Meeting[]; at: number } | null = null;

export function DashboardTab({ onNavigate }: { onNavigate: (t: AdminTabKey) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [tab, setTab] = useState<DashTab>("summary");
  const [now, setNow] = useState(() => Date.now());
  // مرتب‌سازی جدول عملکرد
  const [perfSort, setPerfSort] = useState<PerfSortKey>("active");
  const [perfPage, setPerfPage] = useState(1);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        // داشبورد فقط «وضعیت امروز» را نشان می‌دهد — واکشی بازهٔ سه‌روزه (پوشش مرز نیمه‌شب
        // بین کلاینت و سرور) به‌جای کل فهرست رویدادها؛ سنگین‌ترین هزینهٔ پیشین همین بود
        const day = dateToKey(new Date());
        const [st, ms] = await Promise.all([fetchStats(), fetchMeetingsRange(addDaysKey(day, -1), addDaysKey(day, 1))]);
        if (!alive) return;
        dashCache = { stats: st, meetings: ms, at: Date.now() };
        setStats(st);
        setMeetings(ms);
      } catch (error) {
        if (alive) toast.error(errorMessage(error));
      }
    };
    // کش تازه → رندر فوری؛ سپس تازه‌سازی بی‌صدا در پس‌زمینه
    // (snapshot کش در callback صف می‌شود — فراخوانی همگام setState در بدنهٔ effect مجاز نیست)
    if (dashCache && Date.now() - dashCache.at < DASH_CACHE_TTL) {
      const fresh = dashCache;
      queueMicrotask(() => {
        setStats(fresh.stats);
        setMeetings(fresh.meetings);
      });
    }
    void load();
    return () => {
      alive = false;
    };
  }, []);

  // تیک هر ۳۰ ثانیه — برای نشانگر «در جریان» و زمان نسبی فعالیت‌ها
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const awaiting = stats
    ? stats.assignments.awaitingExt + stats.assignments.awaitingClosure
    : undefined;

  const todayKey = stats?.todayKey ?? dateToKey(new Date());
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();

  // برنامهٔ امروز — تنظیم‌شده و انجام‌شده، مرتب بر اساس ساعت شروع
  const todayMeetings = useMemo(() => {
    const list = meetings.filter(
      (m) => m.dateKey === todayKey && m.status !== "cancelled",
    );
    return list.sort((a, b) => a.start - b.start);
  }, [meetings, todayKey]);

  const ongoingCount = todayMeetings.filter(
    (m) => m.status === "scheduled" && m.start <= nowMin && nowMin < m.end,
  ).length;

  // تصمیم‌های منتظر — تکالیفی که نوبت معاون/دفتر است
  const decisions = useMemo(() => {
    if (!stats) return [];
    const out: { label: string; value: number; hint: string; tab: AdminTabKey; icon: React.ElementType; tone: string }[] = [];
    if (stats.assignments.awaitingExt > 0)
      out.push({
        label: "درخواست تمدید",
        value: stats.assignments.awaitingExt,
        hint: "نوبت تصمیم معاون",
        tab: "assignments",
        icon: Hourglass,
        tone: "var(--warn)",
      });
    if (stats.assignments.awaitingClosure > 0)
      out.push({
        label: "درخواست اختتام",
        value: stats.assignments.awaitingClosure,
        hint: "نوبت تصمیم دبیرخانه",
        tab: "assignments",
        icon: Gavel,
        tone: "var(--primary)",
      });
    if (stats.assignments.overdue > 0)
      out.push({
        label: "تأخیردار",
        value: stats.assignments.overdue,
        hint: "از مهلت گذشته",
        tab: "followups",
        icon: AlertTriangle,
        tone: "var(--danger)",
      });
    if (stats.assignments.dueSoon > 0)
      out.push({
        label: "نزدیک مهلت",
        value: stats.assignments.dueSoon,
        hint: "در ۳ روز آینده",
        tab: "assignments",
        icon: CalendarClock,
        tone: "var(--success)",
      });
    // یادآوری‌های پیامکی — فقط نقش‌های دفتر (سرور برای بقیه null برمی‌گرداند)
    if (stats.reminders && stats.reminders.pending + stats.reminders.failed > 0)
      out.push({
        label: stats.reminders.failed > 0 ? "یادآوری ناموفق" : "یادآوری در صف ارسال",
        value: stats.reminders.failed > 0 ? stats.reminders.failed : stats.reminders.pending,
        hint: stats.reminders.failed > 0 ? "نیازمند بررسی" : "پیش از رویداد ارسال می‌شود",
        tab: "meetings",
        icon: BellRing,
        tone: stats.reminders.failed > 0 ? "var(--danger)" : "var(--cyan)",
      });
    return out;
  }, [stats]);

  // بار کاری مدیران — پنج نفر با بیشترین تکلیف فعال
  const topWorkload = useMemo(() => {
    if (!stats) return [];
    return [...stats.workload]
      .filter((w) => w.active > 0)
      .sort((a, b) => b.active - a.active)
      .slice(0, 5);
  }, [stats]);
  const maxWorkload = topWorkload[0]?.active ?? 1;

  // جدول عملکرد — مرتب‌شده بر اساس کلید انتخابی
  const perfRows = useMemo(() => {
    if (!stats) return [];
    const rows = [...stats.workload];
    rows.sort((a, b) => {
      if (perfSort === "onTime") return (b.onTime ?? -1) - (a.onTime ?? -1) || b.active - a.active;
      return b[perfSort] - a[perfSort];
    });
    return rows;
  }, [stats, perfSort]);
  const perfPaged = perfRows.slice((perfPage - 1) * PERF_PAGE_SIZE, perfPage * PERF_PAGE_SIZE);
  const maxPerfLoad = Math.max(1, ...perfRows.map((r) => r.active + r.archived));

  /** خروجی CSV از جدول عملکرد — تحلیل در اکسل */
  const exportWorkload = () => {
    if (!stats) return;
    const header = ["مدیرکل", "عنوان", "فعال", "تأخیردار", "بایگانی", "نرخ تحقق به‌موقع"];
    const lines = stats.workload.map((r) => [r.name, r.roleTitle, r.active, r.overdue, r.archived, r.onTime === null ? "" : `${r.onTime}%`]);
    const csv = [header, ...lines].map((row) => row.join(",")).join("\n");
    // BOM برای نمایش صحیح فارسی در Excel
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workload-${stats.todayKey}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV دانلود شد");
  };

  if (!stats) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-[14px] font-bold text-cmuted">در حال دریافت شاخص‌های داشبورد...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <DashboardTabHeader
        stats={stats}
        todayKey={todayKey}
        tab={tab}
        setTab={setTab}
        onNavigate={onNavigate}
      />

      {/* ================= ۱) خلاصه ================= */}
      {tab === "summary" && (
        <div className="space-y-4">
          <DashboardTabSummary
            stats={stats}
            awaiting={awaiting}
            decisions={decisions}
            onNavigate={onNavigate}
          />
          <DashboardTabToday
            todayMeetings={todayMeetings}
            ongoingCount={ongoingCount}
            nowMin={nowMin}
            topWorkload={topWorkload}
            maxWorkload={maxWorkload}
            setTab={setTab}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* ================= ۲) گزارش‌های مدیریتی ================= */}
      {tab === "reports" && (
        <DashboardTabReports stats={stats} setTab={setTab} onNavigate={onNavigate} />
      )}

      {/* ================= ۳) عملکرد واحدها ================= */}
      {tab === "performance" && (
        <DashboardTabPerformance
          stats={stats}
          perfRows={perfRows}
          perfPaged={perfPaged}
          perfSort={perfSort}
          setPerfSort={setPerfSort}
          perfPage={perfPage}
          setPerfPage={setPerfPage}
          maxPerfLoad={maxPerfLoad}
          exportWorkload={exportWorkload}
        />
      )}

      {/* ================= ۴) فعالیت‌های اخیر ================= */}
      {tab === "activity" && <DashboardTabActivity stats={stats} now={now} />}
    </div>
  );
}

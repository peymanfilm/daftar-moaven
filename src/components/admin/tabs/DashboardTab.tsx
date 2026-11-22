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
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  BellRing,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Download,
  Flame,
  Gavel,
  Hourglass,
  Link2,
  MapPin,
  PauseCircle,
  RotateCcw,
  TrendingUp,
  UserCheck,
  Users,
  Workflow,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fetchStats, type AdminStats } from "@/lib/admin-api";
import { fetchMeetingsRange } from "@/lib/endpoints";
import { errorMessage } from "@/lib/api";
import { AdminButton, AdminCard, AdminPagination, AdminSelect, SectionTitle, StatTile, TableWrap, Td, Th } from "../ui";
import type { AdminTabKey } from "../AdminShell";
import { toFa, fmtTime } from "@/lib/format";
import { addDaysKey, fmtJDateLong, dateToKey, fmtJDate } from "@/lib/jalali";
import { meetingTone } from "@/lib/constants";
import { DOC_TYPE_LABEL, meetingBadgeLabel, type Meeting } from "@/lib/types";

type DashTab = "summary" | "reports" | "performance" | "activity";

const DASH_TABS: { key: DashTab; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "reports", label: "گزارش‌های مدیریتی" },
  { key: "performance", label: "عملکرد واحدها" },
  { key: "activity", label: "فعالیت‌های اخیر" },
];

/** برچسب فارسی رخدادهای چرخهٔ تکلیف — هم‌خانواده با AssignmentAction */
const ACTION_LABEL: Record<string, string> = {
  created: "ثبت و ابلاغ",
  progress: "ثبت پیشرفت",
  request_ext: "درخواست تمدید",
  approve_ext: "تایید تمدید",
  reject_ext: "رد درخواست تمدید",
  submit_closure: "اعلام پایان کار",
  approve_closure: "تایید و بایگانی",
  reject_closure: "رد اختتام",
  terminate: "خاتمهٔ مستقیم",
  reopen: "بازگشایی تکلیف",
  reminder: "تذکر ارسال شد",
  mission_link: "تغییر پیوند ماموریت",
  reassign: "ارجاع مجدد",
};

const ACTION_ICON: Record<string, React.ElementType> = {
  created: ClipboardList,
  progress: TrendingUp,
  request_ext: Hourglass,
  approve_ext: CheckCircle2,
  reject_ext: XCircle,
  submit_closure: Gavel,
  approve_closure: Archive,
  reject_closure: XCircle,
  terminate: Archive,
  reopen: RotateCcw,
  reminder: BellRing,
  mission_link: Link2,
  reassign: UserCheck,
};

/** رنگ معنایی هر رخداد برای آیکن تُنال */
const ACTION_TONE: Record<string, string> = {
  created: "var(--primary)",
  progress: "var(--success)",
  request_ext: "var(--warn)",
  approve_ext: "var(--success)",
  reject_ext: "var(--danger)",
  submit_closure: "var(--cyan)",
  approve_closure: "var(--success)",
  reject_closure: "var(--danger)",
  terminate: "var(--warn)",
  reopen: "var(--warn)",
  reminder: "var(--danger)",
  mission_link: "var(--indigo)",
  reassign: "var(--cyan)",
};

/** زمان نسبی کوتاه برای فید فعالیت‌ها */
function timeAgo(ms: number, nowMs: number): string {
  const s = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (s < 60) return "همین حالا";
  const m = Math.floor(s / 60);
  if (m < 60) return `${toFa(m)} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${toFa(d)} روز پیش`;
  return fmtJDate(new Date(ms).toISOString().slice(0, 10));
}

type PerfSortKey = "active" | "overdue" | "archived" | "onTime";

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
  const PERF_PAGE_SIZE = 10;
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
      {/* سرصفحهٔ ثابت — عنوان + تاریخ + نوار تب‌های متوالی */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[17px] font-black text-ctext">داشبورد مدیریتی</h1>
            <p className="num mt-0.5 text-[12.5px] font-bold text-cmuted">
              {fmtJDateLong(todayKey)} — شاخص‌ها در {new Date(stats.generatedAt).toLocaleTimeString("fa-IR")} به‌روز شد
            </p>
          </div>
          <AdminButton tone="ghost" onClick={() => onNavigate("home")}>
            <Users size={13} />
            صفحه اصلی
            <ChevronLeft size={13} />
          </AdminButton>
        </div>
        {/* نوار تب‌ها — همان زبان بصری دسته‌های تکالیف */}
        <div className="mt-3 flex flex-wrap gap-2 border-t border-cborder pt-3" role="tablist" aria-label="بخش‌های داشبورد">
          {DASH_TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={
                "cursor-pointer rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-colors " +
                (tab === t.key
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================= ۱) خلاصه ================= */}
      {tab === "summary" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="تکالیف فعال"
              value={stats.assignments.active}
              hint={`${toFa(awaiting ?? 0)} در انتظار تصمیم`}
              icon={<ClipboardList size={16} />}
              tone="primary"
              onClick={() => onNavigate("assignments")}
            />
            <StatTile
              label="تأخیردار"
              value={stats.assignments.overdue}
              hint={`${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت`}
              icon={<AlertTriangle size={16} />}
              tone="danger"
              onClick={() => onNavigate("followups")}
            />
            <StatTile
              label="رویدادها پیش‌رو"
              value={stats.meetings.upcoming}
              hint={`${toFa(stats.meetings.today)} رویداد امروز`}
              icon={<CalendarDays size={16} />}
              tone="info"
              onClick={() => onNavigate("meetings")}
            />
            <StatTile
              label="بایگانی‌شده"
              value={stats.assignments.archived}
              hint={`${toFa(stats.assignments.total)} تکلیف ثبت‌شده`}
              icon={<Archive size={16} />}
              tone="success"
              onClick={() => onNavigate("assignments")}
            />
          </div>

          {/* تصمیم‌های منتظر — فقط وقتی چیزی نوبت ماست نمایش داده می‌شود */}
          {decisions.length > 0 && (
            <section>
              <SectionTitle
                title="تصمیم‌های منتظر"
                subtitle="مواردی که نوبت اقدام شماست — با کلیک به فهرست مرتبط بروید"
              />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {decisions.map((d) => {
                  const Icon = d.icon;
                  return (
                    <button
                      key={d.label}
                      type="button"
                      onClick={() => onNavigate(d.tab)}
                      className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3 text-right transition-colors hover:border-cprimary/50"
                      aria-label={`${d.label}: ${toFa(d.value)} مورد — ${d.hint}`}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{ background: `color-mix(in srgb, ${d.tone} 12%, transparent)`, color: d.tone }}
                        aria-hidden
                      >
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="num block text-[22px] font-black leading-tight" style={{ color: d.tone }}>
                          {toFa(d.value)}
                        </span>
                        <span className="block truncate text-[12.5px] font-bold text-ctext">
                          {d.label}
                          <span className="mr-1 font-semibold text-cmuted"> — {d.hint}</span>
                        </span>
                      </span>
                      <ArrowUpRight
                        size={15}
                        className="shrink-0 text-cmuted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* وضعیت امروز — برنامهٔ رویدادهای امروز + بار کاری مدیران */}
          <div className="grid gap-4 lg:grid-cols-2">
            <AdminCard>
              <div className="p-4">
                <SectionTitle
                  title="وضعیت امروز"
                  subtitle={
                    todayMeetings.length > 0
                      ? `${toFa(todayMeetings.length)} رویداد امروز${ongoingCount > 0 ? ` — ${toFa(ongoingCount)} در جریان` : ""}`
                      : "امروز رویدادی ثبت نشده است"
                  }
                  action={
                    <AdminButton tone="ghost" onClick={() => onNavigate("meetings")}>
                      همه
                      <ChevronLeft size={13} />
                    </AdminButton>
                  }
                />
                {todayMeetings.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
                    تقویم امروز خالی است — روزی بدون رویداد
                  </p>
                ) : (
                  <ul className="slim-scroll max-h-64 space-y-2 overflow-y-auto" aria-label="برنامهٔ امروز">
                    {todayMeetings.slice(0, 8).map((m) => {
                      // رنگ نوع از منبع یگانهٔ tone — چیپ ملایم (بدون زمینهٔ توپر متن‌سفید)
                      const t = meetingTone(m.type);
                      const ongoing = m.status === "scheduled" && m.start <= nowMin && nowMin < m.end;
                      const done = m.status === "done";
                      const progress =
                        ongoing && m.end > m.start ? Math.min(100, Math.max(0, ((nowMin - m.start) / (m.end - m.start)) * 100)) : 0;
                      return (
                        <li key={m.id}>
                          <button
                            type="button"
                            onClick={() => onNavigate("meetings")}
                            className={
                              "relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 " +
                              (done ? "opacity-70" : "")
                            }
                          >
                            <span className="num ltr w-11 shrink-0 text-[13.5px] font-extrabold text-ctext">
                              {fmtTime(m.start)}
                            </span>
                            <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate text-[14px] font-bold text-ctext">{m.title}</span>
                                {ongoing && (
                                  <span
                                    className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-black"
                                    style={{
                                      background: "color-mix(in srgb, var(--success) 14%, transparent)",
                                      color: "var(--success)",
                                    }}
                                  >
                                    <span
                                      className="pulse-dot h-1.5 w-1.5 shrink-0 rounded-full"
                                      style={{ background: "var(--success)" }}
                                      aria-hidden
                                    />
                                    در جریان
                                  </span>
                                )}
                                {done && <CheckCircle2 size={13} className="shrink-0 text-csuccess" aria-hidden />}
                              </span>
                              {m.location && (
                                <span className="mt-0.5 flex items-center gap-1 text-[12px] text-cmuted">
                                  <MapPin size={10} />
                                  {m.location}
                                </span>
                              )}
                            </span>
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold"
                              style={{ background: t.soft, color: t.color }}
                            >
                              {meetingBadgeLabel(m.type)}
                            </span>

                            {/* نوار پیشرفت زندهٔ رویداد در جریان — هم‌راستا با موبایل */}
                            {ongoing && (
                              <div
                                className="absolute inset-x-0 bottom-0 h-[2px]"
                                style={{ background: t.soft }}
                                role="progressbar"
                                aria-valuenow={Math.round(progress)}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label="پیشرفت رویداد"
                              >
                                <div
                                  className="h-full transition-[width] duration-1000"
                                  style={{ width: `${progress}%`, background: t.color }}
                                />
                              </div>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </AdminCard>

            <AdminCard>
              <div className="p-4">
                <SectionTitle
                  title="بار کاری مدیران"
                  subtitle="تکالیف فعال به تفکیک مسئول — پنج نفر نخست"
                  action={
                    <AdminButton tone="ghost" onClick={() => setTab("performance")}>
                      جدول کامل
                      <ChevronLeft size={13} />
                    </AdminButton>
                  }
                />
                {topWorkload.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-cborder px-4 py-6 text-center text-[13px] font-bold text-cmuted">
                    تکلیف فعالی ثبت نشده است
                  </p>
                ) : (
                  <ul className="space-y-2.5" aria-label="بار کاری مدیران">
                    {topWorkload.map((w) => {
                      const pct = Math.round((w.active / maxWorkload) * 100);
                      return (
                        <li key={w.userId} className="flex items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary" aria-hidden>
                            <UserCheck size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13.5px] font-bold text-ctext">{w.name}</span>
                              <span className="num shrink-0 text-[13px] font-extrabold text-cprimary">
                                {toFa(w.active)}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                              <div
                                className="h-full rounded-full bg-cprimary transition-[width] duration-500"
                                style={{ width: `${pct}%` }}
                                role="progressbar"
                                aria-valuenow={w.active}
                                aria-valuemin={0}
                                aria-valuemax={maxWorkload}
                              />
                            </div>
                            {w.overdue > 0 && (
                              <span className="mt-0.5 flex items-center gap-1 text-[11.5px] font-bold text-cdanger">
                                <AlertTriangle size={10} />
                                {toFa(w.overdue)} تأخیردار
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </AdminCard>
          </div>
        </div>
      )}

      {/* ================= ۲) گزارش‌های مدیریتی ================= */}
      {tab === "reports" && (
        <div className="space-y-4">
          {/* نوار تشخیص فوری وضعیت — چهار سنجهٔ دقیق (KPI cards row از الگوی Data-Dense) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="تأخیردار"
              value={stats.assignments.overdue}
              hint="از مهلت گذشته"
              icon={<AlertTriangle size={16} />}
              tone="danger"
              onClick={() => onNavigate("followups")}
            />
            <StatTile
              label="در انتظار تصمیم"
              value={stats.assignments.awaitingExt + stats.assignments.awaitingClosure}
              hint="تمدید و اختتام معلق"
              icon={<Hourglass size={16} />}
              tone="warn"
              onClick={() => setTab("reports")}
            />
            <StatTile
              label="بحرانی فعال"
              value={stats.assignments.byImportance.critical}
              hint="آنی و حائز اهمیت"
              icon={<Flame size={16} />}
              tone="info"
              onClick={() => onNavigate("assignments")}
            />
            <StatTile
              label="نرخ نقص اختتام"
              value={stats.insights.cycle.closureDefectRate === null ? "—" : `${toFa(stats.insights.cycle.closureDefectRate)}٪`}
              hint="۹۰ روز اخیر — رد ÷ ثبت"
              icon={<Workflow size={16} />}
              tone="success"
            />
          </div>

          {/* کارت‌های گزارش — فهرست وضعیت با نشان شدت (به‌جای نمودار) */}
          <div className="grid gap-4 lg:grid-cols-2">
            <ReportCard
              icon={Hourglass}
              tone="var(--warn)"
              title="درخواست‌های تمدید معلق"
              subtitle="قدیمی‌ترین نخست — نوبت تصمیم معاون"
              rows={stats.insights.pendingExt}
              chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز در انتظار`, tone: r.days >= 3 ? "var(--danger)" : "var(--warn)" })}
              onOpen={() => onNavigate("assignments")}
            />
            <ReportCard
              icon={Gavel}
              tone="var(--cyan)"
              title="درخواست‌های اختتام معلق"
              subtitle="قدیمی‌ترین نخست — نوبت تصمیم دبیرخانه"
              rows={stats.insights.pendingClosure}
              chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز در انتظار`, tone: r.days >= 3 ? "var(--danger)" : "var(--warn)" })}
              onOpen={() => onNavigate("assignments")}
            />
            <ReportCard
              icon={PauseCircle}
              tone="var(--warn)"
              title="تکالیف راکد"
              subtitle="فعال با بیش از ۱۴ روز بی‌به‌روزرسانی"
              rows={stats.insights.stale}
              chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز رکود`, tone: r.days >= 30 ? "var(--danger)" : "var(--warn)" })}
              onOpen={() => onNavigate("assignments")}
            />
            <ReportCard
              icon={AlertTriangle}
              tone="var(--danger)"
              title="بیشترین تأخیرها"
              subtitle="فعال، مرتب بر اساس کهنه‌ترین مهلت"
              rows={stats.insights.topOverdue}
              chipFor={(r) => (r.days === null ? null : { text: `${toFa(r.days)} روز تأخیر`, tone: "var(--danger)" })}
              onOpen={() => onNavigate("followups")}
            />
            <ReportCard
              icon={Flame}
              tone="var(--danger)"
              title="بحرانی در جریان"
              subtitle="اهمیت «آنی و حائز اهمیت» — نزدیک‌ترین مهلت نخست"
              rows={stats.insights.criticalActive}
              chipFor={(r) => {
                if (r.days === null) return null;
                if (r.days < 0) return { text: `${toFa(-r.days)} روز گذشته`, tone: "var(--danger)" };
                if (r.days === 0) return { text: "مهلت امروز", tone: "var(--warn)" };
                return { text: `${toFa(r.days)} روز مانده`, tone: r.days <= 2 ? "var(--warn)" : "var(--success)" };
              }}
              onOpen={() => onNavigate("assignments")}
            />
            <ReportCard
              icon={CalendarClock}
              tone="var(--cyan)"
              title="پیگیری‌های هفتهٔ جاری"
              subtitle="تعیین‌شده برای ۷ روز آینده"
              rows={stats.insights.followUpsWeek}
              chipFor={(r) => {
                if (r.days === null) return null;
                if (r.days === 0) return { text: "امروز", tone: "var(--warn)" };
                return { text: `${toFa(r.days)} روز دیگر`, tone: "var(--cyan)" };
              }}
              onOpen={() => onNavigate("followups")}
            />
            <ReportCard
              icon={BellRing}
              tone="var(--warn)"
              title="بیشترین تذکر پیامکی"
              subtitle="تکالیف فعالی که بیشترین یادآوری را خورده‌اند — کاندیدای مداخله"
              rows={stats.insights.topReminders}
              onOpen={() => onNavigate("followups")}
            />

            {/* سلامت چرخه — سنجه‌های متنی بدون نمودار */}
            <AdminCard>
              <div className="border-b border-cborder px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: "color-mix(in srgb, var(--success) 12%, transparent)", color: "var(--success)" }}
                    aria-hidden
                  >
                    <Workflow size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-extrabold text-ctext">سلامت چرخهٔ اختتام و تمدید</h3>
                    <p className="mt-0.5 text-[12.5px] text-cmuted">رویدادهای ۹۰ روز اخیر در دامنهٔ دید شما</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4 px-4 py-4">
                <div>
                  <p className="mb-2 text-[12.5px] font-bold text-cmuted">چرخهٔ اختتام</p>
                  <div className="grid grid-cols-4 gap-2.5">
                    <MiniMetric label="ثبت اختتام" value={toFa(stats.insights.cycle.closureSubmitted)} tone="text-cprimary" />
                    <MiniMetric label="تایید و خاتمه" value={toFa(stats.insights.cycle.closureApproved)} tone="text-csuccess" />
                    <MiniMetric label="رد و بازگشت" value={toFa(stats.insights.cycle.closureRejected)} tone="text-cdanger" />
                    <MiniMetric label="نرخ نقص" value={stats.insights.cycle.closureDefectRate === null ? "—" : `${toFa(stats.insights.cycle.closureDefectRate)}٪`} tone="text-cwarn" />
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-[12.5px] font-bold text-cmuted">چرخهٔ تمدید</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MiniMetric label="تایید تمدید" value={toFa(stats.insights.cycle.extApproved)} tone="text-csuccess" />
                    <MiniMetric label="رد تمدید" value={toFa(stats.insights.cycle.extRejected)} tone="text-cdanger" />
                  </div>
                </div>
                <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] leading-5 text-cmuted">
                  نرخ نقص بالا یعنی کارها ناقص اعلام اختتام می‌شوند — شایستهٔ تذکر در جلسهٔ هفتگی است.
                </p>
              </div>
            </AdminCard>

            {/* ترکیب تکالیف — ردیف‌های متنی، بدون میله و نمودار */}
            <AdminCard>
              <div className="border-b border-cborder px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ background: "color-mix(in srgb, var(--indigo) 12%, transparent)", color: "var(--indigo)" }}
                    aria-hidden
                  >
                    <ClipboardList size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-extrabold text-ctext">ترکیب تکالیف</h3>
                    <p className="mt-0.5 text-[12.5px] text-cmuted">نوع سند و سطح اهمیت — کل و فعالِ هر دسته</p>
                  </div>
                </div>
              </div>
              <div className="grid gap-x-6 gap-y-1.5 px-4 py-4 sm:grid-cols-2">
                {stats.byDocType.map((d) => (
                  <TextStatRow
                    key={d.docType}
                    label={DOC_TYPE_LABEL[d.docType as keyof typeof DOC_TYPE_LABEL] ?? d.docType}
                    detail={`کل ${toFa(d.total)} · فعال ${toFa(d.active)}`}
                  />
                ))}
                <TextStatRow label="عادی" detail={`کل ${toFa(stats.assignments.byImportance.normal)}`} />
                <TextStatRow label="فوری" detail={`کل ${toFa(stats.assignments.byImportance.urgent)}`} />
                <TextStatRow label="آنی و حائز اهمیت" detail={`کل ${toFa(stats.assignments.byImportance.critical)}`} />
                <TextStatRow label="خاتمه‌یافته به‌موقع" detail={`${toFa(stats.assignments.onTimeRate)}٪ · میانگین تأخیر ${toFa(stats.assignments.avgDelayDays)} روز`} />
              </div>
            </AdminCard>
          </div>
        </div>
      )}

      {/* ================= ۳) عملکرد واحدها ================= */}
      {tab === "performance" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile
              label="نرخ تحقق به‌موقع کل"
              value={`${toFa(stats.assignments.onTimeRate)}٪`}
              hint="بر پایهٔ تکالیف خاتمه‌یافته"
              icon={<CheckCircle2 size={16} />}
              tone="success"
            />
            <StatTile
              label="میانگین روز تأخیر"
              value={stats.assignments.avgDelayDays}
              hint="تکالیف خاتمه‌یافتهٔ تأخیردار"
              icon={<Hourglass size={16} />}
              tone="warn"
            />
            <StatTile
              label="واحدهای فعال"
              value={perfRows.length}
              hint="مجریان با حداقل یک تکلیف"
              icon={<Users size={16} />}
              tone="info"
            />
            <StatTile
              label="واحد بدون تأخیر"
              value={perfRows.filter((r) => r.overdue === 0 && r.active > 0).length}
              hint="از واحدهای دارای تکلیف فعال"
              icon={<UserCheck size={16} />}
              tone="primary"
            />
          </div>

          <AdminCard>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cborder px-4 py-3">
              <div>
                <h3 className="text-[15px] font-extrabold text-ctext">جدول کامل بار کاری و نرخ تحقق</h3>
                <p className="mt-0.5 text-[12.5px] text-cmuted">مرتب‌سازی بر اساس هر ستون — نرخ تحقق از تکالیف بایگانی‌شدهٔ هر مجری</p>
              </div>
              <div className="flex items-center gap-2">
                <AdminSelect
                  value={perfSort}
                  onChange={(e) => {
                    setPerfSort(e.target.value as PerfSortKey);
                    setPerfPage(1);
                  }}
                  className="max-w-[190px]"
                  aria-label="مرتب‌سازی جدول عملکرد"
                >
                  <option value="active">مرتب‌سازی: تکالیف فعال</option>
                  <option value="overdue">مرتب‌سازی: تأخیردار</option>
                  <option value="archived">مرتب‌سازی: بایگانی‌شده</option>
                  <option value="onTime">مرتب‌سازی: نرخ تحقق</option>
                </AdminSelect>
                <AdminButton onClick={exportWorkload}>
                  <Download size={14} />
                  خروجی CSV
                </AdminButton>
              </div>
            </div>
            {perfRows.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13.5px] font-bold text-cmuted">داده‌ای برای نمایش وجود ندارد</p>
            ) : (
              <>
                <TableWrap>
                  <thead>
                    <tr>
                      <Th>مجری / واحد</Th>
                      <Th>سمت سازمانی</Th>
                      <Th>فعال</Th>
                      <Th>تأخیردار</Th>
                      <Th>بایگانی</Th>
                      <Th>نرخ تحقق</Th>
                      <Th className="w-[170px]">سهم بار کاری</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {perfPaged.map((r) => (
                      <tr key={r.userId} className="transition-colors hover:bg-ccard2/40">
                        <Td className="font-bold">{r.name}</Td>
                        <Td className="text-csoft">{r.roleTitle}</Td>
                        <Td className="num">{toFa(r.active)}</Td>
                        <Td className={"num" + (r.overdue > 0 ? " font-extrabold text-cdanger" : " text-cmuted")}>
                          {r.overdue > 0 ? toFa(r.overdue) : "—"}
                        </Td>
                        <Td className="num text-cmuted">{toFa(r.archived)}</Td>
                        <Td>
                          {r.onTime === null ? (
                            <span className="text-cmuted">—</span>
                          ) : (
                            <span className={"num font-extrabold " + (r.onTime >= 80 ? "text-csuccess" : r.onTime >= 50 ? "text-cwarn" : "text-cdanger")}>
                              {toFa(r.onTime)}٪
                            </span>
                          )}
                        </Td>
                        <Td>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-ccard2">
                            <div
                              className="h-full rounded-full bg-cprimary"
                              style={{ width: `${Math.round(((r.active + r.archived) / maxPerfLoad) * 100)}%` }}
                            />
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
                <AdminPagination page={perfPage} pageSize={PERF_PAGE_SIZE} total={perfRows.length} onPageChange={setPerfPage} />
              </>
            )}
          </AdminCard>
        </div>
      )}

      {/* ================= ۴) فعالیت‌های اخیر ================= */}
      {tab === "activity" && (
        <AdminCard>
          <div className="border-b border-cborder px-4 py-3">
            <h3 className="text-[15px] font-extrabold text-ctext">فعالیت‌های اخیر</h3>
            <p className="mt-0.5 text-[12.5px] text-cmuted">آخرین {toFa(stats.activity.length)} رخداد چرخهٔ تکالیف در دامنهٔ دید شما</p>
          </div>
          {stats.activity.length === 0 ? (
            <p className="px-4 py-8 text-center text-[13.5px] font-bold text-cmuted">رخدادی ثبت نشده است</p>
          ) : (
            <ul className="divide-y divide-cborder">
              {stats.activity.map((e) => {
                const Icon = ACTION_ICON[e.action] ?? ClipboardList;
                const tone = ACTION_TONE[e.action] ?? "var(--primary)";
                return (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)`, color: tone }}
                      aria-hidden
                    >
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] leading-5">
                        <span className="font-extrabold text-ctext">{ACTION_LABEL[e.action] ?? e.action}</span>
                        {e.actorName && <span className="text-cmuted"> — {e.actorName}</span>}
                      </p>
                      <p className="mt-0.5 truncate text-[12.5px] text-cmuted" title={e.assignmentTitle}>
                        تکلیف: {e.assignmentTitle}
                        {e.detail ? ` · ${e.detail}` : ""}
                      </p>
                    </div>
                    <span className="num shrink-0 text-[11.5px] font-bold text-cmuted">{timeAgo(e.at, now)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminCard>
      )}
    </div>
  );
}

/** سنجهٔ کوچک سه‌ستونه — مقدار بزرگ + برچسب */
function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
      <p className={`num text-[18px] font-extrabold ${tone}`}>{value}</p>
      <p className="mt-0.5 text-[11.5px] text-cmuted">{label}</p>
    </div>
  );
}

/** ردیف متنی ترکیب — برچسب در یک سمت، اعداد در سمت دیگر (بدون میله و نمودار) */
function TextStatRow({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-cborder/60 pb-1.5 last:border-0">
      <span className="text-[13px] font-bold text-csoft">{label}</span>
      <span className="num shrink-0 text-[12.5px] font-extrabold text-ctext">{detail}</span>
    </div>
  );
}

/** نشان شدت ردیف گزارش — چیپ تُنال کوتاه */
function DayChip({ text, tone }: { text: string; tone: string }) {
  return (
    <span
      className="num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
      style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
    >
      {text}
    </span>
  );
}

/**
 * کارت گزارش مدیریتی — فهرست وضعیت اولویت‌دار (الگوی Data-Dense Dashboard از
 * UI/UX Pro Max: به‌جای نمودار تزئینی، «تشخیص فوری وضعیت» با آیکن تُنال، نشان
 * شدت و ردیف‌های متراکم با هایلایت شناور؛ حاشیهٔ شروع هر ردیف رنگ وضعیت کارت است).
 */
function ReportCard({
  icon: Icon,
  tone,
  title,
  subtitle,
  rows,
  chipFor,
  onOpen,
}: {
  icon: React.ElementType;
  tone: string;
  title: string;
  subtitle: string;
  rows: { id: string; title: string; executor: string; days: number | null; meta?: string }[];
  chipFor?: (row: { id: string; title: string; executor: string; days: number | null; meta?: string }) => { text: string; tone: string } | null;
  onOpen: () => void;
}) {
  return (
    <AdminCard>
      <div className="border-b border-cborder px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ background: `color-mix(in srgb, ${tone} 12%, transparent)`, color: tone }}
            aria-hidden
          >
            <Icon size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ctext">
              {title}
              {rows.length > 0 && (
                <span
                  className="num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black"
                  role="status"
                  style={{ background: `color-mix(in srgb, ${tone} 14%, transparent)`, color: tone }}
                >
                  {toFa(rows.length)}
                </span>
              )}
            </h3>
            <p className="mt-0.5 text-[12.5px] text-cmuted">{subtitle}</p>
          </div>
          <AdminButton tone="ghost" onClick={onOpen}>
            مشاهده
            <ChevronLeft size={13} />
          </AdminButton>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="flex items-center justify-center gap-1.5 px-4 py-6 text-center text-[13px] font-bold text-cmuted">
          <CheckCircle2 size={14} className="text-csuccess" aria-hidden />
          موردی نیست — وضعیت مطلوب
        </p>
      ) : (
        <ul className="divide-y divide-cborder/60 px-2 py-1.5">
          {rows.map((r) => {
            const chip = chipFor?.(r) ?? null;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={onOpen}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-right transition-colors hover:bg-ccard2/70"
                  aria-label={`${r.title} — ${r.executor}`}
                >
                  <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: tone }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-bold text-ctext">{r.title}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-cmuted">
                      {r.executor}
                      {r.meta ? ` · ${r.meta}` : ""}
                    </span>
                  </span>
                  {chip && <DayChip text={chip.text} tone={chip.tone} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </AdminCard>
  );
}

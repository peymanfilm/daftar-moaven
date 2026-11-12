"use client";

// تب «داشبورد» — تحلیل مدیریتی (بازطراحی بر پایهٔ دستورالعمل UI/UX Pro Max:
// «Data-Dense Dashboard» — کاشی‌های KPI، پنل تصمیم‌های منتظر، وضعیت زندهٔ امروز)
//
// فقط شاخص و گزارش؛ کارهای روزانه و میان‌برها در «صفحه اصلی» هستند تا محتوای
// دو صفحه یکسان نباشد. هر سنجه کلیک‌پذیر است و به فهرست مرتبط می‌رود.

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  CalendarDays,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  BellRing,
  ClipboardList,
  Gavel,
  Hourglass,
  MapPin,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchAllMeetings,
  fetchStats,
  type AdminStats,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminButton, AdminCard, SectionTitle, StatTile } from "../ui";
import { ReportsTab } from "./ReportsTab";
import type { AdminTabKey } from "../AdminShell";
import { toFa } from "@/lib/format";
import { fmtJDateLong, dateToKey } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { meetingTone } from "@/lib/constants";
import { meetingBadgeLabel, type Meeting } from "@/lib/types";

export function DashboardTab({ onNavigate }: { onNavigate: (t: AdminTabKey) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void (async () => {
      try {
        // آمار و رویدادها — برای پنل «وضعیت امروز»
        const [st, ms] = await Promise.all([fetchStats(), fetchAllMeetings()]);
        setStats(st);
        setMeetings(ms);
      } catch (error) {
        toast.error(errorMessage(error));
      }
    })();
  }, []);

  // تیک هر ۳۰ ثانیه — برای نشانگر «در جریان» و past/ongoing برنامهٔ امروز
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

  return (
    <div className="space-y-5">
      {/* نوار خوش‌آمد — تاریخ و وضعیت داده + میان‌برهای پرتکرار */}
      <div className="relative overflow-hidden rounded-2xl border border-cborder bg-ccard p-5">
        <div
          className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full opacity-[0.07]"
          style={{ background: "radial-gradient(circle, var(--primary), transparent 70%)" }}
          aria-hidden
        />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[13px] font-bold text-cmuted">داشبورد مدیریتی کارساز</p>
            <h1 className="mt-1 text-[20px] font-black text-ctext">
              {fmtJDateLong(todayKey)}
            </h1>
            <p className="mt-1 text-[12.5px] text-cmuted">
              {stats
                ? `شاخص‌ها در ${new Date(stats.generatedAt).toLocaleTimeString("fa-IR")} به‌روزرسانی شد`
                : "در حال دریافت شاخص‌ها..."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AdminButton onClick={() => onNavigate("meetings")}>
              <CalendarDays size={13} />
              رویدادها
            </AdminButton>
            <AdminButton onClick={() => onNavigate("assignments")}>
              <ClipboardList size={13} />
              تکالیف
            </AdminButton>
            <AdminButton onClick={() => onNavigate("users")}>
              <Users size={13} />
              کاربران
            </AdminButton>
          </div>
        </div>
      </div>

      <SectionTitle
        title="شاخص‌های کلیدی"
        subtitle="نمای کلی وضعیت تکالیف و رویدادها — برای جزئیات روی هر سنجه بزنید"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="تکالیف فعال"
          value={stats?.assignments.active}
          hint={stats ? `${toFa(awaiting ?? 0)} در انتظار تصمیم` : undefined}
          icon={<ClipboardList size={16} />}
          tone="primary"
          onClick={() => onNavigate("assignments")}
        />
        <StatTile
          label="تأخیردار"
          value={stats?.assignments.overdue}
          hint={stats ? `${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت` : undefined}
          icon={<AlertTriangle size={16} />}
          tone="danger"
          onClick={() => onNavigate("followups")}
        />
        <StatTile
          label="رویدادها پیش‌رو"
          value={stats?.meetings.upcoming}
          hint={stats ? `${toFa(stats.meetings.today)} رویداد امروز` : undefined}
          icon={<CalendarDays size={16} />}
          tone="info"
          onClick={() => onNavigate("meetings")}
        />
        <StatTile
          label="بایگانی‌شده"
          value={stats?.assignments.archived}
          hint={stats ? `${toFa(stats.assignments.total)} تکلیف ثبت‌شده` : undefined}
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
                  className="group flex items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3 text-right transition-colors hover:border-cprimary/50"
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
                          "relative flex w-full items-center gap-3 overflow-hidden rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 " +
                          (done ? "opacity-70" : "")
                        }
                      >
                        <span className={"num ltr w-11 shrink-0 text-[13.5px] font-extrabold text-ctext"}>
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
                <AdminButton tone="ghost" onClick={() => onNavigate("assignments")}>
                  همه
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

      <AdminCard>
        <div className="p-5">
          <SectionTitle
            title="گزارش‌های تفصیلی"
            subtitle="وضعیت تکالیف، توزیع رویدادها، بار کاری مدیران و نرخ تحقق در موعد"
          />
          <ReportsTab />
        </div>
      </AdminCard>
    </div>
  );
}

// ————— توضیح تغییرات این بازطراحی —————
// • نوار خوش‌آمد با تاریخ امروز و میان‌برهای سه‌گانه (رویدادها/تکالیف/کاربران)
// • بخش «تصمیم‌های منتظر»: تمدید/اختتام/تأخیردار/نزدیک مهلت — هر کدام کلیک‌پذیر
// • پنل «وضعیت امروز»: برنامهٔ زندهٔ رویدادهای امروز با نشانگر «در جریان»
// • پنل «بار کاری مدیران»: نوار پیشرفت نسبی + هشدار تأخیردار هر مدیر
// • همهٔ امکانات قبلی حفظ شده: KPIهای چهارگانهٔ کلیک‌پذیر + گزارش‌های تفصیلی

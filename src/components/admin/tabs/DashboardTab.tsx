"use client";

// تب داشبورد — کنسول مدیریتی دفتر معاونت
//
// چیدمان (سلسله‌مراتب اسکن‌محور):
//   ۱) نوار فرماندهی: خوش‌آمد + تاریخ زنده + نبض امروز + بازخوانی
//   ۲) شاخص‌های کلیدی (KPI) — چهار کارت کلیک‌پذیر
//   ۳) نرخ تحقق در موعد (حلقهٔ سنجه) + بار کاری مدیران (نمودار میله‌ای نسبی)
//   ۴) ترکیب انواع جلسات + میان‌برهای گروه‌بندی‌شده
//
// طراحی کاملاً تخت است: بدون سایه و گرادیان؛ عمق فقط با border و رنگ نرمِ
// توکن‌محور. همهٔ رنگ‌ها از globals.css و رنگ‌های معنایی constants می‌آیند.

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  MapPin,
  Plane,
  RefreshCw,
  Settings2,
  Timer,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAllUsers, fetchStats, type AdminStats } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import type { ServerUser } from "@/lib/endpoints";
import { MEETING_TYPE_LABEL, type MeetingType } from "@/lib/types";
import { TYPE_STYLE } from "@/lib/constants";
import { fmtNow, toFa } from "@/lib/format";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { AdminCard, CardHeader, EmptyState } from "../ui";
import type { AdminTabKey } from "../AdminShell";

type Tone = "primary" | "success" | "warn" | "danger" | "indigo" | "cyan";

const TONE: Record<Tone, { fg: string; soft: string; solid: string }> = {
  primary: { fg: "text-cprimary", soft: "bg-cprimary-soft", solid: "bg-cprimary" },
  success: { fg: "text-csuccess", soft: "bg-csuccess/12", solid: "bg-csuccess" },
  warn: { fg: "text-cwarn", soft: "bg-cwarn/12", solid: "bg-cwarn" },
  danger: { fg: "text-cdanger", soft: "bg-cdanger/12", solid: "bg-cdanger" },
  indigo: { fg: "", soft: "", solid: "" },
  cyan: { fg: "", soft: "", solid: "" },
};

/** نگاشت تُن‌ها به متغیرهای رنگ تم — بدون هیچ hex ای */
const TONE_VAR: Record<Tone, string> = {
  primary: "var(--primary)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  indigo: "var(--indigo)",
  cyan: "var(--cyan)",
};

/** لایهٔ تُنال تخت برای همهٔ تُن‌ها (رنگ متن + پس‌زمینهٔ نرمِ هم‌خانواده) */
function tonal(tone: Tone): { color: string; background: string } {
  const v = TONE_VAR[tone];
  return { color: v, background: `color-mix(in srgb, ${v} 14%, transparent)` };
}

/** رنگ‌های تأکیدی ثابت (indigo/cyan) — از توکن‌های تم، بدون hex */
function toneStyle(tone: Tone): { color?: string; background?: string } {
  if (tone === "indigo" || tone === "cyan") return tonal(tone);
  return {};
}

export function DashboardTab({
  me,
  onNavigate,
}: {
  me: ServerUser;
  onNavigate: (t: AdminTabKey) => void;
}) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<ServerUser[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async (silent = false) => {
    if (!silent) setBusy(true);
    try {
      const [s, u] = await Promise.all([fetchStats(), fetchAllUsers()]);
      setStats(s);
      setUsers(u);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const activeUsers = users.filter((u) => u.isActive !== false).length;
  const inactiveUsers = users.length - activeUsers;
  const awaiting = stats ? stats.assignments.awaitingExt + stats.assignments.awaitingClosure : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      {/* ===== ۱) نوار فرماندهی ===== */}
      <section className="rounded-2xl border border-cborder bg-ccard p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary">
              <LayoutDashboard size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-extrabold leading-6">خوش آمدید، {me.name}</h2>
              <p className="mt-0.5 text-[11.5px] text-cmuted">
                {me.roleTitle} • {fmtJFull(stats?.todayKey ?? dateToKey(new Date()))}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {stats && (
              <span className="hidden items-center gap-1.5 rounded-full border border-csuccess/40 bg-csuccess/10 px-3 py-1.5 text-[11px] font-bold text-csuccess sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-csuccess pulse-dot" />
                آخرین به‌روزرسانی {fmtNow(new Date(stats.generatedAt))}
              </span>
            )}
            <button
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12px] font-bold text-csoft transition-colors hover:border-cprimary/50 hover:text-cprimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
              aria-label="بازخوانی آمار"
            >
              <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
              بازخوانی
            </button>
          </div>
        </div>

        {/* نبض امروز — چهار سنجهٔ فشرده و کلیک‌پذیر */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Pulse
            icon={<CalendarDays size={15} />}
            tone="primary"
            label="جلسات امروز"
            value={stats?.meetings.today}
            onClick={() => onNavigate("calendar")}
          />
          <Pulse
            icon={<Timer size={15} />}
            tone="warn"
            label="نزدیک مهلت"
            value={stats?.assignments.dueSoon}
            onClick={() => onNavigate("assignments")}
          />
          <Pulse
            icon={<AlertTriangle size={15} />}
            tone="danger"
            label="تأخیردار"
            value={stats?.assignments.overdue}
            onClick={() => onNavigate("assignments")}
          />
          <Pulse
            icon={<CheckCircle2 size={15} />}
            tone="success"
            label="در انتظار تصمیم"
            value={stats ? awaiting : undefined}
            onClick={() => onNavigate("followups")}
          />
        </div>
      </section>

      {/* ===== ۲) شاخص‌های کلیدی ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={<ClipboardList size={18} />}
          tone="primary"
          label="تکالیف فعال"
          value={stats?.assignments.active}
          hint={stats ? `${toFa(awaiting)} در انتظار تصمیم` : undefined}
          onClick={() => onNavigate("assignments")}
        />
        <Kpi
          icon={<AlertTriangle size={18} />}
          tone="danger"
          label="تأخیردار"
          value={stats?.assignments.overdue}
          hint={stats ? `${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت` : undefined}
          onClick={() => onNavigate("assignments")}
        />
        <Kpi
          icon={<CalendarDays size={18} />}
          tone="indigo"
          label="جلسات پیش‌رو"
          value={stats?.meetings.upcoming}
          hint={stats ? `${toFa(stats.meetings.today)} جلسه امروز` : undefined}
          onClick={() => onNavigate("meetings")}
        />
        <Kpi
          icon={<Users size={18} />}
          tone="success"
          label="کاربران فعال"
          value={activeUsers}
          hint={`${toFa(inactiveUsers)} غیرفعال`}
          onClick={() => onNavigate("users")}
        />
      </div>

      {/* ===== ۳) تحقق در موعد + بار کاری ===== */}
      <div className="grid gap-4 lg:grid-cols-5">
        <AdminCard className="lg:col-span-2">
          <CardHeader title="تحقق در موعد" subtitle="نرخ تحویل تکالیف پیش از مهلت" />
          {stats ? (
            <div className="space-y-4 px-4 py-4">
              <div className="flex items-center gap-5">
                <Gauge value={stats.assignments.onTimeRate} />
                <div className="min-w-0 space-y-2.5">
                  <LegendRow
                    label="عادی"
                    value={stats.assignments.byImportance.normal}
                    total={stats.assignments.total}
                    tone="primary"
                  />
                  <LegendRow
                    label="فوری"
                    value={stats.assignments.byImportance.urgent}
                    total={stats.assignments.total}
                    tone="warn"
                  />
                  <LegendRow
                    label="حائز اهمیت"
                    value={stats.assignments.byImportance.critical}
                    total={stats.assignments.total}
                    tone="danger"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5">
                <span className="text-[11px] font-bold text-cmuted">میانگین تأخیر</span>
                <span className="num text-[13px] font-extrabold">
                  {toFa(stats.assignments.avgDelayDays)} <span className="text-[10px] font-bold text-cmuted">روز</span>
                </span>
              </div>
            </div>
          ) : (
            <EmptyState icon={<BarChart3 size={20} />} title="در حال بارگذاری آمار..." />
          )}
        </AdminCard>

        <AdminCard className="lg:col-span-3">
          <CardHeader
            title="بار کاری مدیران"
            subtitle="تکالیف فعال و تأخیردار هر مدیرکل"
            action={
              <button
                onClick={() => onNavigate("users")}
                className="text-[11px] font-bold text-cprimary transition-opacity hover:opacity-80"
              >
                مدیریت کاربران
              </button>
            }
          />
          {stats && stats.workload.length > 0 ? (
            <ul className="divide-y divide-cborder/60">
              {stats.workload.slice(0, 6).map((row) => {
                const max = Math.max(1, ...stats.workload.slice(0, 6).map((w) => w.active));
                const pct = Math.round((row.active / max) * 100);
                return (
                  <li key={row.userId} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cprimary-soft text-[11px] font-extrabold text-cprimary">
                      {row.name.trim().slice(0, 2)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[12.5px] font-bold">{row.name}</p>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="num text-[11px] font-bold text-cprimary">{toFa(row.active)} فعال</span>
                          {row.overdue > 0 && (
                            <span className="num rounded-full bg-cdanger/12 px-2 py-0.5 text-[10px] font-bold text-cdanger">
                              {toFa(row.overdue)} تأخیر
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ccard2">
                          <div className="h-full rounded-full bg-cprimary" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-24 shrink-0 truncate text-[10px] text-cmuted">{row.roleTitle}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<Users size={20} />} title="بار کاری ثبت نشده است" />
          )}
        </AdminCard>
      </div>

      {/* ===== ۴) ترکیب جلسات + میان‌برها ===== */}
      <div className="grid gap-4 lg:grid-cols-5">
        <AdminCard className="lg:col-span-2">
          <CardHeader title="ترکیب انواع جلسات" subtitle="سهم هر نوع از کل جلسات ثبت‌شده" />
          {stats && stats.meetings.byType.length > 0 ? (
            <ul className="space-y-3 px-4 py-4">
              {stats.meetings.byType.map((row) => {
                const total = Math.max(1, stats.meetings.total);
                const pct = Math.round((row.count / total) * 100);
                const style = TYPE_STYLE[row.type as MeetingType];
                return (
                  <li key={row.type}>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-[12px] font-bold">
                        {MEETING_TYPE_LABEL[row.type as MeetingType] ?? row.type}
                      </span>
                      <span className="num shrink-0 text-[11px] font-bold text-cmuted">
                        {toFa(row.count)} · {toFa(pct)}٪
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-ccard2">
                      <div className={`h-full rounded-full ${style?.bg ?? "bg-cprimary"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState icon={<CalendarRange size={20} />} title="جلسه‌ای ثبت نشده است" />
          )}
        </AdminCard>

        <AdminCard className="lg:col-span-3">
          <CardHeader
            title="میان‌برهای مدیریتی"
            subtitle="دسترسی سریع به بخش‌های پنل"
            action={
              <span className="num rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[10.5px] font-bold text-cmuted">
                {toFa(11)} بخش
              </span>
            }
          />
          <div className="space-y-5 p-4">
            <ShortcutGroup title="عملیات روزانه" tone="primary" hint="کارهای جاری دفتر">
              <Shortcut tone="primary" icon={<CalendarDays size={17} />} label="جلسات" onClick={() => onNavigate("meetings")} />
              <Shortcut tone="indigo" icon={<CalendarRange size={17} />} label="تقویم و مدیران کل" onClick={() => onNavigate("calendar")} />
              <Shortcut tone="warn" icon={<ClipboardList size={17} />} label="مصوبات" onClick={() => onNavigate("assignments")} />
              <Shortcut tone="danger" icon={<ListChecks size={17} />} label="پیگیری‌ها" onClick={() => onNavigate("followups")} />
            </ShortcutGroup>
            <ShortcutGroup title="سازمان و پایش" tone="cyan" hint="کاربران و وضعیت سامانه">
              <Shortcut tone="cyan" icon={<Users size={17} />} label="کاربران" onClick={() => onNavigate("users")} />
              <Shortcut tone="success" icon={<Activity size={17} />} label="وضعیت" onClick={() => onNavigate("status")} />
              <Shortcut tone="indigo" icon={<Plane size={17} />} label="ماموریت‌ها" onClick={() => onNavigate("missions")} />
              <Shortcut tone="primary" icon={<MapPin size={17} />} label="مکان‌ها و اتاق‌ها" onClick={() => onNavigate("locations")} />
            </ShortcutGroup>
            <ShortcutGroup title="سامانه" tone="indigo" hint="اعلان‌ها، گزارش و تنظیمات">
              <Shortcut tone="danger" icon={<Bell size={17} />} label="اعلان‌ها" onClick={() => onNavigate("notifications")} />
              <Shortcut tone="warn" icon={<BarChart3 size={17} />} label="گزارش‌ها" onClick={() => onNavigate("reports")} />
              <Shortcut tone="success" icon={<Settings2 size={17} />} label="تنظیمات دفتر" onClick={() => onNavigate("settings")} />
            </ShortcutGroup>
          </div>
        </AdminCard>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// اجزای داخلی
// ---------------------------------------------------------------------------

function Pulse({
  icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | undefined;
  tone: Tone;
  onClick: () => void;
}) {
  const t = TONE[tone];
  const st = toneStyle(tone);
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
    >
      <span className={"flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (st.background ? "" : t.soft + " " + t.fg)} style={st}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="num block text-[17px] font-extrabold leading-5">
          {value === undefined ? "—" : toFa(value)}
        </span>
        <span className="block truncate text-[10px] font-bold text-cmuted">{label}</span>
      </span>
    </button>
  );
}

function Kpi({
  icon,
  label,
  value,
  hint,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | undefined;
  hint?: string;
  tone: Tone;
  onClick: () => void;
}) {
  const t = TONE[tone];
  const st = toneStyle(tone);
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-start gap-2 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
    >
      <span className={"flex h-9 w-9 items-center justify-center rounded-xl " + (st.background ? "" : t.soft + " " + t.fg)} style={st}>
        {icon}
      </span>
      <span className="num text-[24px] font-extrabold leading-none">
        {value === undefined ? "—" : toFa(value)}
      </span>
      <span className="text-[11.5px] font-bold text-csoft">{label}</span>
      {hint && <span className="num text-[10px] text-cmuted">{hint}</span>}
    </button>
  );
}

/** حلقهٔ سنجهٔ تخت — بدون سایه و گرادیان */
function Gauge({ value, size = 116, stroke = 11 }: { value: number; size?: number; stroke?: number }) {
  const pct = Math.min(100, Math.max(0, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  const tone = pct >= 80 ? "var(--success)" : pct >= 50 ? "var(--warn)" : "var(--danger)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`نرخ تحقق در موعد ${toFa(pct)} درصد`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--card-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[22px] font-extrabold leading-none">{toFa(pct)}٪</span>
        <span className="mt-1 text-[9.5px] font-bold text-cmuted">تحقق</span>
      </div>
    </div>
  );
}

function LegendRow({
  label,
  value,
  total,
  tone,
}: {
  label: string;
  value: number;
  total: number;
  tone: Tone;
}) {
  const t = TONE[tone];
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className={"text-[11px] font-bold " + t.fg}>{label}</span>
        <span className="num text-[11px] font-bold text-cmuted">{toFa(value)}</span>
      </div>
      <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-ccard2">
        <div className={"h-full rounded-full " + t.solid} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function ShortcutGroup({
  title,
  tone,
  hint,
  children,
}: {
  title: string;
  tone: Tone;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 flex items-center gap-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: TONE_VAR[tone] }} />
        <p className="shrink-0 text-[11px] font-extrabold text-csoft">{title}</p>
        {hint && <span className="hidden shrink-0 text-[10px] text-cmuted sm:inline">· {hint}</span>}
        <span className="h-px flex-1 bg-cborder" />
      </div>
      <div className="grid grid-cols-2 gap-2.5">{children}</div>
    </section>
  );
}

function Shortcut({
  icon,
  label,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  tone: Tone;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors duration-200 hover:border-cprimary/50 hover:bg-ccard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110"
        style={tonal(tone)}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-ctext">{label}</span>
      <ArrowLeft
        size={14}
        className="shrink-0 text-cmuted opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        aria-hidden
      />
    </button>
  );
}

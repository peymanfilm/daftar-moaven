"use client";

// تب داشبورد — نمای کلی سامانه با آمار زنده و میان‌برهای مدیریتی

import { useEffect, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  AlertTriangle,
  CheckCircle2,
  Plane,
  Users,
  MapPin,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { fetchStats, type AdminStats } from "@/lib/admin-api";
import { fetchAllUsers } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminCard, CardHeader, Badge, EmptyState } from "../ui";
import type { AdminTabKey } from "../AdminShell";
import type { ServerUser } from "@/lib/endpoints";
import { toFa } from "@/lib/format";
import { fmtJFull } from "@/lib/jalali";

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

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-extrabold">خوش آمدید، {me.name}</h2>
          <p className="mt-0.5 text-[11.5px] text-cmuted">
            {stats ? `امروز ${fmtJFull(stats.todayKey)}` : "در حال بارگذاری..."}
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[12px] font-bold text-csoft transition-colors hover:text-cprimary"
        >
          <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
          بازخوانی
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={<ClipboardList size={18} />}
          label="تکالیف فعال"
          value={stats?.assignments.active ?? 0}
          hint={stats ? `${toFa(stats.assignments.awaitingExt + stats.assignments.awaitingClosure)} در انتظار تصمیم` : undefined}
          tone="primary"
          onClick={() => onNavigate("assignments")}
        />
        <StatCard
          icon={<AlertTriangle size={18} />}
          label="تأخیردار"
          value={stats?.assignments.overdue ?? 0}
          hint={stats ? `${toFa(stats.assignments.dueSoon)} مورد نزدیک مهلت` : undefined}
          tone="danger"
          onClick={() => onNavigate("assignments")}
        />
        <StatCard
          icon={<CalendarDays size={18} />}
          label="جلسات پیش‌رو"
          value={stats?.meetings.upcoming ?? 0}
          hint={stats ? `${toFa(stats.meetings.today)} جلسه امروز` : undefined}
          tone="primary"
          onClick={() => onNavigate("meetings")}
        />
        <StatCard
          icon={<Users size={18} />}
          label="کاربران فعال"
          value={activeUsers}
          hint={`${toFa(inactiveUsers)} غیرفعال`}
          tone="success"
          onClick={() => onNavigate("users")}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <AdminCard>
          <CardHeader
            title="نرخ تحقق تکالیف"
            subtitle="بر پایهٔ تکالیف خاتمه‌یافته و میزان تأخیر"
          />
          <div className="px-4 py-4">
            {stats ? (
              <>
                <div className="flex items-end justify-between">
                  <span className="num text-[30px] font-extrabold text-csuccess">
                    {toFa(stats.assignments.onTimeRate)}٪
                  </span>
                  <span className="text-[11px] text-cmuted">
                    میانگین تأخیر: {toFa(stats.assignments.avgDelayDays)} روز
                  </span>
                </div>
                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-ccard2">
                  <div
                    className="h-full rounded-full bg-csuccess"
                    style={{ width: `${Math.min(100, Math.max(0, stats.assignments.onTimeRate))}%` }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <MiniStat label="عادی" value={stats.assignments.byImportance.normal} />
                  <MiniStat label="فوری" value={stats.assignments.byImportance.urgent} tone="warn" />
                  <MiniStat
                    label="آنی و حائز اهمیت"
                    value={stats.assignments.byImportance.critical}
                    tone="danger"
                  />
                </div>
              </>
            ) : (
              <EmptyState icon={<BarChart3 size={20} />} title="در حال بارگذاری آمار..." />
            )}
          </div>
        </AdminCard>

        <AdminCard>
          <CardHeader title="بار کاری مدیران" subtitle="تکالیف فعال و تأخیردار هر مدیرکل" />
          {stats && stats.workload.length > 0 ? (
            <ul className="divide-y divide-cborder/60">
              {stats.workload.slice(0, 6).map((row) => (
                <li key={row.userId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-bold">{row.name}</p>
                    <p className="truncate text-[10.5px] text-cmuted">{row.roleTitle}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone="primary">{toFa(row.active)} فعال</Badge>
                    {row.overdue > 0 && <Badge tone="danger">{toFa(row.overdue)} تأخیر</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<Users size={20} />} title="بار کاری ثبت نشده است" />
          )}
        </AdminCard>
      </div>

      <AdminCard>
        <CardHeader title="میان‌برهای مدیریتی" subtitle="دسترسی سریع به بخش‌های پنل" />
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
          <Shortcut icon={<Users size={18} />} label="مدیریت کاربران" onClick={() => onNavigate("users")} />
          <Shortcut icon={<CalendarDays size={18} />} label="مدیریت جلسات" onClick={() => onNavigate("meetings")} />
          <Shortcut icon={<ClipboardList size={18} />} label="تکالیف و مصوبات" onClick={() => onNavigate("assignments")} />
          <Shortcut icon={<Plane size={18} />} label="ماموریت‌ها" onClick={() => onNavigate("missions")} />
          <Shortcut icon={<MapPin size={18} />} label="مکان‌ها و اتاق‌ها" onClick={() => onNavigate("locations")} />
          <Shortcut icon={<BarChart3 size={18} />} label="گزارش‌ها" onClick={() => onNavigate("reports")} />
          <Shortcut icon={<CheckCircle2 size={18} />} label="تنظیمات دفتر" onClick={() => onNavigate("settings")} />
        </div>
      </AdminCard>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint?: string;
  tone: "primary" | "success" | "danger";
  onClick: () => void;
}) {
  const tones = {
    primary: "bg-cprimary-soft text-cprimary",
    success: "bg-csuccess/12 text-csuccess",
    danger: "bg-cdanger/12 text-cdanger",
  } as const;
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-start gap-2 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-colors hover:border-cprimary/40"
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
        {icon}
      </span>
      <span className="num text-[24px] font-extrabold leading-none">{toFa(value)}</span>
      <span className="text-[11.5px] font-bold text-csoft">{label}</span>
      {hint && <span className="num text-[10px] text-cmuted">{hint}</span>}
    </button>
  );
}

function MiniStat({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "warn" | "danger";
}) {
  const tones = {
    neutral: "text-csoft",
    warn: "text-cwarn",
    danger: "text-cdanger",
  } as const;
  return (
    <div className="rounded-xl border border-cborder bg-ccard2 px-2 py-2.5">
      <p className={`num text-[17px] font-extrabold ${tones[tone]}`}>{toFa(value)}</p>
      <p className="mt-0.5 text-[10px] text-cmuted">{label}</p>
    </div>
  );
}

function Shortcut({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl border border-cborder bg-ccard2 px-3 py-3 text-right transition-colors hover:border-cprimary/40 hover:text-cprimary"
    >
      <span className="text-csoft">{icon}</span>
      <span className="text-[12px] font-bold">{label}</span>
    </button>
  );
}

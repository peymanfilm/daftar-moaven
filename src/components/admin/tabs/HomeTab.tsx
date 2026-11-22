"use client";

// صفحهٔ اصلی پنل — کارساز عملیات
//
// چیدمان الهام‌گرفته از بنتوی Zento: کارت مرکزی برجسته برای مدیران کل،
// ریل‌های آمار و میان‌بر در دو طرف، گوشه‌های نرم و بدون سایه/گرادیان.
// رنگ فقط از توکن‌های globals.css.

import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  ListChecks,
  MapPin,
  Plane,
  RefreshCw,
  Settings2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { fetchAllMeetings, fetchAllUsers, fetchStats, type AdminStats } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import { AdminButton } from "../ui";
import type { AdminTabKey } from "../AdminShell";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { StatTile, ShortcutChip } from "./HomeTiles";
import { DirectorsCard } from "./DirectorsCard";

export function HomeTab({ onNavigate }: { onNavigate: (t: AdminTabKey) => void }) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof fetchAllUsers>>>([]);
  const [meetings, setMeetings] = useState<Awaited<ReturnType<typeof fetchAllMeetings>>>([]);
  const [now, setNow] = useState(() => new Date());

  const load = async () => {
    setBusy(true);
    try {
      const [s, us, ms] = await Promise.all([
        fetchStats(),
        fetchAllUsers().catch(() => []),
        fetchAllMeetings().catch(() => []),
      ]);
      setStats(s);
      setUsers(us);
      setMeetings(ms);
      setNow(new Date());
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const activeUsers = users.length ? users.filter((u) => u.isActive !== false).length : null;
  const awaiting = stats ? stats.assignments.awaitingExt + stats.assignments.awaitingClosure : undefined;
  const todayKey = dateToKey(new Date());
  const topWorkload = stats?.workload.slice(0, 3) ?? [];
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayMeetings = meetings
    .filter((m) => m.dateKey === todayKey && m.status !== "cancelled")
    .sort((a, b) => a.start - b.start);

  const managerState = (personId: string) => {
    const person = users.find((u) => u.id === personId);
    if (person?.outOfOffice) return { state: "out" as const, text: "خارج از سازمان", meetingTitle: "" };
    const involves = (m: (typeof todayMeetings)[number]) =>
      m.participants.some((p) => p.personId === personId) || m.owners.includes(personId);
    const current = todayMeetings.find((m) => nowMin >= m.start && nowMin < m.end && involves(m));
    if (current)
      return {
        state: "meeting" as const,
        text: `در جلسه تا ${fmtTime(current.end)}`,
        meetingTitle: current.title,
      };
    const next = todayMeetings.find((m) => m.start > nowMin && involves(m));
    if (next)
      return {
        state: "free" as const,
        text: `آزاد — جلسهٔ بعد ${fmtTime(next.start)}`,
        meetingTitle: next.title,
      };
    return { state: "free" as const, text: "در دفتر و آزاد", meetingTitle: "" };
  };

  const rank = { meeting: 0, free: 1, out: 2 } as const;
  const directors = users
    .filter((u) => u.isActive !== false && (u.userRole === "boss" || u.userRole === "director"))
    .map((u) => ({ person: u, state: managerState(u.id) }))
    .sort((a, b) => rank[a.state.state] - rank[b.state.state]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11.5px] font-bold tracking-wide text-cmuted">کارساز — دفتر معاونت</p>
          <h1 className="mt-0.5 text-[24px] font-black leading-tight text-ctext">امروز در یک نگاه</h1>
          <p className="num mt-1 text-[12.5px] text-cmuted">{fmtJFull(todayKey)}</p>
        </div>
        <div className="flex items-center gap-2">
          <AdminButton onClick={() => void load()} busy={busy}>
            <RefreshCw size={14} className={busy ? "animate-spin" : undefined} aria-hidden />
            بازخوانی
          </AdminButton>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"
            aria-label="تنظیمات"
          >
            <Settings2 size={16} />
          </button>
        </div>
      </header>

      <section className="grid grid-cols-12 gap-3">
        {/* ریل راست در دسکتاپ — آمار عملیات */}
        <div className="order-2 col-span-12 flex flex-col gap-3 md:col-span-6 lg:order-1 lg:col-span-3">
          <StatTile
            tone="info"
            icon={<CalendarDays size={18} />}
            label="جلسات امروز"
            value={stats?.meetings.today}
            hint={stats ? `${toFa(stats.meetings.upcoming)} جلسهٔ پیش‌رو` : "در حال بارگذاری"}
            onClick={() => onNavigate("meetings")}
          />
          <StatTile
            tone="primary"
            icon={<ClipboardList size={18} />}
            label="تکالیف فعال"
            value={stats?.assignments.active}
            hint={stats ? `${toFa(stats.assignments.dueSoon)} نزدیک مهلت` : "در حال بارگذاری"}
            onClick={() => onNavigate("assignments")}
          />
          <StatTile
            tone="danger"
            icon={<AlertTriangle size={18} />}
            label="تأخیردار"
            value={stats?.assignments.overdue}
            hint="نیازمند پیگیری"
            onClick={() => onNavigate("followups")}
          />
        </div>

        {/* کارت مرکزی — مدیران کل + جلسات امروز */}
        <div className="order-1 col-span-12 lg:order-2 lg:col-span-6">
          <DirectorsCard directors={directors} todayMeetings={todayMeetings} onNavigate={onNavigate} />
        </div>

        {/* ریل چپ در دسکتاپ — تصمیم‌ها، کاربران و میان‌بر */}
        <div className="order-3 col-span-12 flex flex-col gap-3 md:col-span-6 lg:col-span-3">
          <StatTile
            tone="success"
            icon={<CheckCircle2 size={18} />}
            label="در انتظار تصمیم"
            value={awaiting}
            hint="تمدید یا اختتام"
            onClick={() => onNavigate("followups")}
          />

          <button
            type="button"
            onClick={() => onNavigate("users")}
            className="group flex cursor-pointer flex-col rounded-[22px] border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary" aria-hidden>
                <Users size={17} />
              </span>
              <ArrowLeft size={15} className="text-cmuted opacity-0 transition group-hover:opacity-100" aria-hidden />
            </div>
            <div className="mt-3 flex items-end gap-2">
              <span className="num text-[34px] font-black leading-none text-ctext">
                {activeUsers === null ? "—" : toFa(activeUsers)}
              </span>
              <span className="pb-0.5 text-[12px] font-bold text-cmuted">کاربر فعال</span>
            </div>
            <div className="mt-3 space-y-1.5">
              {topWorkload.length > 0 ? (
                topWorkload.map((w) => (
                  <div key={w.userId} className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="truncate font-bold text-csoft">{w.name}</span>
                    <span className="num shrink-0 text-cmuted">{toFa(w.active)}</span>
                  </div>
                ))
              ) : (
                <p className="text-[11.5px] text-cmuted">حساب‌های فعال سامانه</p>
              )}
            </div>
          </button>

          <div className="rounded-[22px] border border-cborder bg-ccard p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-wide text-cmuted">میان‌بر</p>
                <h3 className="text-[15px] font-black text-ctext">دسترسی سریع</h3>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ccard2 text-cmuted" aria-hidden>
                <Activity size={15} />
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ShortcutChip icon={<CalendarRange size={15} />} label="تقویم" tone="primary" onClick={() => onNavigate("calendar")} />
              <ShortcutChip icon={<Plane size={15} />} label="ماموریت‌ها" tone="warn" onClick={() => onNavigate("missions")} />
              <ShortcutChip icon={<MapPin size={15} />} label="مکان‌ها" tone="success" onClick={() => onNavigate("locations")} />
              <ShortcutChip icon={<Bell size={15} />} label="اعلان‌ها" tone="info" onClick={() => onNavigate("notifications")} />
              <ShortcutChip icon={<ListChecks size={15} />} label="پیگیری‌ها" tone="danger" onClick={() => onNavigate("followups")} />
              <ShortcutChip icon={<Settings2 size={15} />} label="تنظیمات" tone="neutral" onClick={() => onNavigate("settings")} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

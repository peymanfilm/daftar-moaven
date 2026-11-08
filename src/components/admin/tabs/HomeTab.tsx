"use client";

// صفحهٔ اصلی پنل — کارساز عملیات
//
// چیدمان الهام‌گرفته از بنتوی Zento: کارت مرکزی برجسته برای مدیران کل،
// ریل‌های آمار و میان‌بر در دو طرف، گوشه‌های نرم و بدون سایه/گرادیان.
// رنگ فقط از توکن‌های globals.css.

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardList,
  Clock3,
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
import { Avatar } from "@/components/app/Avatar";

type Tone = "primary" | "success" | "warn" | "danger" | "info" | "neutral";

const TONES: Record<Tone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 13%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 13%, transparent)" },
  danger: { color: "var(--danger)", soft: "color-mix(in srgb, var(--danger) 12%, transparent)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 13%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 11%, transparent)" },
};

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
          <article className="flex h-full flex-col rounded-[26px] border border-cborder bg-ccard p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary" aria-hidden>
                  <Users size={20} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11.5px] font-bold tracking-wide text-cmuted">وضعیت زنده</p>
                  <h2 className="text-[20px] font-black leading-tight text-ctext">مدیران کل</h2>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-csuccess/40 bg-csuccess/10 px-2.5 py-1 text-[11px] font-bold text-csuccess">
                <span className="h-1.5 w-1.5 rounded-full bg-csuccess pulse-dot" aria-hidden />
                زنده
              </span>
            </div>

            {directors.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-cborder px-4 py-8 text-center text-[13px] font-bold text-cmuted">
                مدیری برای نمایش نیست
              </p>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {directors.map(({ person: p, state: st }) => {
                  const isMeeting = st.state === "meeting";
                  const isOut = st.state === "out";
                  const pill = isMeeting
                    ? { bg: "bg-cdanger/10", color: "text-cdanger", dot: "bg-cdanger", label: "در جلسه" }
                    : isOut
                      ? { bg: "bg-cmuted/10", color: "text-cmuted", dot: "bg-cmuted", label: "خارج" }
                      : { bg: "bg-csuccess/10", color: "text-csuccess", dot: "bg-csuccess", label: "آزاد" };
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl border p-3 ${
                        isMeeting
                          ? "border-cdanger/25 bg-cdanger/5"
                          : isOut
                            ? "border-cborder bg-ccard2"
                            : "border-csuccess/20 bg-csuccess/5"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <Avatar name={p.name} color={p.color} src={p.photo ?? undefined} size={64} />
                          <span className={`absolute -bottom-0.5 left-0 h-3.5 w-3.5 rounded-full border-2 border-ccard ${pill.dot}`} aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-[15px] font-extrabold text-ctext">{p.name}</h3>
                          <p className="truncate text-[11.5px] text-cmuted">{p.roleTitle}</p>
                        </div>
                        <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-extrabold ${pill.bg} ${pill.color}`}>
                          <span className={`h-1 w-1 rounded-full ${pill.dot}`} aria-hidden />
                          {pill.label}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-bold text-csoft">
                        <Clock3 size={12} aria-hidden />
                        <span className="num truncate">{st.text}</span>
                      </div>
                      {st.meetingTitle && (
                        <p className="mt-1 truncate text-[12.5px] font-bold text-ctext" title={st.meetingTitle}>
                          {st.meetingTitle}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-5 border-t border-cborder pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-extrabold text-ctext">جلسات امروز</h3>
                <button
                  type="button"
                  onClick={() => onNavigate("meetings")}
                  className="flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[12.5px] font-bold text-cprimary transition-opacity hover:opacity-80"
                >
                  همهٔ جلسات
                  <ArrowLeft size={13} aria-hidden />
                </button>
              </div>
              {todayMeetings.length === 0 ? (
                <p className="mt-2 rounded-xl bg-ccard2 px-3 py-3 text-center text-[12.5px] font-bold text-cmuted">
                  جلسه‌ای برای امروز ثبت نشده است
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {todayMeetings.slice(0, 3).map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate("meetings")}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/40"
                      >
                        <span className="num shrink-0 rounded-lg bg-cprimary-soft px-2 py-1 text-[11.5px] font-extrabold text-cprimary">
                          {fmtTime(m.start)}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ctext">{m.title}</span>
                        <span className="num shrink-0 text-[11px] text-cmuted">{fmtTime(m.end)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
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

function StatTile({
  icon,
  label,
  value,
  hint,
  tone = "neutral",
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: number | string | undefined;
  hint?: string;
  tone?: Tone;
  onClick: () => void;
}) {
  const t = TONES[tone];
  const shown = value === undefined ? "—" : typeof value === "number" ? toFa(value) : value;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[116px] cursor-pointer flex-col rounded-[22px] border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: t.soft, color: t.color }} aria-hidden>
          {icon}
        </span>
        <ArrowLeft size={15} className="text-cmuted opacity-0 transition group-hover:opacity-100" aria-hidden />
      </div>
      <div className="mt-auto">
        <span className="num block text-[36px] font-black leading-none tracking-tight" style={{ color: t.color }}>
          {shown}
        </span>
        <span className="mt-1 block truncate text-[12.5px] font-bold text-csoft">{label}</span>
        <span className="mt-0.5 block truncate text-[11px] text-cmuted">{hint ?? ""}</span>
      </div>
    </button>
  );
}

function ShortcutChip({
  icon,
  label,
  tone,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  tone: Tone;
  onClick: () => void;
}) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-ccard2 px-2.5 py-2 text-right transition-colors hover:bg-ccard2/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cprimary"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: t.soft, color: t.color }} aria-hidden>
        {icon}
      </span>
      <span className="truncate text-[12px] font-bold text-csoft">{label}</span>
    </button>
  );
}

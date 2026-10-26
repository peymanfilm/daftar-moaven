"use client";

// صفحه اصلی — Material Design 3
//  ۱) گوشه‌های گرد M3 (28px Container, 16px Elements, Full-Rounded Buttons)
//  ۲) Surface Tint برای elevation (بدون سایه)
//  ۳) تاچ تارگت ≥48px
//  ۴) State Layer برای تعاملات
//  ۵) M3 Typography Scale
//  ۶) M3 Icon Container (Tonal Circle)

import { useMemo } from "react";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  ListChecks,
  Moon,
  Plane,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { dateToKey, diffDaysKeys, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtNow, fmtTime, toFa } from "@/lib/format";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { REFRESH_INTERVAL_FAST, MINUTES_PER_DAY } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { useGreeting } from "@/hooks/use-greeting";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import type { Assignment, Meeting } from "@/lib/types";
import type { Tab } from "./BottomNav";

/** کاشی فشرده لانچر — M3 Icon Button با Tonal Container */
function Tile({
  title,
  icon: Icon,
  color,
  badge,
  onClick,
}: {
  title: string;
  icon: React.ElementType;
  color: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-3 rounded-2xl border border-cborder bg-ccard px-2 py-4 transition-all active:scale-[0.96] min-h-[100px]"
      aria-label={`ورود به ${title}`}
    >
      {/* M3 Tonal Icon Container */}
      <span
        className="relative flex h-12 w-12 items-center justify-center rounded-full"
        style={{
          background: `color-mix(in srgb, ${color} 15%, transparent)`,
          color: color,
        }}
      >
        <Icon size={22} strokeWidth={1.8} />
        {/* M3 Badge */}
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
            style={{ background: color }}
          >
            {toFa(badge > 9 ? "۹+" : badge)}
          </span>
        )}
      </span>
      <span className="w-full truncate text-center text-[11px] font-medium text-ctext">
        {title}
      </span>
    </button>
  );
}

/** M3 Stats Card */
function StatCard({
  value,
  label,
  accent,
  pulse,
  color,
}: {
  value: string;
  label: string;
  accent?: string;
  pulse?: boolean;
  color?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-3 py-3">
      <span
        className={"num text-[18px] font-semibold text-ctext " + (pulse ? "pulse-dot" : "")}
        style={accent ? { color: color } : undefined}
      >
        {value}
      </span>
      <span className="mt-1 text-[10px] font-medium text-cmuted">{label}</span>
    </div>
  );
}

export function HomeScreen({ onOpen, onOpenTrip }: { onOpen: (t: Tab) => void; onOpenTrip: () => void }) {
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const notifs = useApp((s) => s.notifs);
  const missions = useApp((s) => s.missions);
  const theme = useApp((s) => s.settings.theme);
  const updateSettings = useApp((s) => s.updateSettings);

  const now = useLiveDate(REFRESH_INTERVAL_FAST);

  const todayKey = dateToKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const greeting = useGreeting();

  // جلسات امروز
  const todayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === todayKey && m.type !== "internal_training")
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  const firstMeeting = todayMeetings[0];
  const nextMeeting = todayMeetings.find((m) => m.end > nowMin);

  // نماز
  const todayPrayers = useMemo(
    () =>
      meetings
        .filter((m: Meeting) => m.dateKey === todayKey && m.type === "internal_training")
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  const prayer = todayPrayers.find((m) => m.end > nowMin) ?? todayPrayers[todayPrayers.length - 1];

  // تکالیف
  const liveAssignments = useMemo(
    () => assignments.filter((a: Assignment) => a.status !== "archived"),
    [assignments],
  );
  const briefAssignments = useMemo(() => {
    const over = (a: Assignment) =>
      diffDaysKeys(a.deadlineDateKey, todayKey) * MINUTES_PER_DAY + (a.deadlineMin - nowMin);
    return [...liveAssignments].sort((a, b) => over(a) - over(b)).slice(0, 3);
  }, [liveAssignments, todayKey, nowMin]);
  const followupCount = useMemo(
    () =>
      assignments.filter((a: Assignment) => {
        if (a.status === "awaiting_ext" || a.status === "awaiting_closure") return true;
        return (
          a.status === "active" &&
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + (a.deadlineMin - nowMin) < 0
        );
      }).length,
    [assignments, todayKey, nowMin],
  );
  const unread = notifs.filter((n) => !n.read).length;

  // ماموریت
  const mission = useMissionBanner(missions);
  const missionMeetings = mission ? meetings.filter((m) => m.missionId === mission.id).length : 0;
  const missionAssignments = mission
    ? assignments.filter((a) => a.missionId === mission.id && a.status !== "archived").length
    : 0;

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">

        {/* ===== HEADER — M3 Top App Bar ===== */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* M3 Logo Container — Building Icon */}
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cprimary-soft">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <path d="M9 22v-4h6v4" />
                <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
              </svg>
            </div>
            <span className="text-[14px] font-medium text-ctext">دفتر معاونت</span>
          </div>
          <div className="flex items-center gap-2">
            {/* Notification Bell — M3 Icon Button */}
            <button
              onClick={() => onOpen("notifications")}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-cborder bg-ccard text-cmuted transition-all active:scale-95"
              aria-label="اعلان‌ها"
            >
              <Bell size={20} />
              {unread > 0 && (
                <span
                  className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                  style={{ background: "var(--danger)" }}
                >
                  {toFa(unread > 9 ? "۹+" : unread)}
                </span>
              )}
            </button>
            {/* Theme Toggle — M3 Icon Button */}
            <button
              onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-cborder bg-ccard text-cmuted transition-all active:scale-95"
              aria-label={theme === "dark" ? "پوسته روشن" : "پوسته تیره"}
            >
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>

        {/* ===== GREETING — M3 Display Style ===== */}
        <section className="mt-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-cmuted">{greeting}،</p>
            <h1 className="mt-1 text-[20px] font-medium text-ctext leading-7">
              مسئول دفتر معاونت
            </h1>
          </div>
          <div className="shrink-0 text-left">
            <p className="num text-[28px] font-medium text-cprimary leading-none">{fmtNow(now)}</p>
            <p className="mt-1 whitespace-nowrap text-[11px] font-medium text-cmuted">
              {fmtJFull(todayKey)}
            </p>
          </div>
        </section>

        {/* ===== TODAY'S MEETINGS — M3 Card ===== */}
        <section className="mt-5 rounded-3xl border border-cborder bg-ccard px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-cprimary-soft">
                <CalendarDays size={18} className="text-cprimary" />
              </div>
              <h2 className="text-[13px] font-medium text-ctext">جلسات امروز</h2>
            </div>
            <button
              onClick={() => onOpen("dashboard")}
              className="flex items-center gap-1 text-[11px] font-medium text-cprimary"
              aria-label="ورود به تقویم من"
            >
              تقویم من
              <ChevronLeft size={14} aria-hidden />
            </button>
          </div>

          {todayMeetings.length === 0 ? (
            <p className={"py-3 text-center text-[11px] font-medium text-cmuted" + (prayer ? " pb-2" : "")}>
              {prayer ? "امروز جلسه اداری ثبت نشده است" : "امروز جلسه‌ای ثبت نشده است"}
            </p>
          ) : (
            <>
              {/* M3 Stats Row */}
              <div className="flex items-stretch rounded-2xl border border-cborder bg-ccard2">
                <div className="flex-1 border-l border-cborder">
                  <StatCard value={toFa(todayMeetings.length)} label="تعداد جلسات" />
                </div>
                <div className="flex-1 border-l border-cborder">
                  <StatCard
                    value={firstMeeting ? fmtTime(firstMeeting.start) : "—"}
                    label="اولین جلسه"
                  />
                </div>
                <div className="flex-1">
                  <StatCard
                    value={nextMeeting ? fmtTime(nextMeeting.start) : "—"}
                    label="جلسه بعدی"
                    accent="var(--primary)"
                    pulse={!!nextMeeting}
                  />
                </div>
              </div>
            </>
          )}

          {/* Prayer Banner — M3 Tonal Surface */}
          {prayer && (
            <button
              onClick={() => onOpen("dashboard")}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-right transition-all active:scale-[0.98]"
              style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
              aria-label={"نماز و اذان، " + prayer.title}
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                style={{ background: "var(--free)", color: "white" }}
              >
                <PrayerMark size={16} />
              </div>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-ctext">{prayer.title}</span>
                <span className="num mt-0.5 block text-[10px] font-medium" style={{ color: "var(--free)" }}>
                  نماز و اذان · {fmtTime(prayer.start)} تا {fmtTime(prayer.end)}
                </span>
              </span>
              <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
            </button>
          )}
        </section>

        {/* ===== ASSIGNMENTS — M3 Card ===== */}
        <section className="mt-4 rounded-3xl border border-cborder bg-ccard px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500/15">
                <ClipboardList size={18} className="text-indigo-500" />
              </div>
              <h2 className="text-[13px] font-medium text-ctext">مصوبات</h2>
            </div>
            <span className="num rounded-full bg-indigo-500/15 px-2.5 py-1 text-[10px] font-medium text-indigo-500">
              {toFa(liveAssignments.length)} فعال
            </span>
          </div>

          {briefAssignments.length === 0 ? (
            <p className="py-3 text-center text-[11px] font-medium text-cmuted">
              تکلیف فعالی وجود ندارد
            </p>
          ) : (
            <div className="space-y-1">
              {briefAssignments.map((a) => {
                const dli = deadlineInfo(a, now);
                return (
                  <div key={a.id} className="border-b border-cborder/50 py-2.5 last:border-b-0">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-ctext">
                        {a.title}
                      </span>
                      <span
                        className={"num shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium " + deadlineChipClass(dli.tone)}
                      >
                        {dli.text}
                      </span>
                    </div>
                    {/* Progress — M3 Linear Progress */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ccard2">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${a.progress}%`, background: "var(--indigo)" }}
                        />
                      </div>
                      <span className="num shrink-0 text-[10px] font-medium text-cmuted w-10 text-left">
                        {toFa(a.progress)}٪
                      </span>
                    </div>
                    {a.lastAction && (
                      <p className="mt-1 text-[10px] font-medium text-cmuted truncate">
                        آخرین نتیجه: {a.lastAction}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* M3 Filled Tonal Button */}
          <button
            onClick={() => onOpen("assignments")}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-cprimary-soft py-3 text-[12px] font-medium text-cprimary transition-all active:scale-[0.98] min-h-[48px]"
          >
            مشاهده کارتابل مصوبات
            <ChevronLeft size={16} aria-hidden />
          </button>
        </section>

        {/* ===== MISSION BANNER — M3 Card ===== */}
        <button
          onClick={() => (mission ? onOpenTrip() : onOpen("missions"))}
          className="mt-4 flex w-full items-center gap-3 rounded-3xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-all active:scale-[0.98] min-h-[72px]"
          aria-label={mission ? "ورود به حالت سفر" : "ورود به ماموریت‌ها"}
        >
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            style={{ background: "color-mix(in srgb, var(--indigo) 15%, transparent)", color: "var(--indigo)" }}
          >
            <Plane size={20} strokeWidth={1.8} />
          </div>
          <span className="min-w-0 flex-1">
            {mission ? (
              <>
                <span className="block truncate text-[13px] font-medium text-ctext">
                  {mission.title} — {mission.destination}
                </span>
                <span className="num mt-0.5 block truncate text-[10.5px] font-medium text-cmuted">
                  {fmtJDate(mission.startDateKey, { withYear: false })} تا{" "}
                  {fmtJDate(mission.endDateKey, { withYear: false })} · {toFa(missionMeetings)} جلسه ·{" "}
                  {toFa(missionAssignments)} تکلیف
                </span>
              </>
            ) : (
              <>
                <span className="block text-[13px] font-medium text-ctext">ماموریت‌ها</span>
                <span className="mt-0.5 block text-[10.5px] font-medium text-cmuted">
                  ثبت سفر و مدیریت جلسات و کارهای آن
                </span>
              </>
            )}
          </span>
          {mission ? (
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-medium"
              style={{ background: "color-mix(in srgb, var(--indigo) 15%, transparent)", color: "var(--indigo)" }}
            >
              {mission.startDateKey <= todayKey ? "در حال انجام" : "پیش‌رو"}
            </span>
          ) : (
            <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
          )}
        </button>

        {/* ===== MODULES SECTION ===== */}
        <div className="mb-3 mt-6">
          <h2 className="text-[14px] font-medium text-ctext">ماژول‌ها</h2>
        </div>

        {/* M3 Icon Tiles Grid */}
        <div className="grid grid-cols-3 gap-3">
          <Tile
            title="تقویم من"
            icon={LayoutGrid}
            color="var(--primary)"
            onClick={() => onOpen("dashboard")}
          />
          <Tile
            title="مصوبات"
            icon={ClipboardList}
            color="var(--indigo)"
            badge={liveAssignments.length}
            onClick={() => onOpen("assignments")}
          />
          <Tile
            title="ماموریت‌ها"
            icon={Plane}
            color="var(--indigo)"
            onClick={() => onOpen("missions")}
          />
          <Tile
            title="پیگیری‌ها"
            icon={ListChecks}
            color="var(--warn)"
            badge={followupCount}
            onClick={() => onOpen("followups")}
          />
          <Tile
            title="اعلان‌ها"
            icon={Bell}
            color="var(--cyan)"
            badge={unread}
            onClick={() => onOpen("notifications")}
          />
          <Tile
            title="مدیران"
            icon={Users}
            color="var(--success)"
            onClick={() => onOpen("status")}
          />
        </div>

        {/* ===== SETTINGS SHORTCUT — M3 List Item Style ===== */}
        <button
          onClick={() => onOpen("settings")}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-all active:scale-[0.98] min-h-[56px]"
          aria-label="ورود به تنظیمات"
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            style={{ background: "color-mix(in srgb, var(--cyan) 15%, transparent)", color: "var(--cyan)" }}
          >
            <Settings size={18} strokeWidth={1.8} />
          </div>
          <span className="min-w-0 flex-1 text-[13px] font-medium text-ctext">تنظیمات</span>
          <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
        </button>
      </div>
    </div>
  );
}

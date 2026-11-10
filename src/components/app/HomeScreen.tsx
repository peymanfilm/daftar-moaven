"use client";

// صفحهٔ خانه — کنسول روزانهٔ مسئول دفتر
//
// زبان طراحی: کاملاً تخت (بدون سایه و گرادیان)؛ عمق فقط با border و رنگ نرمِ
// توکن‌محور. سلسله‌مراتب اسکن‌محور:
//   ۱) نوار بالای برنامه: نشان + نام + اعلان‌ها + پوسته
//   ۲) کارت خوش‌آمد: سلام + ساعت زنده + «نبض امروز» (چهار سنجهٔ فشرده)
//   ۳) رویدادها امروز (سه آمار + بنر نماز + پیوند همهٔ رویدادها)
//   ۴) تکالیف (فشرده + پیشرفت + میان‌بر کارتابل)
//   ۵) بنر ماموریت
//   ۶) شبکهٔ ماژول‌ها
//   ۷) میان‌بر تنظیمات
//
// همهٔ قابلیت‌های پیشین حفظ شده‌اند؛ اعلان‌ها فقط از نشان بالای صفحه در دسترس است.

import { useMemo } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  ListChecks,
  Moon,
  Plane,
  Settings,
  Sun,
  Timer,
  Users,
} from "lucide-react";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { diffDaysKeys, fmtJDate, fmtJFull } from "@/lib/jalali";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { fmtTime, toFa } from "@/lib/format";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { REFRESH_INTERVAL_FAST, MINUTES_PER_DAY } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { useGreeting } from "@/hooks/use-greeting";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import type { Assignment, Meeting } from "@/lib/types";
import type { Tab } from "./BottomNav";

/** پالت معنایی توکن‌محور — رنگ‌ها فقط از متغیرهای تم می‌آیند */
const C = {
  primary: "var(--primary)",
  indigo: "var(--indigo)",
  cyan: "var(--cyan)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
} as const;

/** لایهٔ تُنال تخت: رنگ متن + پس‌زمینهٔ نرمِ هم‌خانواده (بدون hex و سایه) */
function tonal(color: string): { color: string; background: string } {
  return { color, background: `color-mix(in srgb, ${color} 14%, transparent)` };
}

/** دقیقه‌های باقی‌مانده تا مهلت تکلیف (منفی = گذشته) */
function remainingMinutes(a: Assignment, todayKey: string, nowMin: number): number {
  return diffDaysKeys(a.deadlineDateKey, todayKey) * MINUTES_PER_DAY + (a.deadlineMin - nowMin);
}

/** سنجهٔ فشردهٔ نبض امروز */
function Pulse({
  icon: Icon,
  label,
  value,
  color,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[68px] cursor-pointer flex-col items-start gap-1.5 rounded-xl border border-cborder bg-ccard2 px-2.5 py-2.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.97]"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(color)}>
        <Icon size={15} strokeWidth={2} />
      </span>
      <span className="num text-[18.5px] font-extrabold leading-none">{toFa(value)}</span>
      <span className="line-clamp-2 w-full text-[11.5px] font-bold leading-[1.2] text-cmuted">{label}</span>
    </button>
  );
}

/** سرصفحهٔ کارت: آیکون تُنال + عنوان + کنش */
function CardHead({
  icon: Icon,
  color,
  title,
  action,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={tonal(color)}>
          <Icon size={16} strokeWidth={2} />
        </span>
        <h2 className="text-[15px] font-extrabold text-ctext">{title}</h2>
      </div>
      {action}
    </div>
  );
}

/** خانهٔ سنجه در نوار سه‌ستونه */
function StatCard({ value, label, color, live }: { value: string; label: string; color?: string; live?: boolean }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-2 py-3">
      <span className="flex items-center gap-1.5">
        <span className="num text-[19px] font-extrabold leading-none" style={color ? { color } : undefined}>
          {value}
        </span>
        {live && <span className="h-1.5 w-1.5 rounded-full pulse-dot" style={{ background: "var(--primary)" }} />}
      </span>
      <span className="mt-1.5 text-[12px] font-bold text-cmuted">{label}</span>
    </div>
  );
}

/** کاشی لانچر ماژول */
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
      className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-2 py-4 transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.96]"
      aria-label={`ورود به ${title}`}
    >
      <span className="relative flex h-12 w-12 items-center justify-center rounded-full" style={tonal(color)}>
        <Icon size={22} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white"
            style={{ background: color }}
          >
            {toFa(badge > 9 ? "۹+" : badge)}
          </span>
        )}
      </span>
      <span className="w-full truncate text-center text-[13px] font-bold text-ctext">{title}</span>
    </button>
  );
}

export function HomeScreen({
  onOpen,
  onOpenTrip,
  onOpenDirectors,
}: {
  onOpen: (t: Tab) => void;
  onOpenTrip: () => void;
  onOpenDirectors: () => void;
}) {
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const notifs = useApp((s) => s.notifs);
  const missions = useApp((s) => s.missions);
  const theme = useApp((s) => s.settings.theme);
  const updateSettings = useApp((s) => s.updateSettings);
  // تغییر پوسته از اینجا با PATCH تنظیمات انجام می‌شود — فقط دفتر مجاز است
  const me = useMe();
  const isOffice = isAdminRole(me);

  const now = useLiveDate(REFRESH_INTERVAL_FAST);

  const todayKey = dayKeyInTz(now);
  const nowMin = minutesInDay(now);
  const greeting = useGreeting();

  // رویدادها امروز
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
  const overdueCount = useMemo(
    () =>
      assignments.filter(
        (a: Assignment) => a.status === "active" && remainingMinutes(a, todayKey, nowMin) < 0,
      ).length,
    [assignments, todayKey, nowMin],
  );
  const dueSoonCount = useMemo(
    () =>
      assignments.filter((a: Assignment) => {
        if (a.status !== "active") return false;
        const mins = remainingMinutes(a, todayKey, nowMin);
        return mins >= 0 && mins <= 2 * MINUTES_PER_DAY;
      }).length,
    [assignments, todayKey, nowMin],
  );
  const awaitingCount = useMemo(
    () =>
      assignments.filter(
        (a: Assignment) => a.status === "awaiting_ext" || a.status === "awaiting_closure",
      ).length,
    [assignments],
  );
  const unread = notifs.filter((n) => !n.read).length;

  // موارد نیازمند اقدام فوری: تأخیردار، در انتظار تصمیم، نزدیک مهلت (حداکثر ۳ مورد)
  const urgent = useMemo(() => {
    const rank = (a: Assignment) => {
      if (a.status === "awaiting_ext" || a.status === "awaiting_closure") return 0;
      const mins = remainingMinutes(a, todayKey, nowMin);
      if (a.status === "active" && mins < 0) return 1;
      if (a.status === "active" && mins <= 2 * MINUTES_PER_DAY) return 2;
      return 3;
    };
    return assignments
      .filter((a) => a.status !== "archived" && rank(a) < 3)
      .sort((a, b) => rank(a) - rank(b) || remainingMinutes(a, todayKey, nowMin) - remainingMinutes(b, todayKey, nowMin))
      .slice(0, 3);
  }, [assignments, todayKey, nowMin]);

  // ماموریت
  const mission = useMissionBanner(missions);
  const missionMeetings = mission ? meetings.filter((m) => m.missionId === mission.id).length : 0;
  const missionAssignments = mission
    ? assignments.filter((a) => a.missionId === mission.id && a.status !== "archived").length
    : 0;

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">

        {/* ===== ۱) نوار بالای برنامه ===== */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <path d="M9 22v-4h6v4" />
                <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-extrabold leading-5 text-ctext">دفتر معاونت</p>
              <p className="text-[12.5px] font-bold text-cmuted">سامانهٔ کارساز</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpen("notifications")}
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-95"
              aria-label="اعلان‌ها"
            >
              <Bell size={20} />
              {unread > 0 && (
                <span
                  className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white"
                  style={{ background: C.danger }}
                >
                  {toFa(unread > 9 ? "۹+" : unread)}
                </span>
              )}
            </button>
            {isOffice && (
              <button
                onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-95"
                aria-label={theme === "dark" ? "پوستهٔ روشن" : "پوستهٔ تیره"}
              >
                {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
              </button>
            )}
          </div>
        </header>

        {/* ===== ۲) کارت خوش‌آمد + نبض امروز ===== */}
        <section className="mt-5 rounded-2xl border border-cborder bg-ccard p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-cmuted">{greeting}،</p>
              <h1 className="mt-1 text-[20px] font-extrabold leading-7 text-ctext">مسئول دفتر معاونت</h1>
            </div>
            <div className="shrink-0 text-left">
              <p className="num text-[27px] font-extrabold leading-none text-cprimary">{fmtTime(nowMin)}</p>
              <p className="mt-1 whitespace-nowrap text-[12.5px] font-bold text-cmuted">{fmtJFull(todayKey)}</p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-4 gap-2">
            <Pulse
              icon={CalendarDays}
              label="رویدادها امروز"
              value={todayMeetings.length}
              color={C.primary}
              onClick={() => onOpen("dashboard")}
            />
            <Pulse
              icon={Timer}
              label="نزدیک مهلت"
              value={dueSoonCount}
              color={C.warn}
              onClick={() => onOpen("assignments")}
            />
            <Pulse
              icon={AlertTriangle}
              label="تأخیردار"
              value={overdueCount}
              color={C.danger}
              onClick={() => onOpen("followups")}
            />
            <Pulse
              icon={CheckCircle2}
              label="در انتظار"
              value={awaitingCount}
              color={C.success}
              onClick={() => onOpen("followups")}
            />
          </div>
        </section>

        {/* ===== ۲.۵) دو مدخل اصلی: تکالیف و رویدادها ===== */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            onClick={() => onOpen("assignments")}
            className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
            aria-label={`ورود به تکالیف — ${toFa(liveAssignments.length)} تکلیف فعال`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={tonal(C.indigo)}>
              <ClipboardList size={20} strokeWidth={1.9} />
            </span>
            <span className="mt-2 flex w-full items-end justify-between gap-2">
              <span className="text-[15px] font-extrabold text-ctext">تکالیف</span>
              <span className="num text-[20px] font-extrabold leading-none" style={{ color: C.indigo }}>
                {toFa(liveAssignments.length)}
              </span>
            </span>
            <span className="mt-0.5 text-[12px] font-bold text-cmuted">
              {overdueCount > 0 ? `${toFa(overdueCount)} دارای تأخیر` : "بدون تأخیر"}
            </span>
          </button>

          <button
            onClick={() => onOpen("dashboard")}
            className="flex min-h-[96px] flex-col items-start justify-between rounded-2xl border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
            aria-label={`ورود به رویدادها — ${toFa(todayMeetings.length)} رویداد امروز`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={tonal(C.primary)}>
              <CalendarDays size={20} strokeWidth={1.9} />
            </span>
            <span className="mt-2 flex w-full items-end justify-between gap-2">
              <span className="text-[15px] font-extrabold text-ctext">رویدادها</span>
              <span className="num text-[20px] font-extrabold leading-none" style={{ color: C.primary }}>
                {toFa(todayMeetings.length)}
              </span>
            </span>
            <span className="mt-0.5 text-[12px] font-bold text-cmuted">
              {nextMeeting ? `رویدادٔ بعدی ${fmtTime(nextMeeting.start)}` : "رویداد‌ای در پیش نیست"}
            </span>
          </button>
        </div>

        {/* ===== ۲.۶) نیازمند اقدام فوری ===== */}
        {urgent.length > 0 && (
          <section className="mt-4 rounded-2xl border border-cborder bg-ccard p-4">
            <CardHead
              icon={AlertTriangle}
              color={C.danger}
              title="نیازمند اقدام فوری"
              action={
                <button
                  onClick={() => onOpen("assignments")}
                  className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-[13px] font-bold text-cprimary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
                  aria-label="مشاهدهٔ همهٔ تکالیف"
                >
                  همه
                  <ChevronLeft size={14} aria-hidden />
                </button>
              }
            />
            <ul className="space-y-2">
              {urgent.map((a) => {
                const dli = deadlineInfo(a, now);
                const pending = a.status === "awaiting_ext" || a.status === "awaiting_closure";
                return (
                  <li key={a.id}>
                    <button
                      onClick={() => onOpen("assignments")}
                      className="flex w-full items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40"
                    >
                      <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-ctext">{a.title}</span>
                      <span
                        className={
                          "num shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (pending ? "bg-cwarning/10 text-cwarn" : deadlineChipClass(dli.tone))
                        }
                      >
                        {pending ? "در انتظار تصمیم" : dli.text}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {/* ===== ۳) رویدادها امروز ===== */}
        <section className="mt-4 rounded-2xl border border-cborder bg-ccard p-4">
          <CardHead
            icon={CalendarDays}
            color={C.primary}
            title="رویدادها امروز"
            action={
              <button
                onClick={() => onOpen("dashboard")}
                className="flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[13px] font-bold text-cprimary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
                aria-label="مشاهدهٔ همهٔ رویدادها"
              >
                همهٔ رویدادها
                <ChevronLeft size={14} aria-hidden />
              </button>
            }
          />

          {todayMeetings.length === 0 ? (
            <p className="py-2 text-center text-[13px] font-medium text-cmuted">
              {prayer ? "امروز رویدادٔ اداری ثبت نشده است" : "امروز رویداد‌ای ثبت نشده است"}
            </p>
          ) : (
            <div className="flex items-stretch rounded-xl border border-cborder bg-ccard2">
              <div className="flex flex-1 border-l border-cborder">
                <StatCard value={toFa(todayMeetings.length)} label="تعداد رویدادها" />
              </div>
              <div className="flex flex-1 border-l border-cborder">
                <StatCard value={firstMeeting ? fmtTime(firstMeeting.start) : "—"} label="اولین رویداد" />
              </div>
              <div className="flex flex-1">
                <StatCard
                  value={nextMeeting ? fmtTime(nextMeeting.start) : "—"}
                  label="رویدادٔ بعدی"
                  color={nextMeeting ? C.primary : undefined}
                  live={!!nextMeeting}
                />
              </div>
            </div>
          )}

          {prayer && (
            <button
              onClick={() => onOpen("dashboard")}
              className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-right transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
              style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
              aria-label={"نماز و اذان، " + prayer.title}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
                style={{ background: "var(--free)" }}
              >
                <PrayerMark size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold text-ctext">{prayer.title}</span>
                <span className="num mt-0.5 block text-[12px] font-bold" style={{ color: "var(--free)" }}>
                  نماز و اذان · {fmtTime(prayer.start)} تا {fmtTime(prayer.end)}
                </span>
              </span>
              <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
            </button>
          )}
        </section>

        {/* ===== ۵) بنر ماموریت ===== */}
        <button
          onClick={() => (mission ? onOpenTrip() : onOpen("missions"))}
          className="mt-4 flex min-h-[72px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
          aria-label={mission ? "ورود به حالت سفر" : "ورود به ماموریت‌ها"}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={tonal(C.indigo)}>
            <Plane size={20} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            {mission ? (
              <>
                <span className="block truncate text-[15px] font-extrabold text-ctext">
                  {mission.title} — {mission.destination}
                </span>
                <span className="num mt-0.5 block truncate text-[12.5px] font-medium text-cmuted">
                  {fmtJDate(mission.startDateKey, { withYear: false })} تا{" "}
                  {fmtJDate(mission.endDateKey, { withYear: false })} · {toFa(missionMeetings)} رویداد ·{" "}
                  {toFa(missionAssignments)} تکلیف
                </span>
              </>
            ) : (
              <>
                <span className="block text-[15px] font-extrabold text-ctext">ماموریت‌ها</span>
                <span className="mt-0.5 block text-[12.5px] font-medium text-cmuted">
                  ثبت ماموریت و مدیریت رویدادها و کارهای آن
                </span>
              </>
            )}
          </span>
          {mission ? (
            <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold" style={tonal(C.indigo)}>
              {mission.startDateKey <= todayKey ? "در حال انجام" : "پیش‌رو"}
            </span>
          ) : (
            <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
          )}
        </button>

        {/* ===== ۶) شبکهٔ ماژول‌ها ===== */}
        <div className="mb-3 mt-6 flex items-center gap-2">
          <LayoutGrid size={15} className="text-cmuted" aria-hidden />
          <h2 className="text-[16px] font-extrabold text-ctext">ماژول‌ها</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Tile title="ماموریت‌ها" icon={Plane} color={C.indigo} onClick={() => onOpen("missions")} />
          <Tile
            title="پیگیری‌ها"
            icon={ListChecks}
            color={C.warn}
            badge={overdueCount + awaitingCount}
            onClick={() => onOpen("followups")}
          />
          {/* رویدادهای تفکیک‌شدهٔ هر مدیرکل — از صفحهٔ رویدادها به اینجا منتقل شد
              (جایگزین کاشی تکراری «تقویم»؛ ورود اصلی رویدادها همان کارت بالای صفحه است) */}
          <Tile
            title="مدیران کل"
            icon={Users}
            color={C.cyan}
            onClick={onOpenDirectors}
          />
          <Tile title="اعلان‌ها" icon={Bell} color={C.danger} badge={unread} onClick={() => onOpen("notifications")} />
        </div>

        {/* ===== ۷) میان‌بر تنظیمات ===== */}
        <button
          onClick={() => onOpen("settings")}
          className="mt-4 flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
          aria-label="ورود به تنظیمات"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={tonal(C.cyan)}>
            <Settings size={18} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1 text-[15px] font-bold text-ctext">تنظیمات</span>
          <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
        </button>
      </div>
    </div>
  );
}

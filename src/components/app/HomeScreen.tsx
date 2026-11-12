"use client";

// صفحهٔ خانه — کنسول روزانهٔ مسئول دفتر (بازطراحی برای خوانایی بهتر)
//
// زبان طراحی: کاملاً تخت (بدون سایه و گرادیان)؛ عمق فقط با border و رنگ نرمِ
// توکن‌محور. سلسله‌مراتب جدید اسکن‌محور — هر بخش یک کارت مستقل با فاصلهٔ یکنواخت:
//   ۱) نوار بالای برنامه: نشان + نام + اعلان‌ها + پوسته
//   ۲) نوار خوش‌آمد فشرده: سلام و نام + ساعت زنده و تاریخ
//   ۳) کارت لنگرِ «رویداد بعدی» — برجسته‌ترین عنصر صفحه
//   ۴) نبض امروز — چهار سنجه در یک کارت چهارتقسیمی (بدون جعبه در جعبه)
//   ۵) نیازمند اقدام فوری — حداکثر ۳ ردیف، فقط وقتی موردی وجود دارد
//   ۶) چیپ باریک نماز و اذان — فقط در روزهای دارای نماز
//   ۷) بنر ماموریت
//   ۸) شبکهٔ ماژول‌ها: تکالیف، رویدادها، ماموریت‌ها، پیگیری‌ها، مدیران کل،
//      اعلان‌ها + ردیف تمام‌عرض تنظیمات
//
// دو کارت بزرگ تکراری «تکالیف/رویدادها»ی نسخهٔ قبل با کاشی‌های شبکهٔ ماژول‌ها
// ادغام شدند تا صفحه سبک‌تر شود؛ همهٔ مقصدها و داده‌های واقعی حفظ شده‌اند.

import { useMemo } from "react";
import {
  AlertTriangle,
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
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { diffDaysKeys, fmtJDate, fmtJFull } from "@/lib/jalali";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { meetingTone, REFRESH_INTERVAL_FAST, MINUTES_PER_DAY } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { useGreeting } from "@/hooks/use-greeting";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import { MEETING_TYPE_LABEL, isPrayerMeeting } from "@/lib/types";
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

/** سنجهٔ نبض امروز — خانه‌ای از نوار چهارستونهٔ یک‌کارته؛ رنگ فقط وقتی مقدار > صفر */
function Kpi({
  label,
  value,
  color,
  onClick,
}: {
  label: string;
  value: number;
  color?: string;
  onClick: () => void;
}) {
  const activeColor = value > 0 && color ? color : undefined;
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-1.5 border-r border-cborder px-1 py-2.5 text-center transition-colors first:border-r-0 hover:bg-ccard2/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-cprimary/40 active:scale-[0.98]"
    >
      <span
        className={"num text-[18px] font-extrabold leading-none " + (activeColor ? "" : "text-cmuted")}
        style={activeColor ? { color: activeColor } : undefined}
      >
        {toFa(value)}
      </span>
      <span className="text-[10.5px] font-bold leading-[1.35] text-cmuted">{label}</span>
    </button>
  );
}

/** کاشی لانچر ماژول — آیکن تُنال مربع‌گرد + نشان تعداد در گوشه */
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
      aria-label={`ورود به ${title}`}
      className="flex h-[92px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-cborder bg-ccard px-2 transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      <span className="relative flex h-11 w-11 items-center justify-center rounded-xl" style={tonal(color)}>
        <Icon size={20} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10.5px] font-bold text-white"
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
  const displayName = me?.name?.trim() || "مسئول دفتر معاونت";

  const now = useLiveDate(REFRESH_INTERVAL_FAST);

  const todayKey = dayKeyInTz(now);
  const nowMin = minutesInDay(now);
  const greeting = useGreeting();

  // رویدادهای اداری امروز — فقط «نماز/اذان» (دادهٔ قدیمی) جدا می‌شود؛
  // بازدید درون‌سازمانی رویداد واقعی است و در همین فهرست می‌ماند
  const todayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === todayKey && !isPrayerMeeting(m))
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  // رویداد بعدی: اولین رویدادِ تمام‌نشدهٔ امروز — لغوشده‌ها هرگز «بعدی» حساب نمی‌شوند
  const nextMeeting = todayMeetings.find((m) => m.end > nowMin && m.status !== "cancelled");
  const nextOngoing = !!nextMeeting && nextMeeting.start <= nowMin;
  const nextTone = nextMeeting ? meetingTone(nextMeeting.type) : undefined;

  // نماز و اذان — فقط عناوین نماز/اذان (کلید قدیمی internal_training با «بازدید» مشترک است)
  const todayPrayers = useMemo(
    () =>
      meetings
        .filter((m: Meeting) => m.dateKey === todayKey && isPrayerMeeting(m))
        .sort((a: Meeting, b: Meeting) => a.start - b.start),
    [meetings, todayKey],
  );
  const prayer = todayPrayers.find((m) => m.end > nowMin) ?? todayPrayers[todayPrayers.length - 1];

  // تکالیف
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

  // موارد نیازمند اقدام فوری: در انتظار تصمیم، تأخیردار، نزدیک مهلت (حداکثر ۳ مورد)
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
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <path d="M9 22v-4h6v4" />
                <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-extrabold leading-5 text-ctext">دفتر معاونت</p>
              <p className="text-[12px] font-bold text-cmuted">سامانهٔ کارساز</p>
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

        <div className="mt-3 space-y-3">

          {/* ===== ۲) نوار خوش‌آمد فشرده ===== */}
          <section className="flex items-center justify-between gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-bold text-cmuted">{greeting}،</p>
              <h1 className="mt-0.5 truncate text-[15px] font-extrabold leading-6 text-ctext">{displayName}</h1>
            </div>
            <div className="shrink-0 text-left">
              <p className="num text-[22px] font-extrabold leading-none text-cprimary">{fmtTime(nowMin)}</p>
              <p className="mt-1 whitespace-nowrap text-[11.5px] font-bold text-cmuted">{fmtJFull(todayKey)}</p>
            </div>
          </section>

          {/* ===== ۳) کارت لنگر: رویداد بعدی ===== */}
          {nextMeeting && nextTone ? (
            <button
              onClick={() => onOpen("dashboard")}
              className="w-full cursor-pointer rounded-2xl border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
              aria-label={`رویداد بعدی: ${nextMeeting.title}، ساعت ${fmtTime(nextMeeting.start)} تا ${fmtTime(nextMeeting.end)}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: nextTone.color }} aria-hidden />
                  <span className="text-[11.5px] font-bold text-cmuted">
                    {nextOngoing ? "در حال انجام" : "رویداد بعدی"}
                  </span>
                </span>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold"
                  style={{ color: nextTone.color, background: nextTone.soft }}
                >
                  {MEETING_TYPE_LABEL[nextMeeting.type]}
                </span>
              </span>
              <span className="mt-2 line-clamp-2 block text-[16px] font-extrabold leading-6 text-ctext">
                {nextMeeting.title}
              </span>
              <span className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="num text-[18px] font-extrabold leading-none text-cprimary">
                  {fmtTime(nextMeeting.start)} تا {fmtTime(nextMeeting.end)}
                </span>
                {nextOngoing ? (
                  <span className="num flex items-center gap-1.5 text-[12px] font-bold text-csuccess">
                    <span className="h-1.5 w-1.5 rounded-full pulse-dot" style={{ background: "var(--success)" }} aria-hidden />
                    {fmtDuration(nextMeeting.end - nowMin)} تا پایان
                  </span>
                ) : (
                  <span className="num text-[12px] font-bold text-cmuted">
                    شروع ساعت {fmtTime(nextMeeting.start)}
                  </span>
                )}
              </span>
            </button>
          ) : (
            <section className="rounded-2xl border border-cborder bg-ccard p-4">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-cborder" aria-hidden />
                <span className="text-[11.5px] font-bold text-cmuted">رویداد بعدی</span>
              </div>
              <div className="mt-2 flex min-h-[44px] items-center justify-between gap-2">
                <p className="text-[13.5px] font-bold leading-5 text-csoft">برای امروز رویداد پیش‌رویی نیست</p>
                <button
                  onClick={() => onOpen("dashboard")}
                  className="flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-2 text-[12.5px] font-bold text-cprimary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
                  aria-label="مشاهدهٔ تقویم رویدادها"
                >
                  مشاهدهٔ تقویم
                  <ChevronLeft size={14} aria-hidden />
                </button>
              </div>
            </section>
          )}

          {/* ===== ۴) نبض امروز — چهار سنجه در یک کارت ===== */}
          <section className="rounded-2xl border border-cborder bg-ccard" aria-label="نبض امروز">
            <div className="grid grid-cols-4">
              <Kpi
                label="رویدادها امروز"
                value={todayMeetings.length}
                color={C.primary}
                onClick={() => onOpen("dashboard")}
              />
              <Kpi
                label="نزدیک مهلت"
                value={dueSoonCount}
                color={C.warn}
                onClick={() => onOpen("assignments")}
              />
              <Kpi
                label="تأخیردار"
                value={overdueCount}
                color={C.danger}
                onClick={() => onOpen("followups")}
              />
              <Kpi
                label="در انتظار تصمیم"
                value={awaitingCount}
                color={C.success}
                onClick={() => onOpen("followups")}
              />
            </div>
          </section>

          {/* ===== ۵) نیازمند اقدام فوری ===== */}
          {urgent.length > 0 && (
            <section className="rounded-2xl border border-cborder bg-ccard p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-ctext">
                  <AlertTriangle size={15} style={{ color: C.danger }} aria-hidden />
                  نیازمند اقدام فوری
                </h2>
                <button
                  onClick={() => onOpen("assignments")}
                  className="flex items-center gap-1 rounded-lg px-1.5 py-2 text-[12.5px] font-bold text-cprimary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
                  aria-label="مشاهدهٔ همهٔ تکالیف"
                >
                  همه
                  <ChevronLeft size={14} aria-hidden />
                </button>
              </div>
              <ul className="space-y-2">
                {urgent.map((a) => {
                  const dli = deadlineInfo(a, now);
                  const pending = a.status === "awaiting_ext" || a.status === "awaiting_closure";
                  return (
                    <li key={a.id}>
                      <button
                        onClick={() => onOpen("assignments")}
                        className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                      >
                        <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ctext">{a.title}</span>
                        {/* چیپ وضعیت: برای «در انتظار تصمیم» رنگ هشدار (اصلاح کلاس نامعتبر cwarning → cwarn) */}
                        <span
                          className={
                            "num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold " +
                            (pending ? "bg-cwarn/10 text-cwarn" : deadlineChipClass(dli.tone))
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

          {/* ===== ۶) چیپ باریک نماز و اذان ===== */}
          {prayer && (
            <button
              onClick={() => onOpen("dashboard")}
              className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2 text-right transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
              style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
              aria-label={"نماز و اذان، " + prayer.title}
            >
              <PrayerMark size={15} />
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ctext">{prayer.title}</span>
              <span className="num shrink-0 text-[12px] font-bold" style={{ color: "var(--free)" }}>
                {fmtTime(prayer.start)} تا {fmtTime(prayer.end)}
              </span>
            </button>
          )}

          {/* ===== ۷) بنر ماموریت ===== */}
          <button
            onClick={() => (mission ? onOpenTrip() : onOpen("missions"))}
            className="flex min-h-[64px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
            aria-label={mission ? "ورود به حالت سفر" : "ورود به ماموریت‌ها"}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={tonal(C.indigo)}>
              <Plane size={20} strokeWidth={1.8} />
            </span>
            <span className="min-w-0 flex-1">
              {mission ? (
                <>
                  <span className="block truncate text-[14px] font-extrabold leading-5 text-ctext">
                    {mission.title} — {mission.destination}
                  </span>
                  <span className="num mt-0.5 block truncate text-[11.5px] font-medium text-cmuted">
                    {fmtJDate(mission.startDateKey, { withYear: false })} تا{" "}
                    {fmtJDate(mission.endDateKey, { withYear: false })} · {toFa(missionMeetings)} رویداد ·{" "}
                    {toFa(missionAssignments)} تکلیف
                  </span>
                </>
              ) : (
                <>
                  <span className="block text-[14px] font-extrabold leading-5 text-ctext">ماموریت‌ها</span>
                  <span className="mt-0.5 block text-[11.5px] font-medium text-cmuted">
                    ثبت ماموریت و مدیریت رویدادها و کارهای آن
                  </span>
                </>
              )}
            </span>
            {mission ? (
              <span className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold" style={tonal(C.indigo)}>
                {mission.startDateKey <= todayKey ? "در حال انجام" : "پیش‌رو"}
              </span>
            ) : (
              <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
            )}
          </button>

          {/* ===== ۸) شبکهٔ ماژول‌ها ===== */}
          <section aria-label="ماژول‌ها">
            <div className="mb-2.5 flex items-center gap-1.5">
              <LayoutGrid size={14} className="text-cmuted" aria-hidden />
              <h2 className="text-[13.5px] font-extrabold text-ctext">ماژول‌ها</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Tile
                title="تکالیف"
                icon={ClipboardList}
                color={C.indigo}
                badge={awaitingCount}
                onClick={() => onOpen("assignments")}
              />
              <Tile
                title="رویدادها"
                icon={CalendarDays}
                color={C.primary}
                badge={todayMeetings.length}
                onClick={() => onOpen("dashboard")}
              />
              <Tile title="ماموریت‌ها" icon={Plane} color={C.indigo} onClick={() => onOpen("missions")} />
              <Tile
                title="پیگیری‌ها"
                icon={ListChecks}
                color={C.warn}
                badge={overdueCount + awaitingCount}
                onClick={() => onOpen("followups")}
              />
              {/* رویدادهای تفکیک‌شدهٔ هر مدیرکل — از صفحهٔ رویدادها به اینجا منتقل شده است */}
              <Tile title="مدیران کل" icon={Users} color={C.cyan} onClick={onOpenDirectors} />
              <Tile
                title="اعلان‌ها"
                icon={Bell}
                color={C.danger}
                badge={unread}
                onClick={() => onOpen("notifications")}
              />
              {/* ردیف تمام‌عرض تنظیمات */}
              <button
                onClick={() => onOpen("settings")}
                className="col-span-2 flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                aria-label="ورود به تنظیمات"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={tonal(C.cyan)}>
                  <Settings size={20} strokeWidth={1.9} />
                </span>
                <span className="min-w-0 flex-1 text-[13.5px] font-bold text-ctext">تنظیمات</span>
                <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
              </button>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}

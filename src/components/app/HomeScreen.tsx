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
import { Bell, Moon, Sun } from "lucide-react";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { diffDaysKeys, fmtJFull } from "@/lib/jalali";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { fmtTime, toFa } from "@/lib/format";
import { meetingTone, REFRESH_INTERVAL_FAST, MINUTES_PER_DAY } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { useGreeting } from "@/hooks/use-greeting";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import { isPrayerMeeting } from "@/lib/types";
import type { Assignment, Meeting } from "@/lib/types";
import type { Tab } from "./BottomNav";
import { C, Kpi } from "./HomeScreenParts";
import { MissionBanner, ModulesGrid, NextMeetingCard, UrgentSection } from "./HomeScreenSections";

/** دقیقه‌های باقی‌مانده تا مهلت تکلیف (منفی = گذشته) */
function remainingMinutes(a: Assignment, todayKey: string, nowMin: number): number {
  return diffDaysKeys(a.deadlineDateKey, todayKey) * MINUTES_PER_DAY + (a.deadlineMin - nowMin);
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
          <NextMeetingCard
            nextMeeting={nextMeeting}
            nextTone={nextTone}
            nextOngoing={nextOngoing}
            nowMin={nowMin}
            onOpen={onOpen}
          />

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
            <UrgentSection urgent={urgent} now={now} onOpen={onOpen} />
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
          <MissionBanner
            mission={mission}
            missionMeetings={missionMeetings}
            missionAssignments={missionAssignments}
            todayKey={todayKey}
            onOpenTrip={onOpenTrip}
            onOpen={onOpen}
          />

          {/* ===== ۸) شبکهٔ ماژول‌ها ===== */}
          <ModulesGrid
            todayMeetings={todayMeetings}
            awaitingCount={awaitingCount}
            overdueCount={overdueCount}
            unread={unread}
            onOpen={onOpen}
            onOpenDirectors={onOpenDirectors}
          />

        </div>
      </div>
    </div>
  );
}

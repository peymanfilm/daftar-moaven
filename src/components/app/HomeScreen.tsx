"use client";

// صفحه اصلی داشبوردی — وضعیت زنده جلسات و تکالیف + بنر ماموریت + کاشی‌های ماژول
// طراحی Flat (بدون گرادیان و سایه)، توکن‌محور، RTL، اعداد فارسی

import { useEffect, useMemo, useState } from "react";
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
import { Stat } from "@/components/dashboard/Stat";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import { useGreeting } from "@/hooks/use-greeting";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import type { Assignment, Meeting, Mission } from "@/lib/types";
import type { Tab } from "./BottomNav";

/** کاشی فشرده لانچر — فقط نشان و عنوان، با نشان تعداد روی گوشه آیکن */
function Tile({
  title,
  icon: Icon,
  accent,
  badge,
  onClick,
}: {
  title: string;
  icon: React.ElementType;
  accent: string; // نام توکن CSS مثل "--primary"
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 rounded-[1.15rem] border border-cborder bg-ccard px-1 py-3.5 transition-transform active:scale-[0.93]"
      aria-label={`ورود به ${title}`}
    >
      <span
        className="relative flex h-10 w-10 items-center justify-center rounded-[0.85rem]"
        style={{
          background: `color-mix(in srgb, var(${accent}) 13%, transparent)`,
          color: `var(${accent})`,
        }}
      >
        <Icon size={19} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1.5 -left-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white"
            style={{ background: "var(--danger)" }}
          >
            {toFa(badge > 9 ? "۹+" : badge)}
          </span>
        )}
      </span>
      <span className="w-full truncate text-center text-[10.5px] font-bold leading-4 text-ctext">
        {title}
      </span>
    </button>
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

  // ---------- وضعیت جلسات امروز (منتقل‌شده از میزکار) ----------
  const todayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === todayKey && m.type !== "prayer")
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  const firstMeeting = todayMeetings[0];
  const nextMeeting = todayMeetings.find((m) => m.end > nowMin);

  // ---------- نشانگر خاص نماز: اوقات نماز امروز (جدا از جلسات اداری) ----------
  const todayPrayers = useMemo(
    () =>
      meetings
        .filter((m: Meeting) => m.dateKey === todayKey && m.type === "prayer")
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  // نماز جاری یا بعدی؛ اگر همه گذشت، آخرین مورد
  const prayer = todayPrayers.find((m) => m.end > nowMin) ?? todayPrayers[todayPrayers.length - 1];

  // ---------- وضعیت تکالیف و مصوبات (منتقل‌شده از میزکار + آخرین نتایج) ----------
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

  // ---------- ماموریت جاری یا پیش‌رو ----------
  const mission = useMissionBanner(missions);
  const missionMeetings = mission ? meetings.filter((m) => m.missionId === mission.id).length : 0;
  const missionAssignments = mission
    ? assignments.filter((a) => a.missionId === mission.id && a.status !== "archived").length
    : 0;

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">
        {/* ---------- هدر: نشان برنامه + نشان اعلان‌ها + تغییر سریع تم ---------- */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-[0.7rem] bg-cprimary-soft text-cprimary"
              aria-hidden
            >
              <svg width="17" height="17" viewBox="0 0 128 128">
                <rect x="38" y="66" width="12" height="26" rx="3" fill="currentColor" opacity=".8" />
                <rect x="56" y="54" width="12" height="38" rx="3" fill="currentColor" />
                <rect x="74" y="42" width="12" height="50" rx="3" fill="currentColor" opacity=".8" />
                <path
                  d="M60 62 L76 80 L100 50"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="text-[12.5px] font-extrabold text-ctext">دفتر معاونت</span>
          </div>
          <div className="flex items-center gap-2">
            {/* نشان اعلان‌ها — ورود به مرکز اعلان‌ها از بالای صفحه */}
            <button
              onClick={() => onOpen("notifications")}
              className="relative flex h-8 w-8 items-center justify-center rounded-[0.7rem] border border-cborder bg-ccard text-cmuted transition-transform active:scale-95"
              aria-label="اعلان‌ها"
            >
              <Bell size={15} />
              {unread > 0 && (
                <span
                  className="num absolute -top-1.5 -left-1.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[8.5px] font-extrabold text-white"
                  style={{ background: "var(--danger)" }}
                >
                  {toFa(unread > 9 ? "۹+" : unread)}
                </span>
              )}
            </button>
            <button
              onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
              className="flex h-8 w-8 items-center justify-center rounded-[0.7rem] border border-cborder bg-ccard text-cmuted transition-transform active:scale-95"
              aria-label={theme === "dark" ? "پوسته روشن" : "پوسته تیره"}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </header>

        {/* ---------- خوشامد فشرده + ساعت زنده (بدون کارت) ---------- */}
        <section className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-cmuted">{greeting}،</p>
            <h1 className="mt-0.5 text-[15px] font-extrabold leading-6 text-ctext">
              مسئول دفتر معاونت
            </h1>
          </div>
          <div className="shrink-0 text-left">
            <p className="num text-[21px] font-extrabold leading-6 text-cprimary">{fmtNow(now)}</p>
            <p className="mt-0.5 whitespace-nowrap text-[10px] font-bold text-cmuted">
              {fmtJFull(todayKey)}
            </p>
          </div>
        </section>

        {/* ---------- کارت وضعیت جلسات امروز (آمار منتقل‌شده از میزکار) ---------- */}
        <section className="glass-card mt-4 px-4 py-3.5">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[13px] font-extrabold text-ctext">
              <CalendarDays size={15} className="text-cprimary" />
              جلسات امروز
            </h2>
            <button
              onClick={() => onOpen("dashboard")}
              className="flex items-center gap-0.5 text-[10.5px] font-extrabold text-cprimary"
              aria-label="ورود به تقویم من"
            >
              تقویم من
              <ChevronLeft size={13} aria-hidden />
            </button>
          </div>
          {todayMeetings.length === 0 ? (
            <p className={"py-2 text-center text-[11px] font-bold text-cmuted" + (prayer ? " pb-1.5" : "")}>
              {prayer ? "امروز جلسه اداری ثبت نشده است" : "امروز جلسه‌ای ثبت نشده است"}
            </p>
          ) : (
            <div className="grid grid-cols-3">
              <Stat value={toFa(todayMeetings.length)} label="تعداد جلسات" className="border-e border-cborder" />
              <Stat
                value={firstMeeting ? fmtTime(firstMeeting.start) : "—"}
                label="اولین جلسه"
                className="border-e border-cborder"
              />
              <Stat
                value={nextMeeting ? fmtTime(nextMeeting.start) : "—"}
                label="جلسه بعدی"
                tone="var(--primary)"
                pulse={!!nextMeeting}
              />
            </div>
          )}
          {/* ---------- نوار نشانگر نماز و اذان — همیشه جدا از جلسات اداری ---------- */}
          {prayer && (
            <button
              onClick={() => onOpen("dashboard")}
              className="mt-2 flex w-full items-center gap-2.5 rounded-xl border border-dashed px-3 py-2 text-right transition-transform active:scale-[0.98]"
              style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
              aria-label={"نماز و اذان، " + prayer.title}
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{
                  background: "color-mix(in srgb, var(--free) 14%, transparent)",
                  color: "var(--free)",
                }}
              >
                <PrayerMark size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11.5px] font-extrabold text-ctext">{prayer.title}</span>
                <span className="num mt-0.5 block text-[9.5px] font-bold" style={{ color: "var(--free)" }}>
                  نماز و اذان · {fmtTime(prayer.start)} تا {fmtTime(prayer.end)}
                </span>
              </span>
              <ChevronLeft size={13} className="shrink-0 text-cmuted/60" aria-hidden />
            </button>
          )}
        </section>

        {/* ---------- کارت تکالیف و مصوبات + آخرین نتایج (منتقل‌شده از میزکار) ---------- */}
        <section className="glass-card mt-3 px-4 py-3.5">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[13px] font-extrabold text-ctext">
              <ClipboardList size={15} className="text-cprimary" />
              تکالیف و مصوبات
            </h2>
            <span className="num text-[11px] font-bold text-cmuted">
              {toFa(liveAssignments.length)} فعال
            </span>
          </div>
          {briefAssignments.length === 0 ? (
            <p className="py-2 text-center text-[11px] font-bold text-cmuted">
              تکلیف فعالی وجود ندارد
            </p>
          ) : (
            <div>
              {briefAssignments.map((a) => {
                const dli = deadlineInfo(a, now);
                return (
                  <div key={a.id} className="border-b border-cborder/50 py-2 last:border-b-0">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-ctext">
                        {a.title}
                      </span>
                      <span
                        className={"num shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold " + deadlineChipClass(dli.tone)}
                      >
                        {dli.text}
                      </span>
                    </div>
                    {/* آخرین نتیجه ثبت‌شده — قابل رصد توسط معاون */}
                    <div className="mt-1 flex items-center gap-2">
                      <span className="h-1 w-14 shrink-0 overflow-hidden rounded-full bg-ccard2">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${a.progress}%`, background: "var(--indigo)" }}
                        />
                      </span>
                      <span className="num shrink-0 text-[9.5px] font-bold text-cmuted">
                        {toFa(a.progress)}٪
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[9.5px] font-semibold text-cmuted">
                        آخرین نتیجه: {a.lastAction}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button
            onClick={() => onOpen("assignments")}
            className="mt-2.5 flex w-full items-center justify-center gap-1 rounded-xl bg-cprimary-soft py-2 text-[11.5px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
          >
            مشاهده کارتابل تکالیف
            <ChevronLeft size={14} aria-hidden />
          </button>
        </section>

        {/* ---------- بنر ماموریت جاری / پیش‌رو ---------- */}
        <button
          onClick={() => (mission ? onOpenTrip() : onOpen("missions"))}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard px-3.5 py-3 text-right transition-transform active:scale-[0.98]"
          aria-label={mission ? "ورود به حالت سفر" : "ورود به ماموریت‌ها"}
        >
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              background: "color-mix(in srgb, var(--indigo) 13%, transparent)",
              color: "var(--indigo)",
            }}
          >
            <Plane size={19} strokeWidth={1.9} />
          </span>
          <span className="min-w-0 flex-1">
            {mission ? (
              <>
                <span className="block truncate text-[12.5px] font-extrabold text-ctext">
                  {mission.title} — {mission.destination}
                </span>
                <span className="num mt-0.5 block truncate text-[10px] font-bold text-cmuted">
                  {fmtJDate(mission.startDateKey, { withYear: false })} تا{" "}
                  {fmtJDate(mission.endDateKey, { withYear: false })} · {toFa(missionMeetings)} جلسه ·{" "}
                  {toFa(missionAssignments)} تکلیف
                </span>
              </>
            ) : (
              <>
                <span className="block text-[12.5px] font-extrabold text-ctext">ماموریت‌ها</span>
                <span className="mt-0.5 block text-[10px] font-bold text-cmuted">
                  ثبت سفر و مدیریت جلسات و کارهای آن
                </span>
              </>
            )}
          </span>
          {mission && (
            <span
              className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold"
              style={{
                background: "color-mix(in srgb, var(--indigo) 12%, transparent)",
                color: "var(--indigo)",
              }}
            >
              {mission.startDateKey <= todayKey ? "در حال انجام" : "پیش‌رو"}
            </span>
          )}
          <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
        </button>

        {/* ---------- عنوان بخش ---------- */}
        <div className="mb-2.5 mt-5 flex items-center justify-between px-0.5">
          <h2 className="text-[13px] font-extrabold text-ctext">ماژول‌ها</h2>
          <span className="text-[10px] font-bold text-cmuted">برای ورود انتخاب کنید</span>
        </div>

        {/* ---------- کاشی‌های فشرده لانچر (۳ستونه) ---------- */}
        <div className="grid grid-cols-3 gap-2.5">
          <Tile
            title="تقویم من"
            icon={LayoutGrid}
            accent="--primary"
            onClick={() => onOpen("dashboard")}
          />
          <Tile
            title="تکالیف"
            icon={ClipboardList}
            accent="--indigo"
            badge={liveAssignments.length}
            onClick={() => onOpen("assignments")}
          />
          <Tile
            title="ماموریت‌ها"
            icon={Plane}
            accent="--indigo"
            onClick={() => onOpen("missions")}
          />
          <Tile
            title="پیگیری‌ها"
            icon={ListChecks}
            accent="--warn"
            badge={followupCount}
            onClick={() => onOpen("followups")}
          />
          <Tile
            title="اعلان‌ها"
            icon={Bell}
            accent="--cyan"
            badge={unread}
            onClick={() => onOpen("notifications")}
          />
          <Tile
            title="مدیران"
            icon={Users}
            accent="--success"
            onClick={() => onOpen("status")}
          />
        </div>

        {/* ---------- میان‌بر تنظیمات (ردیف تکمیلی) ---------- */}
        <button
          onClick={() => onOpen("settings")}
          className="mt-2.5 flex w-full items-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-3.5 py-2.5 text-right transition-transform active:scale-[0.98]"
          aria-label="ورود به تنظیمات"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--cyan) 13%, transparent)", color: "var(--cyan)" }}>
            <Settings size={15} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1 text-[11.5px] font-extrabold text-ctext">تنظیمات دفتر</span>
          <ChevronLeft size={13} className="shrink-0 text-cmuted/60" aria-hidden />
        </button>
      </div>
    </div>
  );
}

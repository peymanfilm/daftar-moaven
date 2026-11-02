"use client";

<<<<<<< HEAD
// صفحهٔ خانه — کنسول روزانهٔ مسئول دفتر
//
// زبان طراحی: کاملاً تخت (بدون سایه و گرادیان)؛ عمق فقط با border و رنگ نرمِ
// توکن‌محور. سلسله‌مراتب اسکن‌محور:
//   ۱) نوار بالای برنامه: نشان + نام + اعلان‌ها + پوسته
//   ۲) کارت خوش‌آمد: سلام + ساعت زنده + «نبض امروز» (چهار سنجهٔ فشرده)
//   ۳) جلسات امروز (سه آمار + بنر نماز + پیوند تقویم من)
//   ۴) مصوبات (فشرده + پیشرفت + میان‌بر کارتابل)
//   ۵) بنر ماموریت
//   ۶) شبکهٔ ماژول‌ها
//   ۷) میان‌بر تنظیمات
//
// همهٔ قابلیت‌های پیشین حفظ شده‌اند؛ اعلان‌ها فقط از نشان بالای صفحه در دسترس است.
=======
// صفحه اصلی استراتژیک (دشبورد مدیریت) — خلاصهٔ کوتاه و منظم + کاشی‌های 主 و میان‌بر
// طراحی Flat (بدون گرادیان و سایه)، توکن‌محور، RTL، اعداد فارسی
// گزارش‌ها فقط잔여 دادهٔ معتبر و پشتیبانی‌دار اجرایی؛ هر بخش عنوان + تعریف روشن دارد
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

import { useMemo } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  CheckCircle2,
<<<<<<< HEAD
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  ListChecks,
=======
  ClipboardList,
  Clock,
  ChevronLeft,
  ClipboardEdit,
  FileQuestion,
  MailPlus,
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
  Moon,
  Plane,
  Plus,
  Send,
  Settings,
  Sun,
  Timer,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import type { Assignment, Meeting } from "@/lib/types";
import type { Tab } from "./BottomNav";
import {
  dateToKey,
  diffDaysKeys,
  fmtJDate,
  fmtJFull,
  addDaysKey,
} from "@/lib/jalali";
import { fmtNow, fmtTime, toFa } from "@/lib/format";
<<<<<<< HEAD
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
      <span className="num text-[17px] font-extrabold leading-none">{toFa(value)}</span>
      <span className="w-full truncate text-[9.5px] font-bold text-cmuted">{label}</span>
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
        <h2 className="text-[13px] font-extrabold text-ctext">{title}</h2>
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
        <span className="num text-[18px] font-extrabold leading-none" style={color ? { color } : undefined}>
          {value}
        </span>
        {live && <span className="h-1.5 w-1.5 rounded-full pulse-dot" style={{ background: "var(--primary)" }} />}
      </span>
      <span className="mt-1.5 text-[10px] font-bold text-cmuted">{label}</span>
    </div>
  );
}

/** کاشی لانچر ماژول */
=======
import { deadlineInfo, deadlineChipClass } from "@/components/assignments/ActivePane";
import { Stat } from "@/components/dashboard/Stat";
import { PrayerMark } from "@/components/dashboard/PrayerMark";
import type { DocType } from "@/lib/types";
import { DOC_TYPE_LABEL, IMPORTANCE_LABEL } from "@/lib/types";

// رتل فشرده‌ی میان‌بر — آیکن + عنوان کوتاه + چین‌دسته
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
function Tile({
  title,
  icon: Icon,
  color,
  badge,
  onClick,
  dense = false,
}: {
  title: string;
  icon: React.ElementType;
<<<<<<< HEAD
  color: string;
=======
  accent: string;
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
  badge?: number;
  onClick: () => void;
  dense?: boolean;
}) {
  return (
    <button
      onClick={onClick}
<<<<<<< HEAD
      className="flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-2 py-4 transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.96]"
      aria-label={`ورود به ${title}`}
    >
      <span className="relative flex h-12 w-12 items-center justify-center rounded-full" style={tonal(color)}>
        <Icon size={22} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
            style={{ background: color }}
=======
      className={
        "flex flex-col items-center gap-1.5 rounded-[1.1rem] border border-cborder bg-ccard px-1.5 py-3 transition-transform active:scale-[0.93] " +
        (dense ? "py-2.5" : "")
      }
      aria-label={`ورود به ${title}`}
    >
      <span
        className="relative flex h-9 w-9 items-center justify-center rounded-[0.75rem]"
        style={{
          background: `color-mix(in srgb, var(${accent}) 13%, transparent)`,
          color: `var(${accent})`,
        }}
      >
        <Icon size={17} strokeWidth={1.9} />
        {typeof badge === "number" && badge > 0 && (
          <span
            className="num absolute -top-1.5 -left-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-cdanger px-0.5 text-[8.5px] font-extrabold text-white"
            style={{ marginInlineStart: 0 }}
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
          >
            {toFa(badge > 9 ? "۹+" : badge)}
          </span>
        )}
      </span>
<<<<<<< HEAD
      <span className="w-full truncate text-center text-[11px] font-bold text-ctext">{title}</span>
=======
      <span className={`w-full text-center text-[10px] font-bold leading-4 text-ctext ${dense ? "text-[9.5px]" : ""}`}>
        {title}
      </span>
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
    </button>
  );
}

<<<<<<< HEAD
export function HomeScreen({ onOpen, onOpenTrip }: { onOpen: (t: Tab) => void; onOpenTrip: () => void }) {
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const notifs = useApp((s) => s.notifs);
  const missions = useApp((s) => s.missions);
=======
// کارت خبر دقیق (با تعریف روشن + وضعیت متنی)
function ReportCard({
  onPress,
  icon,
  title,
  explain,
  statText,
  statTone,
  actionText,
  children,
}: {
  onPress?: () => void;
  icon?: React.ReactNode;
  title: string;
  explain: string;
  statText?: string;
  statTone?: string;
  actionText?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="glass-card">
      {icon && (
        <div className="flex items-center gap-2 border-b border-cborder/50 px-3.5 py-2">
          {icon}
          <span className="font-extrabold text-ctext">{title}</span>
        </div>
      )}
      <div className="px-3.5 py-2.5">
        {explain && <p className="text-[10.5px] leading-5 text-cmuted">{explain}</p>}
        {statText && (
          <div className="mt-1 flex items-baseline gap-2">
            <span className="num font-extrabold text-lg" style={statTone ? { color: statTone } : undefined}>
              {statText}
            </span>
            {statTone && <span className="text-[10px] font-bold text-cmuted" style={{ color: statTone }}>منابع</span>}
          </div>
        )}
        {children}
      </div>
      {actionText && (
        <button
          onClick={onPress}
          className="flex items-center justify-center gap-1.5 border-t border-cborder/50 bg-ccard2 px-3.5 py-2 text-[11px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
        >
          {actionText}
          <ChevronLeft size={13} />
        </button>
      )}
    </div>
  );
}

// ردیف میان‌بر تخت
function QuickBar({ items }: { items: { icon: React.ElementType; label: string; onClick: () => void; accent: string }[] }) {
  return (
    <div className="flex flex-wrap gap-2 px-4 pb-1 pt-3">
      {items.map((it) => (
        <button
          key={it.label}
          onClick={it.onClick}
          className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard px-3 py-2 text-right transition-transform active:scale-[0.97]"
        >
          <it.icon className="h-4 w-4 shrink-0" style={{ color: `var(${it.accent})` }} />
          <span className="text-[11px] font-extrabold text-ctext">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

export function HomeScreen({ onOpen }: { onOpen: (t: Tab) => void }) {
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const invitations = useApp((s) => s.invitations.filter((i) => i.status === "pending"));
  const notifs = useApp((s) => s.notifs.filter((n) => !n.read));
  const missions = useApp((s) => s.missions.filter((m) => !m.closed));
  const pendingInvites = invitations.length;
  const unread = notifs.length;
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
  const theme = useApp((s) => s.settings.theme);
  const updateSettings = useApp((s) => s.updateSettings);

  const now = useLiveDate(REFRESH_INTERVAL_FAST);

  const todayKey = dateToKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const greeting = useGreeting();

<<<<<<< HEAD
  // جلسات امروز
  const todayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === todayKey && m.type !== "internal_training")
        .sort((a, b) => a.start - b.start),
=======
  // ---------- اجرایی needing decision (تکالیف + جلسات فوری) ----------
  const awaitingExt = useMemo(
    () => assignments.filter((a) => a.status === "awaiting_ext" && a.deadlineDateKey >= todayKey),
    [assignments, todayKey],
  );
  const awaitingClosure = useMemo(
    () => assignments.filter((a) => a.status === "awaiting_closure"),
    [assignments],
  );
  const urgentMeetingsToday = useMemo(
    () => meetings.filter((m) => m.dateKey === todayKey && m.type === "urgent").sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );

  // ---------- نزدیک به موعد (۳ روز آینده) ----------
  const nearing = useMemo(() => {
    interface NearingItem {
      item: Assignment;
      isOverdue: boolean;
      daysDiff: number;
    }
    const out: NearingItem[] = [];
    for (const a of assignments) {
      if (a.status === "archived" || a.status === "awaiting_ext") continue;
      const d = diffDaysKeys(a.deadlineDateKey, todayKey);
      if (d > 3) continue;
      out.push({ item: a, isOverdue: d < 0, daysDiff: d });
    }
    out.sort((a, b) => {
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return a.daysDiff - b.daysDiff;
    });
    return out.slice(0, 6);
  }, [assignments, todayKey]);

  // ---------- تأخیره (مهلت گذشته، فعال) ----------
  const delayed = useMemo(() => {
    return assignments
      .filter((a) => a.status !== "archived" && diffDaysKeys(a.deadlineDateKey, todayKey) < 0)
      .sort((a, b) => diffDaysKeys(a.deadlineDateKey, todayKey) - diffDaysKeys(b.deadlineDateKey, todayKey));
  }, [assignments, todayKey]);

  // ---------- جلسات پیش‌رو (۳ روز آینده) ----------
  const upcomingMeetings = useMemo(() => {
    const out: Meeting[] = [];
    for (let i = 0; i < 3; i++) {
      const dk = addDaysKey(todayKey, i);
      const day = meetings.filter((m) => m.dateKey === dk && m.type !== "prayer").sort((a, b) => a.start - b.start).slice(0, 3);
      for (const m of day) out.push(m);
      if (out.length >= 6) break;
    }
    return out;
  }, [meetings, todayKey]);

  // ---------- شمارشیدن گزارش‌پذیر (دادهٔ واقعی) ----------
  const counts = useMemo(() => {
    const byDoc: Record<DocType, number> = { note: 0, council: 0, circular: 0, verbal: 0 };
    let active = 0;
    let awaiting_ext = 0;
    let awaiting_closure = 0;
    let archived = 0;
    for (const a of assignments) {
      byDoc[a.docType] = (byDoc[a.docType] || 0) + 1;
      if (a.status === "active") active++;
      else if (a.status === "awaiting_ext") awaiting_ext++;
      else if (a.status === "awaiting_closure") awaiting_closure++;
      else if (a.status === "archived") archived++;
    }
    return { active, awaitingExt: awaiting_ext, awaitingClosure: awaiting_closure, archived, byDoc, total: assignments.length };
  }, [assignments]);

  // ---------- جلسات امروز ----------
  const todayMeetings = useMemo(
    () => meetings.filter((m) => m.dateKey === todayKey && m.type !== "prayer").sort((a, b) => a.start - b.start),
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
    [meetings, todayKey],
  );
  const firstMeeting = todayMeetings[0];
  const nextMeeting = todayMeetings.find((m) => m.end > nowMin);
<<<<<<< HEAD

  // نماز
  const todayPrayers = useMemo(
    () =>
      meetings
        .filter((m: Meeting) => m.dateKey === todayKey && m.type === "internal_training")
        .sort((a, b) => a.start - b.start),
=======
  const todayPrayers = useMemo(
    () => meetings.filter((m) => m.dateKey === todayKey && m.type === "prayer").sort((a, b) => a.start - b.start),
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
    [meetings, todayKey],
  );
  const prayer = todayPrayers.find((m) => m.end > nowMin) ?? todayPrayers[todayPrayers.length - 1];

<<<<<<< HEAD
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

  // ماموریت
  const mission = useMissionBanner(missions);
  const missionMeetings = mission ? meetings.filter((m) => m.missionId === mission.id).length : 0;
  const missionAssignments = mission
    ? assignments.filter((a) => a.missionId === mission.id && a.status !== "archived").length
    : 0;
=======
  // ---------- کارت ورود ----------
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  return (
    <div className="screen-in flex flex-col overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">
<<<<<<< HEAD

        {/* ===== ۱) نوار بالای برنامه ===== */}
=======
        {/* -------- هدر -------- */}
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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
              <p className="text-[14px] font-extrabold leading-5 text-ctext">دفتر معاونت</p>
              <p className="text-[10.5px] font-bold text-cmuted">سامانهٔ کارساز</p>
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
                  className="num absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white"
                  style={{ background: C.danger }}
                >
                  {toFa(unread > 9 ? "۹+" : unread)}
                </span>
              )}
            </button>
            <button
              onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-cborder bg-ccard text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-95"
              aria-label={theme === "dark" ? "پوستهٔ روشن" : "پوستهٔ تیره"}
            >
              {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
<<<<<<< HEAD
        </header>

        {/* ===== ۲) کارت خوش‌آمد + نبض امروز ===== */}
        <section className="mt-5 rounded-2xl border border-cborder bg-ccard p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11.5px] font-bold text-cmuted">{greeting}،</p>
              <h1 className="mt-1 text-[19px] font-extrabold leading-7 text-ctext">مسئول دفتر معاونت</h1>
            </div>
            <div className="shrink-0 text-left">
              <p className="num text-[26px] font-extrabold leading-none text-cprimary">{fmtNow(now)}</p>
              <p className="mt-1 whitespace-nowrap text-[10.5px] font-bold text-cmuted">{fmtJFull(todayKey)}</p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-4 gap-2">
            <Pulse
              icon={CalendarDays}
              label="جلسات امروز"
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

        {/* ===== ۳) جلسات امروز ===== */}
        <section className="mt-4 rounded-2xl border border-cborder bg-ccard p-4">
          <CardHead
            icon={CalendarDays}
            color={C.primary}
            title="جلسات امروز"
            action={
              <button
                onClick={() => onOpen("dashboard")}
                className="flex cursor-pointer items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-bold text-cprimary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40"
                aria-label="ورود به تقویم من"
              >
                تقویم من
                <ChevronLeft size={14} aria-hidden />
              </button>
            }
          />

          {todayMeetings.length === 0 ? (
            <p className="py-2 text-center text-[11px] font-medium text-cmuted">
              {prayer ? "امروز جلسهٔ اداری ثبت نشده است" : "امروز جلسه‌ای ثبت نشده است"}
            </p>
          ) : (
            <div className="flex items-stretch rounded-xl border border-cborder bg-ccard2">
              <div className="flex flex-1 border-l border-cborder">
                <StatCard value={toFa(todayMeetings.length)} label="تعداد جلسات" />
              </div>
              <div className="flex flex-1 border-l border-cborder">
                <StatCard value={firstMeeting ? fmtTime(firstMeeting.start) : "—"} label="اولین جلسه" />
              </div>
              <div className="flex flex-1">
                <StatCard
                  value={nextMeeting ? fmtTime(nextMeeting.start) : "—"}
                  label="جلسهٔ بعدی"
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
                <span className="block truncate text-[12px] font-bold text-ctext">{prayer.title}</span>
                <span className="num mt-0.5 block text-[10px] font-bold" style={{ color: "var(--free)" }}>
                  نماز و اذان · {fmtTime(prayer.start)} تا {fmtTime(prayer.end)}
                </span>
              </span>
              <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
=======
          <button
            onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
            className="flex h-8 w-8 items-center justify-center rounded-[0.7rem] border border-cborder bg-ccard text-cmuted transition-transform active:scale-95"
            aria-label={theme === "dark" ? "پوسته روشن" : "پوسته تیره"}
          >
            {theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </header>

        {/* -------- خوشامد + ساعت -------- */}
        <section className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-cmuted">
              {now.getHours() < 12 ? "صبح بخیر" : now.getHours() < 17 ? "وقت بخیر" : "شب بخیر"}،
            </p>
            <h1 className="mt-0.5 text-[15px] font-extrabold leading-6 text-ctext">مدیر معاونت</h1>
          </div>
          <div className="shrink-0 text-left">
            <p className="num text-[21px] font-extrabold leading-6 text-cprimary">{fmtNow(now)}</p>
            <p className="mt-0.5 whitespace-nowrap text-[10px] font-bold text-cmuted">{fmtJFull(todayKey)}</p>
          </div>
        </section>

        {/* -------- اقدامات نیازمند تصمیم (فوری) -------- */}
        <section className="mt-3 grid grid-cols-2 gap-2.5">
          {awaitingExt.length > 0 && (
            <button
              onClick={() => onOpen("assignments")}
              className="flex flex-col gap-1.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-right transition-transform active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5">
                <Clock size={14} className="shrink-0 text-corange" />
                <span className="text-[12px] font-extrabold text-corange">در انتظار تمدید</span>
              </span>
              <span className="text-[11px] font-bold text-csoft">{toFa(awaitingExt.length)} مورد نیاز به تصمیم</span>
              <span className="text-[10px] font-semibold text-csoft">بررسی و تایید/رد تمدیدها</span>
            </button>
          )}
          {awaitingClosure.length > 0 && (
            <button
              onClick={() => onOpen("assignments")}
              className="flex flex-col gap-1.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-3 text-right transition-transform active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0 text-cgreen" />
                <span className="text-[12px] font-extrabold text-cgreen">در انتظار اختتام</span>
              </span>
              <span className="text-[11px] font-bold text-csoft">{toFa(awaitingClosure.length)} مورد برای تایید</span>
              <span className="text-[10px] font-semibold text-csoft">رد یا تایید اختتام</span>
            </button>
          )}
          {urgentMeetingsToday.length > 0 && (
            <button
              onClick={() => onOpen("dashboard")}
              className="flex flex-col gap-1.5 rounded-2xl border border-cdanger bg-cdanger-soft px-3.5 py-3 text-right transition-transform active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5">
                <AlertTriangle size={14} className="shrink-0 text-cdanger" />
                <span className="text-[12px] font-extrabold text-cdanger">جلسه فوری امروز</span>
              </span>
              <span className="text-[11px] font-bold text-csoft">{toFa(urgentMeetingsToday.length)} جلسه</span>
              <span className="text-[10px] font-semibold text-csoft">
                {urgentMeetingsToday[0].title}
              </span>
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
            </button>
          )}
          {(awaitingExt.length === 0 && awaitingClosure.length === 0 && urgentMeetingsToday.length === 0) && (
            <div className="rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-center">
              <span className="block text-[12px] font-extrabold text-csoft">بدون اقدام فوری</span>
              <span className="block mt-0.5 text-[10px] font-semibold text-cmuted">همه چک ‌شده</span>
            </div>
          )}
        </section>

<<<<<<< HEAD
        {/* ===== ۴) مصوبات ===== */}
        <section className="mt-4 rounded-2xl border border-cborder bg-ccard p-4">
          <CardHead
            icon={ClipboardList}
            color={C.indigo}
            title="مصوبات"
            action={
              <span className="num rounded-full px-2.5 py-1 text-[10px] font-bold" style={tonal(C.indigo)}>
                {toFa(liveAssignments.length)} فعال
              </span>
            }
          />

          {briefAssignments.length === 0 ? (
            <p className="py-2 text-center text-[11px] font-medium text-cmuted">تکلیف فعالی وجود ندارد</p>
          ) : (
            <div>
              {briefAssignments.map((a, i) => {
                const dli = deadlineInfo(a, now);
                return (
                  <div key={a.id} className={"py-2.5" + (i > 0 ? " border-t border-cborder/60" : "")}>
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-ctext">{a.title}</span>
                      <span
                        className={
                          "num shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold " + deadlineChipClass(dli.tone)
                        }
                      >
                        {dli.text}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ccard2">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${a.progress}%`, background: C.indigo }}
                        />
                      </div>
                      <span className="num w-9 shrink-0 text-left text-[10px] font-bold text-cmuted">
                        {toFa(a.progress)}٪
                      </span>
                    </div>
                    {a.lastAction && (
                      <p className="mt-1 truncate text-[10px] font-medium text-cmuted">آخرین نتیجه: {a.lastAction}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            onClick={() => onOpen("assignments")}
            className="mt-3 flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cprimary-soft py-3 text-[12px] font-bold text-cprimary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
          >
            مشاهدهٔ کارتابل مصوبات
            <ChevronLeft size={16} aria-hidden />
          </button>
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
                <span className="block truncate text-[13px] font-extrabold text-ctext">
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
                <span className="block text-[13px] font-extrabold text-ctext">ماموریت‌ها</span>
                <span className="mt-0.5 block text-[10.5px] font-medium text-cmuted">
                  ثبت سفر و مدیریت جلسات و کارهای آن
                </span>
              </>
            )}
          </span>
          {mission ? (
            <span className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold" style={tonal(C.indigo)}>
              {mission.startDateKey <= todayKey ? "در حال انجام" : "پیش‌رو"}
            </span>
          ) : (
            <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
          )}
        </button>

        {/* ===== ۶) شبکهٔ ماژول‌ها ===== */}
        <div className="mb-3 mt-6 flex items-center gap-2">
          <LayoutGrid size={15} className="text-cmuted" aria-hidden />
          <h2 className="text-[14px] font-extrabold text-ctext">ماژول‌ها</h2>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Tile title="تقویم من" icon={LayoutGrid} color={C.primary} onClick={() => onOpen("dashboard")} />
          <Tile
            title="مصوبات"
            icon={ClipboardList}
            color={C.indigo}
            badge={liveAssignments.length}
            onClick={() => onOpen("assignments")}
          />
          <Tile title="ماموریت‌ها" icon={Plane} color={C.indigo} onClick={() => onOpen("missions")} />
          <Tile
            title="پیگیری‌ها"
            icon={ListChecks}
            color={C.warn}
            badge={overdueCount + awaitingCount}
            onClick={() => onOpen("followups")}
          />
          <Tile title="اعلان‌ها" icon={Bell} color={C.cyan} badge={unread} onClick={() => onOpen("notifications")} />
          <Tile title="مدیران" icon={Users} color={C.success} onClick={() => onOpen("status")} />
        </div>

        {/* ===== ۷) میان‌بر تنظیمات ===== */}
        <button
          onClick={() => onOpen("settings")}
          className="mt-4 flex min-h-[56px] w-full cursor-pointer items-center gap-3 rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
          aria-label="ورود به تنظیمات"
=======
        {/* -------- دو کاشی اصلی: تکالیف + جلسات -------- */}
        <section className="mt-3.5 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onOpen("assignments")}
            className="flex flex-col gap-2 rounded-2xl border-2 border-l-4 border-l-cprimary bg-ccard px-3.5 py-3.5 text-right transition-transform active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <ClipboardList size={18} className="text-cprimary" />
              <span className="text-[13px] font-extrabold text-ctext">تکالیف و مصوبات</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="num text-3xl font-extrabold text-cprimary">{toFa(counts.active + counts.awaitingExt + counts.awaitingClosure)}</span>
              <span className="text-[10px] font-bold text-cmuted">فعال</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-csoft">
              <span className="num">{toFa(counts.byDoc.note)} پی‌نوشت</span>
              {counts.byDoc.council > 0 && <span className="num">· {toFa(counts.byDoc.council)} مصوبه</span>}
              {counts.byDoc.circular > 0 && <span className="num">· {toFa(counts.byDoc.circular)} ابلاغیه</span>}
              {counts.byDoc.verbal > 0 && <span className="num">· {toFa(counts.byDoc.verbal)} شفاهی</span>}
            </div>
          </button>

          <button
            onClick={() => onOpen("dashboard")}
            className="flex flex-col gap-2 rounded-2xl border-2 border-l-4 border-l-csecondary bg-ccard px-3.5 py-3.5 text-right transition-transform active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <CalendarClock size={18} className="text-csecondary" />
              <span className="text-[13px] font-extrabold text-ctext">جلسات و تقویم</span>
            </span>
            <div className="flex items-baseline gap-2">
              <span className="num text-3xl font-extrabold text-csecondary">{toFa(todayMeetings.length)}</span>
              <span className="text-[10px] font-bold text-cmuted">امروز</span>
              {urgentMeetingsToday.length > 0 && (
                <span className="flex h-5 min-w-[18px] items-center justify-center rounded-full bg-cdanger px-1.5 text-[9px] font-bold text-white">
                  {toFa(urgentMeetingsToday.length)} فوری
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-csoft">
              <span className="num">{toFa(todayMeetings.length)} جلسه</span>
              {nextMeeting && <span className="num">· بعدی {fmtTime(nextMeeting.start)}</span>}
            </div>
          </button>
        </section>

        {/* -------- نزدیک به موعد -------- */}
        {nearing.length > 0 && (
          <section className="mt-3.5">
            <ReportCard
              title="نزدیک به موعد"
              explain="تکالیف و مصوباتی که مهلت آن‌ها در ۳ روز آینده است. هر مورد را برای پیگیری باز کنید."
              statText={toFa(nearing.length)}
              statTone="var(--primary)"
              onPress={() => onOpen("assignments")}
              actionText="مشاهده همه"
            >
              <div className="space-y-1.5">
                {nearing.map((n) => {
                  const a = n.item;
                  const di = deadlineInfo(a, now);
                  const urgencyColor = a.importance === "critical" ? "text-red-500" : a.importance === "urgent" ? "text-amber-500" : "text-blue-500";
                  return (
                    <div key={a.id} className="flex items-center justify-between border-b border-cborder/30 py-1.5 last:border-b-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-bold uppercase ${urgencyColor}`}>{toFa(a.importance)}</span>
                          <span className="text-[10.5px] text-cmuted">·</span>
                          <span className="truncate text-[11px] font-bold text-ctext">{a.title}</span>
                        </div>
                        <span className="block mt-0.5 num text-[9.5px] font-semibold text-cmuted">
                          {DOC_TYPE_LABEL[a.docType]}
                        </span>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${deadlineChipClass(di.tone)}`}>
                        {di.text}
                      </span>
                    </div>
                  );
                })}
              </div>
            </ReportCard>
          </section>
        )}

        {/* -------- تأخیر -------- */}
        {delayed.length > 0 && (
          <section className="mt-3">
            <ReportCard
              title="دارای تأخیر"
              explain="تکالیف که از مهلت عبور کرده‌اند اما هنوز بایگانی نشده‌اند. اولویت برای پیگیری."
              statText={toFa(delayed.length)}
              statTone="var(--danger)"
              onPress={() => onOpen("assignments")}
              actionText="مشاهده همه"
            >
              <div className="space-y-1.5">
                {delayed.slice(0, 4).map((a) => {
                  const days = diffDaysKeys(a.deadlineDateKey, todayKey);
                  return (
                    <div key={a.id} className="flex items-center justify-between border-b border-cborder/30 py-1.5 last:border-b-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10.5px] font-bold text-ctext">{a.title}</span>
                          <span className="text-[10px] font-bold text-cdanger">+{toFa(Math.abs(days))} روز</span>
                        </div>
                        <span className="block mt-0.5 num text-[9.5px] font-semibold text-cmuted">
                          مسئول: {toFa(counts.byDoc[a.mainDgId] ?? 0)}6‌نوشت
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-cdanger/10 px-2 py-0.5 text-[9px] font-bold text-cdanger">
                        {toFa(Math.abs(days))} روز
                      </span>
                    </div>
                  );
                })}
              </div>
            </ReportCard>
          </section>
        )}

        {/* -------- جلسات پیش‌رو -------- */}
        {upcomingMeetings.length > 0 && (
          <section className="mt-3">
            <ReportCard
              title="جلسات پیش‌رو"
              explain="۳ روز آینده · کلیک برای ورود به میزکار"
              icon={<CalendarDays size={15} className="text-csecondary" />}
              onPress={() => onOpen("dashboard")}
              actionText="مشاهده تقویم"
            >
              <div className="space-y-1.5">
                {upcomingMeetings.slice(0, 4).map((m) => (
                  <div key={m.id} className="flex items-center justify-between border-b border-cborder/30 py-1.5 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-bold text-ctext">{m.title}</span>
                        {m.type === "urgent" && <span className="text-[9px] font-bold text-cdanger">فوری</span>}
                      </div>
                      <span className="block mt-0.5 num text-[9.5px] font-semibold text-cmuted">
                        {fmtJDate(m.dateKey, { withYear: false })} · {fmtTime(m.start)} تا {fmtTime(m.end)}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-csecondary/10 px-2 py-0.5 text-[9px] font-bold text-csecondary">
                      {fmtTime(m.start)}
                    </span>
                  </div>
                ))}
              </div>
            </ReportCard>
          </section>
        )}

        {/* -------- میان‌بر اقدامات مجاز و پرکاربرد -------- */}
        <section className="mt-3.5">
          <div className="border-b border-cborder/50 px-3.5 py-1.5">
            <span className="text-[11px] font-extrabold text-ctext">میان‌بر اقدامات</span>
            <span className="text-[9.5px] font-semibold text-cmuted">· کلیدهای سریع</span>
          </div>
          <QuickBar
            items={[
              { icon: Plus, label: "ثبت دستور جدید", onClick: () => onOpen("assignments"), accent: "--primary" },
              { icon: Send, label: "ثبت جلسه جدید", onClick: () => onOpen("dashboard"), accent: "--secondary" },
              { icon: Plane, label: "ثبت ماموریت جدین", onClick: () => onOpen("missions"), accent: "--violet" },
              { icon: MailPlus, label: "پاسخ دعوت‌نامه‌ها", onClick: () => onOpen("invitations"), accent: "--warn" },
              { icon: ClipboardEdit, label: "تایید/رد اختتام‌ها", onClick: () => onOpen("assignments"), accent: "--success" },
              { icon: FileQuestion, label: "جستجوی تکالیف", onClick: () => {}, accent: "--cyan" },
              { icon: Users, label: "وضعیت مدیران", onClick: () => onOpen("status"), accent: "--success" },
              { icon: Settings, label: "تنظیمات دفتر", onClick: () => onOpen("settings"), accent: "--cyan" },
              { icon: Bell, label: "اعلان‌ها", onClick: () => onOpen("notifications"), accent: "--cyan" },
            ]}
          />
        </section>

        {/* -------- عنوان ماژول‌ها -------- */}
        <div className="mb-2.5 mt-4 flex items-center justify-between px-0.5">
          <h2 className="text-[13px] font-extrabold text-ctext">ماژول‌ها</h2>
          <span className="text-[10px] font-bold text-cmuted">برای ورود انتخاب کنید</span>
        </div>

        {/* -------- کاشی‌های فشرده لانچر -------- */}
        <div className="grid grid-cols-3 gap-2.5">
          <Tile title="جلسات" icon={CalendarClock} accent="--secondary" onClick={() => onOpen("dashboard")} />
          <Tile title="تکالیف" icon={ClipboardList} accent="--primary" badge={counts.active + counts.awaitingExt + counts.awaitingClosure} onClick={() => onOpen("assignments")} dense />
          <Tile title="ماموریت‌ها" icon={Plane} accent="--violet" onClick={() => onOpen("missions")} dense />
          <Tile title="دعوت‌نامه‌ها" icon={MailPlus} accent="--warn" badge={pendingInvites} onClick={() => onOpen("invitations")} dense />
          <Tile title="اعلان‌ها" icon={Bell} accent="--cyan" badge={unread} onClick={() => onOpen("notifications")} dense />
          <Tile title="مدیران" icon={Users} accent="--success" onClick={() => onOpen("status")} dense />
        </div>

        {/* -------- میان‌بر تنظیمات -------- */}
        <button
          onClick={() => onOpen("settings")}
          className="mt-2.5 flex w-full items-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-3.5 py-2.5 text-right transition-transform active:scale-[0.98]"
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={tonal(C.cyan)}>
            <Settings size={18} strokeWidth={1.8} />
          </span>
<<<<<<< HEAD
          <span className="min-w-0 flex-1 text-[13px] font-bold text-ctext">تنظیمات</span>
          <ChevronLeft size={16} className="shrink-0 text-cmuted" aria-hidden />
=======
          <span className="min-w-0 flex-1 text-[11.5px] font-extrabold text-ctext">تنظیمات دفتر</span>
          <ChevronLeft size={13} className="shrink-0 text-cmuted/60" />
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
        </button>
      </div>
    </div>
  );
}

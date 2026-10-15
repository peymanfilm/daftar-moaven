"use client";

// صفحه اصلی لانچر — کاشی‌های فشرده سه‌ستونه؛ پس از ورود، کاربر ماژول را انتخاب می‌کند
// طراحی Flat (بدون گرادیان و سایه)، توکن‌محور، RTL، اعداد فارسی

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  MailPlus,
  Moon,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { fmtNow, fmtTime, toFa } from "@/lib/format";
import type { Tab } from "./BottomNav";

/** برچسب وقت بخشی از روز برای سلام‌وتعارف */
function greetingByHour(h: number): string {
  if (h < 12) return "صبح بخیر";
  if (h < 17) return "وقت بخیر";
  return "شب بخیر";
}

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

/** قرص وضعیت فشرده برای نوار آمار زنده */
function Pill({
  icon: Icon,
  tone,
  children,
}: {
  icon: React.ElementType;
  tone: "primary" | "warn" | "success";
  children: React.ReactNode;
}) {
  const color =
    tone === "primary" ? "var(--primary)" : tone === "warn" ? "var(--warn)" : "var(--success)";
  return (
    <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-cborder bg-ccard px-2.5 py-1.5 text-[10px] font-bold text-csoft">
      <Icon size={12} strokeWidth={2.1} style={{ color }} />
      {children}
    </span>
  );
}

export function HomeScreen({ onOpen }: { onOpen: (t: Tab) => void }) {
  const meetings = useApp((s) => s.meetings);
  const assignments = useApp((s) => s.assignments);
  const invitations = useApp((s) => s.invitations);
  const notifs = useApp((s) => s.notifs);
  const theme = useApp((s) => s.settings.theme);
  const updateSettings = useApp((s) => s.updateSettings);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  const todayKey = dateToKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // ---- آمار زنده ----
  const todayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === todayKey && m.type !== "prayer")
        .sort((a, b) => a.start - b.start),
    [meetings, todayKey],
  );
  const nextMeeting = todayMeetings.find((m) => m.start >= nowMin);
  const activeCount = assignments.filter((a) => a.status === "active").length;
  const lateCount = assignments.filter(
    (a) =>
      a.status === "active" &&
      (a.deadlineDateKey < todayKey ||
        (a.deadlineDateKey === todayKey && (a.deadlineMin ?? 24 * 60) < nowMin)),
  ).length;
  const pendingInvites = invitations.filter((i) => i.status === "pending").length;
  const unread = notifs.filter((n) => !n.read).length;

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">
        {/* ---------- هدر: نشان برنامه + تغییر سریع تم ---------- */}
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
          <button
            onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
            className="flex h-8 w-8 items-center justify-center rounded-[0.7rem] border border-cborder bg-ccard text-cmuted transition-transform active:scale-95"
            aria-label={theme === "dark" ? "پوسته روشن" : "پوسته تیره"}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </header>

        {/* ---------- خوشامد فشرده + ساعت زنده (بدون کارت) ---------- */}
        <section className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-cmuted">{greetingByHour(now.getHours())}،</p>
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

        {/* ---------- نوار وضعیت زنده (قرص‌های فشرده) ---------- */}
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Pill icon={CalendarClock} tone="primary">
            <span className="num">{toFa(todayMeetings.length)} جلسه امروز</span>
          </Pill>
          <Pill icon={ClipboardList} tone="primary">
            <span className="num">{toFa(activeCount)} تکلیف فعال</span>
          </Pill>
          {lateCount > 0 ? (
            <Pill icon={AlertCircle} tone="warn">
              <span className="num">{toFa(lateCount)} تأخیردار</span>
            </Pill>
          ) : (
            <Pill icon={CheckCircle2} tone="success">
              بدون تأخیر
            </Pill>
          )}
        </div>

        {/* ---------- عنوان بخش ---------- */}
        <div className="mb-2.5 mt-5 flex items-center justify-between px-0.5">
          <h2 className="text-[13px] font-extrabold text-ctext">ماژول‌ها</h2>
          <span className="text-[10px] font-bold text-cmuted">برای ورود انتخاب کنید</span>
        </div>

        {/* ---------- کاشی‌های فشرده لانچر (۳ستونه) ---------- */}
        <div className="grid grid-cols-3 gap-2.5">
          <Tile
            title="میزکار"
            icon={LayoutGrid}
            accent="--primary"
            onClick={() => onOpen("dashboard")}
          />
          <Tile
            title="تکالیف"
            icon={ClipboardList}
            accent="--indigo"
            badge={activeCount}
            onClick={() => onOpen("assignments")}
          />
          <Tile
            title="دعوت‌نامه‌ها"
            icon={MailPlus}
            accent="--violet"
            badge={pendingInvites}
            onClick={() => onOpen("invitations")}
          />
          <Tile
            title="اعلان‌ها"
            icon={Bell}
            accent="--warn"
            badge={unread}
            onClick={() => onOpen("notifications")}
          />
          <Tile
            title="مدیران"
            icon={Users}
            accent="--success"
            onClick={() => onOpen("status")}
          />
          <Tile
            title="تنظیمات"
            icon={Settings}
            accent="--cyan"
            onClick={() => onOpen("settings")}
          />
        </div>

        {/* ---------- نوار جلسه بعدی (لینک به میزکار) ---------- */}
        <button
          onClick={() => onOpen("dashboard")}
          className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-cborder bg-ccard px-3 py-2.5 text-right transition-transform active:scale-[0.98]"
          aria-label="ورود به میزکار اجرایی"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"
            aria-hidden
          >
            <CalendarClock size={16} strokeWidth={2} />
          </span>
          <span className="min-w-0 flex-1">
            {nextMeeting ? (
              <>
                <span className="block text-[9.5px] font-bold leading-4 text-cmuted">
                  جلسه بعدی امروز
                </span>
                <span className="num block truncate text-[11.5px] font-extrabold leading-5 text-ctext">
                  {nextMeeting.title} — {fmtTime(nextMeeting.start)}
                </span>
              </>
            ) : (
              <span className="block truncate text-[11px] font-bold leading-5 text-cmuted">
                {todayMeetings.length > 0
                  ? "جلسات امروز به پایان رسید"
                  : "امروز جلسه‌ای ثبت نشده است"}
              </span>
            )}
          </span>
          <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
        </button>
      </div>
    </div>
  );
}

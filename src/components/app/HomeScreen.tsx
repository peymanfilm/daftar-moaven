"use client";

// صفحه اصلی لانچر — پس از ورود، کاربر ماژول موردنظر را از کاشی‌ها انتخاب می‌کند
// طراحی Flat (بدون گرادیان و سایه)، توکن‌محور، RTL، اعداد فارسی

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CalendarClock,
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  MailPlus,
  Moon,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useApp, DIRECTORS } from "@/lib/store";
import { dateToKey, fmtJFull } from "@/lib/jalali";
import { fmtNow, fmtTime, toFa } from "@/lib/format";
import type { Tab } from "./BottomNav";

/** برچسب وقت بخشی از روز برای سلام‌وتعارف */
function greetingByHour(h: number): string {
  if (h < 12) return "صبح بخیر";
  if (h < 17) return "وقت بخیر";
  return "شب بخیر";
}

function Tile({
  title,
  sub,
  icon: Icon,
  accent,
  badge,
  onClick,
  wide,
  children,
}: {
  title: string;
  sub: string;
  icon: React.ElementType;
  accent: string; // نام توکن CSS مثل "--primary"
  badge?: number;
  onClick: () => void;
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={
        "relative flex flex-col rounded-[1.5rem] border border-cborder bg-ccard p-4 text-right transition-transform active:scale-[0.97] " +
        (wide ? "col-span-2 items-start gap-3 sm:flex-row sm:items-center" : "gap-3")
      }
      aria-label={`ورود به ${title}`}
    >
      {/* نشان اعلان (سمت پایانی RTL) */}
      {typeof badge === "number" && badge > 0 && (
        <span className="num absolute top-3.5 left-3.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold text-white" style={{ background: "var(--danger)" }}>
          {toFa(badge > 99 ? "۹۹+" : badge)}
        </span>
      )}

      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        style={{
          background: `color-mix(in srgb, var(${accent}) 14%, transparent)`,
          color: `var(${accent})`,
        }}
      >
        <Icon size={21} strokeWidth={1.9} />
      </span>

      <span className={"min-w-0 flex-1 " + (wide ? "" : "")}>
        <span className="block text-[13.5px] font-extrabold leading-5 text-ctext">{title}</span>
        <span className="mt-0.5 block truncate text-[10.5px] leading-4 text-cmuted">{sub}</span>
        {children}
      </span>

      <ChevronLeft size={15} className="shrink-0 self-center text-cmuted/60" aria-hidden />
    </button>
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
      <div className="mx-auto flex max-w-[430px] flex-col gap-4 px-4 pt-5">
        {/* ---------- نوار بالا: نشان برنامه + تغییر سریع تم ---------- */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 128 128">
                <rect x="38" y="66" width="12" height="26" rx="3" fill="currentColor" opacity=".8" />
                <rect x="56" y="54" width="12" height="38" rx="3" fill="currentColor" />
                <rect x="74" y="42" width="12" height="50" rx="3" fill="currentColor" opacity=".8" />
                <path d="M60 62 L76 80 L100 50" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-[13px] font-extrabold text-ctext">دفتر معاونت</span>
          </div>
          <button
            onClick={() => updateSettings({ theme: theme === "dark" ? "light" : "dark" })}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard text-cmuted transition-transform active:scale-95"
            aria-label={theme === "dark" ? "پوسته روشن" : "پوسته تیره"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        {/* ---------- کارت خوشامگویی + ساعت زنده ---------- */}
        <section className="glass-card px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-cmuted">{greetingByHour(now.getHours())}،</p>
              <h1 className="mt-0.5 text-[16px] font-extrabold leading-6 text-ctext">مسئول دفتر معاونت</h1>
            </div>
            <div className="text-left">
              <p className="num text-[24px] font-extrabold leading-7 text-cprimary">{fmtNow(now)}</p>
              <p className="mt-0.5 whitespace-nowrap text-[10.5px] font-bold text-cmuted">{fmtJFull(todayKey)}</p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[10.5px] font-bold text-csoft">
              <CalendarClock size={13} className="text-cprimary" />
              <span className="num">{toFa(todayMeetings.length)} جلسه امروز</span>
            </span>
            <span className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[10.5px] font-bold text-csoft">
              <ClipboardList size={13} className="text-cprimary" />
              <span className="num">{toFa(activeCount)} تکلیف فعال</span>
            </span>
          </div>
        </section>

        {/* ---------- عنوان بخش ---------- */}
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[13.5px] font-extrabold text-ctext">ماژول‌ها</h2>
          <span className="text-[10.5px] font-bold text-cmuted">یک بخش را انتخاب کنید</span>
        </div>

        {/* ---------- کاشی‌ها (بنتو) ---------- */}
        <div className="grid grid-cols-2 gap-3">
          {/* میزکار — کاشی شاخص دوستونه */}
          <Tile
            wide
            title="میزکار اجرایی"
            sub="تقویم جلسات، خط زمان و برنامه روز"
            icon={LayoutGrid}
            accent="--primary"
            onClick={() => onOpen("dashboard")}
          >
            <span className="mt-2 flex items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
              <CalendarClock size={14} className="shrink-0 text-cprimary" />
              {nextMeeting ? (
                <span className="num truncate text-[10.5px] font-bold text-csoft">
                  جلسه بعدی: {nextMeeting.title} — {fmtTime(nextMeeting.start)}
                </span>
              ) : (
                <span className="truncate text-[10.5px] font-bold text-cmuted">
                  {todayMeetings.length > 0 ? "جلسات امروز به پایان رسید" : "امروز جلسه‌ای ثبت نشده است"}
                </span>
              )}
            </span>
          </Tile>

          <Tile
            title="تکالیف و مصوبات"
            sub={lateCount > 0 ? `${toFa(activeCount)} فعال · ${toFa(lateCount)} تاخیردار` : `${toFa(activeCount)} تکلیف در جریان`}
            icon={ClipboardList}
            accent="--indigo"
            badge={activeCount}
            onClick={() => onOpen("assignments")}
          />

          <Tile
            title="دعوت‌نامه‌ها"
            sub={pendingInvites > 0 ? `${toFa(pendingInvites)} در انتظار پاسخ` : "همه پاسخ داده شدند"}
            icon={MailPlus}
            accent="--violet"
            badge={pendingInvites}
            onClick={() => onOpen("invitations")}
          />

          <Tile
            title="اعلان‌ها"
            sub={unread > 0 ? `${toFa(unread)} خوانده‌نشده` : "همه خوانده شده"}
            icon={Bell}
            accent="--warn"
            badge={unread}
            onClick={() => onOpen("notifications")}
          />

          <Tile
            title="مدیران و وضعیت"
            sub={`${toFa(DIRECTORS.length)} مدیر و معاون`}
            icon={Users}
            accent="--success"
            onClick={() => onOpen("status")}
          />

          <Tile
            title="تنظیمات"
            sub="پوسته، ساعات کاری و همگام‌سازی"
            icon={Settings}
            accent="--cyan"
            onClick={() => onOpen("settings")}
          />
        </div>
      </div>
    </div>
  );
}

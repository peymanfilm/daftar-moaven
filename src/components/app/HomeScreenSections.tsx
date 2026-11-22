"use client";

// بخش‌های مستقل صفحهٔ خانه — جدا شده از HomeScreen (جابه‌جایی صرف کد)
// کارت لنگر «رویداد بعدی»، نیازمند اقدام فوری، بنر ماموریت و شبکهٔ ماژول‌ها

import {
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  LayoutGrid,
  ListChecks,
  Plane,
  Settings,
  Users,
} from "lucide-react";
import { meetingTone } from "@/lib/constants";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { MEETING_TYPE_LABEL } from "@/lib/types";
import type { Assignment, Meeting, Mission } from "@/lib/types";
import type { Tab } from "./BottomNav";
import { C, tonal, Tile } from "./HomeScreenParts";

export function NextMeetingCard({
  nextMeeting,
  nextTone,
  nextOngoing,
  nowMin,
  onOpen,
}: {
  nextMeeting: Meeting | undefined;
  nextTone: ReturnType<typeof meetingTone> | undefined;
  nextOngoing: boolean;
  nowMin: number;
  onOpen: (t: Tab) => void;
}) {
  return nextMeeting && nextTone ? (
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
  );
}

export function UrgentSection({
  urgent,
  now,
  onOpen,
}: {
  urgent: Assignment[];
  now: Date;
  onOpen: (t: Tab) => void;
}) {
  return (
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
  );
}

export function MissionBanner({
  mission,
  missionMeetings,
  missionAssignments,
  todayKey,
  onOpenTrip,
  onOpen,
}: {
  mission: Mission | undefined;
  missionMeetings: number;
  missionAssignments: number;
  todayKey: string;
  onOpenTrip: () => void;
  onOpen: (t: Tab) => void;
}) {
  return (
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
  );
}

export function ModulesGrid({
  todayMeetings,
  awaitingCount,
  overdueCount,
  unread,
  onOpen,
  onOpenDirectors,
}: {
  todayMeetings: Meeting[];
  awaitingCount: number;
  overdueCount: number;
  unread: number;
  onOpen: (t: Tab) => void;
  onOpenDirectors: () => void;
}) {
  return (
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
  );
}

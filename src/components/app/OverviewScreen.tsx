"use client";

// داشبورد مدیریتی موبایل — مسیر: /?page=overview
//
// بازطراحی چندتبی: چهار تب متوالی برای خلوت‌ماندن صفحه (نوار تب‌ها هنگام اسکرول
// می‌چسبد و همیشه در دسترس است):
//   ۱) خلاصه — شاخص‌های کلان ۲×۲، تصمیم‌های منتظر، رویدادهای پیش‌رو
//   ۲) تکالیف — توزیع نوع سند، وضعیت چرخه، اهمیت، میانگین زمان رسیدگی
//   ۳) عملکرد — نرخ تحقق به‌موقع + بار کاری کامل مجریان با تأخیردار هر نفر
//   ۴) گزارش‌ها — گزارش‌های مدیریتی استخراجی از داده: معلق‌ها با سن، رکود،
//      بیشترین تأخیر، بحرانی، پیگیری هفته، تذکرها — فهرست وضعیت با نشان شدت
//      (الگوی Data-Dense Dashboard از UI/UX Pro Max؛ بدون نمودار تزئینی)
//
// این صفحه «تحلیل» است، نه «امروز من»؛ صفحهٔ اصلی کارهای امروز را نشان می‌دهد.
// همهٔ اعداد از دادهٔ واقعی (useApp/usePeople) می‌آیند؛ هیچ عدد ساختگی‌ای در
// صفحه نیست و هیچ سنجهٔ بی‌داده رندر نمی‌شود.

import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ClipboardList,
  Gavel,
  Hourglass,
  Timer,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { useNow } from "@/hooks/use-now";
import { dateToKey, fmtJDate } from "@/lib/jalali";
import { minutesToDeadline } from "@/lib/deadlines";
import { toFa } from "@/lib/format";
import type { DocType } from "@/lib/types";
import type { Tab } from "./BottomNav";
import { C } from "./overview/constants";
import {
  buildAvgDays,
  buildByImportance,
  buildByStatus,
  buildByType,
  buildEventGroups,
  buildEventRows,
  buildOnTimeOverall,
  buildPerf,
  buildUpcomingMeetings,
} from "./overview/data";
import {
  buildCriticalRows,
  buildFollowUpRows,
  buildPendingClosureRows,
  buildPendingExtRows,
  buildStaleRows,
  buildTopOverdueRows,
  buildTopReminderRows,
} from "./overview/report-rows";
import { SummaryTab } from "./overview/summary-tab";
import { TasksTab } from "./overview/tasks-tab";
import { PerfTab } from "./overview/perf-tab";
import { ReportsTab } from "./overview/reports-tab";

type DashTab = "summary" | "tasks" | "perf" | "reports";

const DASH_TABS: { key: DashTab; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "tasks", label: "تکالیف" },
  { key: "perf", label: "عملکرد" },
  { key: "reports", label: "گزارش‌ها" },
];

/** سقف ردیف هر گزارش مدیریتی موبایل */
export function OverviewScreen({
  onOpen,
  onOpenCat,
}: {
  onOpen: (t: Tab) => void;
  onOpenCat: (cat: DocType) => void;
}) {
  const assignments = useApp((s) => s.assignments);
  const meetings = useApp((s) => s.meetings);
  const people = usePeople();
  const nowMs = useNow(60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = dateToKey(now);
  const [tab, setTab] = useState<DashTab>("summary");

  // ===== شاخص‌های کلان =====
  const live = useMemo(() => assignments.filter((a) => a.status !== "archived"), [assignments]);
  const overdue = useMemo(
    () => live.filter((a) => a.status === "active" && minutesToDeadline(a, now) < 0).length,
    [live, now],
  );
  const awaitingExt = useMemo(() => live.filter((a) => a.status === "awaiting_ext").length, [live]);
  const awaitingClosure = useMemo(() => live.filter((a) => a.status === "awaiting_closure").length, [live]);
  const awaiting = awaitingExt + awaitingClosure;

  // ===== رویدادهای ۷ روز آینده =====
  const upcomingMeetings = useMemo(() => buildUpcomingMeetings(meetings, todayKey), [meetings, todayKey]);
  const eventGroups = useMemo(() => buildEventGroups(upcomingMeetings), [upcomingMeetings]);
  const { eventRows, shownEvents } = useMemo(() => buildEventRows(eventGroups, todayKey), [eventGroups, todayKey]);
  const moreEvents = upcomingMeetings.length > shownEvents;

  // ===== توزیع‌ها (تب تکالیف) =====
  const byType = useMemo(() => buildByType(live), [live]);
  const byStatus = useMemo(() => buildByStatus(assignments), [assignments]);
  const byImportance = useMemo(() => buildByImportance(assignments), [assignments]);

  const perf = useMemo(() => buildPerf(assignments, people, now), [assignments, people, now]);

  const onTimeOverall = useMemo(() => buildOnTimeOverall(assignments), [assignments]);

  const avgDays = useMemo(() => buildAvgDays(assignments), [assignments]);

  // ===== گزارش‌های مدیریتی (تب گزارش‌ها) — همه از دادهٔ محلی همگام‌شده =====
  // توابع کمکی ردیف‌های گزارش — با useCallback پایدار می‌شوند تا وابستگی‌های
  // استنباطی React Compiler با آرایهٔ دستی memoها بخواند (preserve-manual-memoization)
  const execNameOf = useCallback<(a: (typeof assignments)[number]) => string>(
    (a) => a.mainDgNames?.[0] ?? people.find((p) => p.id === a.mainDgId)?.name ?? "—",
    [people],
  );
  const andMoreOf = useCallback<(a: (typeof assignments)[number]) => string>(
    (a) => {
      const base = execNameOf(a);
      const n = a.mainDgIds?.length ?? 1;
      return n > 1 ? `${base} و ${toFa(n - 1)} نفر دیگر` : base;
    },
    [execNameOf],
  );

  const pendingExtRows = useMemo(() => buildPendingExtRows(live, andMoreOf), [live, people, andMoreOf]);
  const pendingClosureRows = useMemo(() => buildPendingClosureRows(live, andMoreOf), [live, people, andMoreOf]);
  const staleRows = useMemo(() => buildStaleRows(live, nowMs, andMoreOf), [live, people, nowMs, andMoreOf]);
  const topOverdueRows = useMemo(() => buildTopOverdueRows(live, now, andMoreOf), [live, people, now, andMoreOf]);
  const criticalRows = useMemo(() => buildCriticalRows(live, now, andMoreOf), [live, people, now, andMoreOf]);
  const followUpRows = useMemo(() => buildFollowUpRows(live, todayKey, andMoreOf), [live, people, todayKey, andMoreOf]);
  const topReminderRows = useMemo(() => buildTopReminderRows(live, andMoreOf), [live, people, andMoreOf]);

  const kpis = [
    {
      label: "تکالیف فعال",
      value: live.length,
      color: C.primary,
      icon: ClipboardList,
      onClick: () => onOpen("assignments"),
    },
    {
      label: "دارای تأخیر",
      value: overdue,
      color: C.danger,
      icon: AlertTriangle,
      onClick: () => onOpen("followups"),
    },
    {
      label: "در انتظار تصمیم",
      value: awaiting,
      color: C.warn,
      icon: Timer,
      onClick: () => onOpen("followups"),
    },
    {
      label: "رویدادهای ۷ روز آینده",
      value: upcomingMeetings.length,
      color: C.indigo,
      icon: CalendarDays,
      onClick: () => onOpen("dashboard"),
    },
  ];

  // تصمیم‌های منتظر — فقط وقتی نوبت اقدام ماست
  const decisions = [
    { label: "درخواست تمدید", value: awaitingExt, icon: Hourglass, color: C.warn },
    { label: "درخواست اختتام", value: awaitingClosure, icon: Gavel, color: C.primary },
    { label: "تأخیردار", value: overdue, icon: AlertTriangle, color: C.danger },
  ].filter((d) => d.value > 0);

  const maxType = Math.max(1, ...byType.map((x) => x.count));
  const maxStatus = Math.max(1, ...byStatus.map((x) => x.count));

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">

        {/* ===== سرصفحه ===== */}
        <header>
          <h1 className="text-[17px] font-extrabold leading-6 text-ctext">داشبورد</h1>
          <p className="num mt-0.5 text-[12px] text-cmuted">{fmtJDate(todayKey, { withWeekday: true })}</p>
        </header>

        {/* ===== نوار تب‌های متوالی — هنگام اسکرول می‌چسبد ===== */}
        <div
          className="sticky top-0 z-10 -mx-4 mt-3 flex gap-2 overflow-x-auto border-b border-cborder bg-cbg px-4 py-2.5"
          role="tablist"
          aria-label="بخش‌های داشبورد"
        >
          {DASH_TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={
                "shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 " +
                (tab === t.key
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard text-csoft")
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-3">

          {/* ================= تب خلاصه ================= */}
          {tab === "summary" && (
            <SummaryTab
              kpis={kpis}
              decisions={decisions}
              onOpen={onOpen}
              upcomingMeetings={upcomingMeetings}
              eventRows={eventRows}
              moreEvents={moreEvents}
            />
          )}

          {/* ================= تب تکالیف ================= */}
          {tab === "tasks" && (
            <TasksTab
              live={live}
              byType={byType}
              maxType={maxType}
              byStatus={byStatus}
              maxStatus={maxStatus}
              byImportance={byImportance}
              assignments={assignments}
              avgDays={avgDays}
              onOpenCat={onOpenCat}
            />
          )}

          {/* ================= تب عملکرد ================= */}
          {tab === "perf" && (
            <PerfTab
              onTimeOverall={onTimeOverall}
              assignments={assignments}
              perf={perf}
            />
          )}

          {/* ================= تب گزارش‌ها ================= */}
          {tab === "reports" && (
            <ReportsTab
              pendingExtRows={pendingExtRows}
              pendingClosureRows={pendingClosureRows}
              staleRows={staleRows}
              topOverdueRows={topOverdueRows}
              criticalRows={criticalRows}
              followUpRows={followUpRows}
              topReminderRows={topReminderRows}
              assignments={assignments}
              onOpen={onOpen}
            />
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

// داشبورد مدیریتی موبایل — مسیر: /?page=overview
//
// بازطراحی چندتبی: چهار تب متوالی برای خلوت‌ماندن صفحه (نوار تب‌ها هنگام اسکرول
// می‌چسبد و همیشه در دسترس است):
//   ۱) خلاصه — شاخص‌های کلان ۲×۲، تصمیم‌های منتظر، رویدادهای پیش‌رو
//   ۲) تکالیف — توزیع نوع سند، وضعیت چرخه، اهمیت، میانگین زمان رسیدگی
//   ۳) عملکرد — نرخ تحقق به‌موقع + بار کاری کامل مجریان با تأخیردار هر نفر
//   ۴) روند — ثبت در برابر خاتمه، هفته به هفته + جمع هفتهٔ جاری
//
// این صفحه «تحلیل» است، نه «امروز من»؛ صفحهٔ اصلی کارهای امروز را نشان می‌دهد.
// همهٔ اعداد از دادهٔ واقعی (useApp/usePeople) می‌آیند؛ هیچ عدد ساختگی‌ای در
// صفحه نیست و هیچ سنجهٔ بی‌داده رندر نمی‌شود.

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Gavel,
  Hourglass,
  Timer,
  TrendingUp,
  Users,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { useNow } from "@/hooks/use-now";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { minutesToDeadline } from "@/lib/deadlines";
import { fmtTime, toFa } from "@/lib/format";
import { meetingTone } from "@/lib/constants";
import {
  ASSIGNMENT_STATUS_LABEL,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
  MEETING_STATUS_META,
  isPrayerMeeting,
  type AssignmentStatus,
  type DocType,
  type Meeting,
} from "@/lib/types";
import { Avatar } from "./Avatar";
import type { Tab } from "./BottomNav";

const CATS: DocType[] = ["note", "council", "memo", "verbal"];
const STATUSES: AssignmentStatus[] = ["active", "awaiting_ext", "awaiting_closure", "archived"];

/** پالت معنایی توکن‌محور — رنگ‌ها فقط از متغیرهای تم می‌آیند */
const C = {
  primary: "var(--primary)",
  indigo: "var(--indigo)",
  cyan: "var(--cyan)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
  muted: "var(--muted)",
} as const;

/** لایهٔ تُنال تخت: رنگ متن + پس‌زمینهٔ نرمِ هم‌خانواده (بدون hex و سایه) */
function tonal(color: string): { color: string; background: string } {
  return { color, background: `color-mix(in srgb, ${color} 14%, transparent)` };
}

type DashTab = "summary" | "tasks" | "perf" | "trend";

const DASH_TABS: { key: DashTab; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "tasks", label: "تکالیف" },
  { key: "perf", label: "عملکرد" },
  { key: "trend", label: "روند" },
];

/** حداکثر ردیف رویداد در داشبورد — مابقی با «مشاهدهٔ همه» به صفحهٔ رویدادها می‌رود */
const MAX_EVENT_ROWS = 6;

/** برچسب گروه روزانه: امروز / فردا / «شنبه ۱۲ آبان» */
function dayLabelFor(key: string, todayKey: string): string {
  const d = diffDaysKeys(key, todayKey);
  if (d <= 0) return "امروز";
  if (d === 1) return "فردا";
  return fmtJDate(key, { withYear: false, withWeekday: true });
}

/** کاشی شاخص کلان — وقتی مقدار صفر است، با رنگ خنثی و آرام رندر می‌شود */
function KpiTile({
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
  const c = value === 0 ? C.muted : color;
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[92px] cursor-pointer flex-col items-start justify-between rounded-2xl border border-cborder bg-ccard p-3 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(c)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <span className="num text-[22px] font-extrabold leading-none" style={{ color: c }}>
        {toFa(value)}
      </span>
      <span className="num w-full truncate text-[11.5px] font-bold text-cmuted">{label}</span>
    </button>
  );
}

/** سرصفحهٔ بخش: آیکون تُنال کوچک + عنوان + زیرعنوان اختیاری */
function SectionHead({
  icon: Icon,
  color,
  title,
  subtitle,
}: {
  icon: React.ElementType;
  color: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(color)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <h2 className="truncate text-[14.5px] font-extrabold leading-5 text-ctext">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-[11.5px] leading-4 text-cmuted">{subtitle}</p> : null}
      </div>
    </div>
  );
}

/** ردیف رویداد پیش‌رو: ساعت + نقطهٔ رنگی نوع + عنوان + برچسب وضعیت (در صورت برگزاری) */
function EventRow({ m, onClick }: { m: Meeting; onClick: () => void }) {
  const tone = meetingTone(m.type);
  const settled = m.status === "done" || m.status === "cancelled";
  return (
    <li>
      <button
        onClick={onClick}
        className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
      >
        <span className="num w-12 shrink-0 text-[12.5px] font-extrabold text-csoft">{fmtTime(m.start)}</span>
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tone.color }} aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ctext">{m.title}</span>
        {settled && m.status && (
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={tonal(m.status === "done" ? C.success : C.danger)}
          >
            {MEETING_STATUS_META[m.status].short}
          </span>
        )}
      </button>
    </li>
  );
}

/** ستون عمودی روند — برچسب مقدار فقط برای مقادیر بزرگ‌تر از صفر، حداقل ارتفاع میله ۴px */
function TrendBar({ value, max, color, title }: { value: number; max: number; color: string; title: string }) {
  const h = value > 0 ? Math.max((value / max) * 74, 4) : 0;
  return (
    <div className="flex h-full w-3 flex-col items-center justify-end gap-1" title={title}>
      {value > 0 && (
        <>
          <span className="num text-[9.5px] font-extrabold leading-none text-cmuted">{toFa(value)}</span>
          <span className="w-full rounded-t-[4px]" style={{ height: h, background: color }} />
        </>
      )}
    </div>
  );
}

/** ردیف میلهٔ افقی — برچسب + مقدار + درصد اختیاری */
function BarRow({
  label,
  value,
  total,
  color,
  onClick,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  onClick?: () => void;
}) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  const body = (
    <>
      <span className="w-[76px] shrink-0 truncate text-right text-[12.5px] font-bold text-ctext">{label}</span>
      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ccard2">
        <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color }} />
      </span>
      <span className="num w-8 shrink-0 text-left text-[12.5px] font-extrabold text-csoft">{toFa(value)}</span>
    </>
  );
  if (!onClick) {
    return <div className="flex min-h-[36px] items-center gap-2 px-1">{body}</div>;
  }
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${toFa(value)}`}
      className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
    >
      {body}
    </button>
  );
}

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
  const upcomingMeetings = useMemo(
    () =>
      meetings
        .filter(
          (m) =>
            m.dateKey >= todayKey &&
            m.dateKey <= addDaysKey(todayKey, 7) &&
            m.status !== "cancelled" &&
            !isPrayerMeeting(m),
        )
        .sort((a, b) => (a.dateKey === b.dateKey ? a.start - b.start : a.dateKey < b.dateKey ? -1 : 1)),
    [meetings, todayKey],
  );

  // گروه‌بندی روزانه — حداکثر ۳ روز نخست
  const eventGroups = useMemo(() => {
    const groups: { key: string; items: Meeting[] }[] = [];
    for (const m of upcomingMeetings) {
      const last = groups[groups.length - 1];
      if (last && last.key === m.dateKey) {
        last.items.push(m);
      } else if (groups.length < 3) {
        groups.push({ key: m.dateKey, items: [m] });
      } else {
        break;
      }
    }
    return groups;
  }, [upcomingMeetings]);

  // ردیف‌های نمایشی — سقف ۶ ردیف رویداد؛ اگر بیشتر شد، «مشاهدهٔ همه» ظاهر می‌شود
  const { eventRows, shownEvents } = useMemo(() => {
    const rows: ({ kind: "day"; key: string; label: string } | { kind: "event"; m: Meeting })[] = [];
    let shown = 0;
    for (const g of eventGroups) {
      if (shown >= MAX_EVENT_ROWS) break;
      rows.push({ kind: "day", key: g.key, label: dayLabelFor(g.key, todayKey) });
      for (const m of g.items) {
        if (shown >= MAX_EVENT_ROWS) break;
        rows.push({ kind: "event", m });
        shown += 1;
      }
    }
    return { eventRows: rows, shownEvents: shown };
  }, [eventGroups, todayKey]);
  const moreEvents = upcomingMeetings.length > shownEvents;

  // ===== توزیع‌ها (تب تکالیف) =====
  const byType = useMemo(
    () =>
      CATS.map((c) => ({
        key: c,
        label: DOC_TYPE_LABEL[c],
        count: live.filter((a) => a.docType === c).length,
      })),
    [live],
  );
  const byStatus = useMemo(
    () =>
      STATUSES.map((s) => ({
        key: s,
        label: ASSIGNMENT_STATUS_LABEL[s],
        count: assignments.filter((a) => a.status === s).length,
      })),
    [assignments],
  );
  const byImportance = useMemo(
    () => [
      { key: "normal", label: IMPORTANCE_LABEL.normal, count: assignments.filter((a) => a.importance === "normal").length, color: C.muted },
      { key: "urgent", label: IMPORTANCE_LABEL.urgent, count: assignments.filter((a) => a.importance === "urgent").length, color: C.warn },
      { key: "critical", label: IMPORTANCE_LABEL.critical, count: assignments.filter((a) => a.importance === "critical").length, color: C.danger },
    ],
    [assignments],
  );

  // ===== عملکرد مجریان (تب عملکرد) — تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود =====
  const perf = useMemo(() => {
    const map = new Map<string, { active: number; overdue: number; archived: number; onTime: number }>();
    for (const a of assignments) {
      for (const id of new Set(a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId])) {
        const row = map.get(id) ?? { active: 0, overdue: 0, archived: 0, onTime: 0 };
        if (a.status === "archived") {
          row.archived += 1;
          if ((a.delayDays ?? 0) <= 0) row.onTime += 1;
        } else {
          row.active += 1;
          if (a.status === "active" && minutesToDeadline(a, now) < 0) row.overdue += 1;
        }
        map.set(id, row);
      }
    }
    return [...map.entries()]
      .map(([id, s]) => {
        const p = people.find((x) => x.id === id);
        return {
          id,
          name: p?.name ?? id,
          color: p?.color ?? "#64748b",
          photo: p?.photo,
          ...s,
          onTimeRate: s.archived > 0 ? Math.round((s.onTime / s.archived) * 100) : null,
        };
      })
      .filter((r) => r.active > 0 || r.archived > 0)
      .sort((x, y) => y.active - x.active || y.overdue - x.overdue);
  }, [assignments, people, now]);

  // نرخ تحقق کل — از تکالیف خاتمه‌یافته
  const onTimeOverall = useMemo(() => {
    const closed = assignments.filter((a) => a.status === "archived");
    if (closed.length === 0) return null;
    const onTime = closed.filter((a) => (a.delayDays ?? 0) <= 0).length;
    return Math.round((onTime / closed.length) * 100);
  }, [assignments]);

  // ===== میانگین زمان رسیدگی =====
  const avgDays = useMemo(() => {
    const closed = assignments.filter((a) => a.status === "archived" && a.closedDateKey);
    if (closed.length === 0) return null;
    const sum = closed.reduce(
      (acc, a) => acc + Math.max(diffDaysKeys(a.closedDateKey!, a.regDateKey), 0),
      0,
    );
    return Math.round((sum / closed.length) * 10) / 10;
  }, [assignments]);

  // ===== روند ۶ هفته: ثبت در برابر تکمیل =====
  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; done: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const end = w * 7;
      const regs = assignments.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= end && d > end - 7;
      }).length;
      const done = assignments.filter((a) => {
        if (a.status !== "archived" || !a.closedDateKey) return false;
        const d = diffDaysKeys(a.closedDateKey, todayKey);
        return d <= end && d > end - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته`, regs, done });
    }
    return weeks;
  }, [assignments, todayKey]);
  const maxTrend = Math.max(1, ...trend.map((t) => Math.max(t.regs, t.done)));
  const trendEmpty = trend.every((w) => w.regs === 0 && w.done === 0);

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
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {kpis.map((k) => (
                  <KpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} color={k.color} onClick={k.onClick} />
                ))}
              </div>

              {decisions.length > 0 && (
                <section className="rounded-2xl border border-cborder bg-ccard p-4">
                  <SectionHead icon={Timer} color={C.warn} title="تصمیم‌های منتظر" subtitle="مواردی که نوبت اقدام شماست" />
                  <ul className="mt-2.5 space-y-1">
                    {decisions.map((d) => (
                      <li key={d.label}>
                        <button
                          onClick={() => onOpen("followups")}
                          aria-label={`${d.label}: ${toFa(d.value)} مورد`}
                          className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-1 text-right transition-colors hover:bg-ccard2 active:scale-[0.98]"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(d.color)}>
                            <d.icon size={14} strokeWidth={2} />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-bold text-ctext">{d.label}</span>
                          <span className="num text-[15px] font-extrabold" style={{ color: d.color }}>
                            {toFa(d.value)}
                          </span>
                          <ChevronLeft size={14} className="shrink-0 text-cmuted" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead
                  icon={CalendarDays}
                  color={C.primary}
                  title="رویدادهای پیش‌رو"
                  subtitle={<span className="num">رویدادهای ثبت‌شدهٔ ۷ روز آینده</span>}
                />
                {upcomingMeetings.length === 0 ? (
                  <div className="flex flex-col items-center gap-1.5 py-5">
                    <CalendarDays size={18} className="text-cmuted/70" aria-hidden />
                    <p className="num text-[12.5px] font-medium text-cmuted">در ۷ روز آینده رویدادی ثبت نشده است</p>
                  </div>
                ) : (
                  <ul className="mt-2 space-y-0.5">
                    {eventRows.map((r) =>
                      r.kind === "day" ? (
                        <li
                          key={`day-${r.key}`}
                          className="num flex min-h-[26px] items-end pb-0.5 pt-1.5 text-[11px] font-bold text-cmuted"
                        >
                          {r.label}
                        </li>
                      ) : (
                        <EventRow key={r.m.id} m={r.m} onClick={() => onOpen("dashboard")} />
                      ),
                    )}
                    {moreEvents && (
                      <li>
                        <button
                          onClick={() => onOpen("dashboard")}
                          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed border-cborder text-[12.5px] font-bold text-cprimary transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                        >
                          مشاهدهٔ همه
                          <ChevronLeft size={14} aria-hidden />
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* ================= تب تکالیف ================= */}
          {tab === "tasks" && (
            <>
              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead
                  icon={BarChart3}
                  color={C.indigo}
                  title="توزیع تکالیف فعال بر اساس نوع"
                  subtitle="با لمس هر ردیف، همان دسته در صفحهٔ تکالیف باز می‌شود"
                />
                {live.length === 0 ? (
                  <p className="py-3 text-center text-[12.5px] text-cmuted">تکلیف فعالی ثبت نشده است.</p>
                ) : (
                  <ul className="mt-2.5 space-y-1">
                    {byType.map((row) => (
                      <li key={row.key}>
                        <BarRow label={row.label} value={row.count} total={maxType} color={C.indigo} onClick={() => onOpenCat(row.key)} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead icon={ClipboardList} color={C.primary} title="وضعیت چرخهٔ کارتابل" subtitle="کل تکالیف در چهار مرحلهٔ چرخه" />
                <ul className="mt-2.5 space-y-1">
                  {byStatus.map((row) => (
                    <li key={row.key}>
                      <BarRow
                        label={row.label}
                        value={row.count}
                        total={maxStatus}
                        color={
                          row.key === "active"
                            ? C.primary
                            : row.key === "archived"
                              ? C.success
                              : C.warn
                        }
                      />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead icon={AlertTriangle} color={C.danger} title="اهمیت تکالیف" subtitle="ترکیب کل تکالیف بر پایهٔ سطح اهمیت" />
                <ul className="mt-2.5 space-y-1">
                  {byImportance.map((row) => (
                    <li key={row.key}>
                      <BarRow label={row.label} value={row.count} total={Math.max(1, assignments.length)} color={row.color} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <SectionHead icon={CheckCircle2} color={C.success} title="میانگین زمان رسیدگی" />
                {avgDays === null ? (
                  <p className="text-[12px] leading-5 text-cmuted">
                    تکلیف خاتمه‌یافته‌ای برای محاسبهٔ میانگین ثبت نشده است.
                  </p>
                ) : (
                  <div className="rounded-xl bg-ccard2 px-3.5 py-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="num text-[22px] font-extrabold leading-none text-ctext">{toFa(avgDays)}</span>
                      <span className="text-[12.5px] font-bold text-cmuted">روز</span>
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
                      مبنای محاسبه: فاصلهٔ تاریخ ثبت تا تاریخ خاتمه — فقط تکالیف بایگانی‌شده وارد میانگین می‌شوند.
                    </p>
                  </div>
                )}
              </section>
            </>
          )}

          {/* ================= تب عملکرد ================= */}
          {tab === "perf" && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-cborder bg-ccard p-3.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(C.success)}>
                    <CheckCircle2 size={14} strokeWidth={2} />
                  </span>
                  <p className="num mt-2 text-[22px] font-extrabold leading-none text-csuccess">
                    {onTimeOverall === null ? "—" : `${toFa(onTimeOverall)}٪`}
                  </p>
                  <p className="mt-1 text-[11.5px] font-bold text-cmuted">نرخ تحقق به‌موقع کل</p>
                </div>
                <div className="rounded-2xl border border-cborder bg-ccard p-3.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={tonal(C.cyan)}>
                    <Archive size={14} strokeWidth={2} />
                  </span>
                  <p className="num mt-2 text-[22px] font-extrabold leading-none text-ctext">
                    {toFa(assignments.filter((a) => a.status === "archived").length)}
                  </p>
                  <p className="mt-1 text-[11.5px] font-bold text-cmuted">تکلیف خاتمه‌یافته</p>
                </div>
              </div>

              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead icon={Users} color={C.cyan} title="بار کاری مجریان" subtitle="فعال، تأخیردار و خاتمه‌یافتهٔ هر مسئول" />
                {perf.length === 0 ? (
                  <p className="py-3 text-center text-[12.5px] text-cmuted">تکلیفی برای نمایش بار کاری وجود ندارد.</p>
                ) : (
                  <ul className="mt-2.5 space-y-2.5">
                    {perf.map((row) => {
                      const maxActive = Math.max(1, ...perf.map((x) => x.active));
                      const pct = Math.round((row.active / maxActive) * 100);
                      return (
                        <li key={row.id} className="flex items-start gap-2.5">
                          <Avatar name={row.name} color={row.color} src={row.photo} size={26} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13px] font-bold text-ctext">{row.name}</span>
                              <span className="num shrink-0 text-[12.5px] font-extrabold text-cprimary">{toFa(row.active)} فعال</span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: C.primary }} />
                            </div>
                            <div className="num mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-bold text-cmuted">
                              {row.overdue > 0 && (
                                <span className="text-cdanger">تأخیردار {toFa(row.overdue)}</span>
                              )}
                              <span>خاتمه‌یافته {toFa(row.archived)}</span>
                              {row.onTimeRate !== null && (
                                <span style={{ color: row.onTimeRate >= 80 ? C.success : row.onTimeRate >= 50 ? C.warn : C.danger }}>
                                  تحقق {toFa(row.onTimeRate)}٪
                                </span>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* ================= تب روند ================= */}
          {tab === "trend" && (
            <>
              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <SectionHead
                  icon={TrendingUp}
                  color={C.success}
                  title={<span className="num">روند ثبت و تکمیل — ۶ هفته اخیر</span>}
                  subtitle="ثبت در برابر خاتمه، هفته به هفته"
                />
                {trendEmpty ? (
                  <p className="num py-3 text-center text-[12.5px] text-cmuted">
                    در ۶ هفتهٔ اخیر تکلیفی ثبت یا تکمیل نشده است
                  </p>
                ) : (
                  <>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      {trend.map((w) => (
                        <div key={w.label} className="flex min-w-0 flex-1 flex-col items-center">
                          <div className="flex h-[92px] w-full items-end justify-center gap-1">
                            <TrendBar value={w.regs} max={maxTrend} color={C.indigo} title={`ثبت: ${toFa(w.regs)}`} />
                            <TrendBar value={w.done} max={maxTrend} color={C.success} title={`تکمیل: ${toFa(w.done)}`} />
                          </div>
                          <span className="num mt-1.5 text-[10.5px] font-bold text-cmuted">{w.label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center justify-center gap-4 text-[11.5px] font-bold text-cmuted">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: C.indigo }} aria-hidden /> ثبت
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ background: C.success }} aria-hidden /> تکمیل
                      </span>
                    </div>
                  </>
                )}
              </section>

              {trend[5] && (
                <section className="rounded-2xl border border-cborder bg-ccard p-4">
                  <SectionHead icon={ClipboardList} color={C.primary} title="جمع هفتهٔ جاری" subtitle="از شنبهٔ این هفته تا امروز" />
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-ccard2 px-3.5 py-3">
                      <p className="num text-[20px] font-extrabold leading-none" style={{ color: C.indigo }}>
                        {toFa(trend[5].regs)}
                      </p>
                      <p className="mt-1 text-[11.5px] font-bold text-cmuted">تکلیف ثبت‌شده</p>
                    </div>
                    <div className="rounded-xl bg-ccard2 px-3.5 py-3">
                      <p className="num text-[20px] font-extrabold leading-none" style={{ color: C.success }}>
                        {toFa(trend[5].done)}
                      </p>
                      <p className="mt-1 text-[11.5px] font-bold text-cmuted">تکلیف خاتمه‌یافته</p>
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

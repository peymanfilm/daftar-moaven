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
  Archive,
  BarChart3,
  BellRing,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Flame,
  Gavel,
  Hourglass,
  PauseCircle,
  Timer,
  Users,
  Workflow,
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

type DashTab = "summary" | "tasks" | "perf" | "reports";

const DASH_TABS: { key: DashTab; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "tasks", label: "تکالیف" },
  { key: "perf", label: "عملکرد" },
  { key: "reports", label: "گزارش‌ها" },
];

/** سقف ردیف هر گزارش مدیریتی موبایل */
const INSIGHT_TAKE = 5;
/** آستانهٔ رکود — روز */
const STALE_DAYS = 14;
const DAY_MS = 86400000;

/** یک ردیف گزارش مدیریتی موبایل */
type ReportRowData = { id: string; title: string; meta: string; chip: { text: string; tone: string } | null };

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

/** ردیف گزارش مدیریتی — نقطهٔ رنگی شدت + عنوان + متادیتا + نشان روز */
function ReportRow({
  title,
  meta,
  chip,
  dotColor,
  onClick,
}: {
  title: string;
  meta: string;
  chip: { text: string; tone: string } | null;
  dotColor: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        onClick={onClick}
        aria-label={`${title} — ${meta}${chip ? ` (${chip.text})` : ""}`}
        className="flex min-h-[48px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
      >
        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: dotColor }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-ctext">{title}</span>
          <span className="block truncate text-[11px] text-cmuted">{meta}</span>
        </span>
        {chip && (
          <span
            className="num shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold"
            style={tonal(chip.tone)}
          >
            {chip.text}
          </span>
        )}
      </button>
    </li>
  );
}

/** سربرگ یک گزارش مدیریتی موبایل — آیکن تُنال + عنوان + شمارنده + زیرعنوان */
function ReportHead({
  icon: Icon,
  color,
  title,
  subtitle,
  count,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  subtitle: string;
  count: number;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={tonal(color)}>
        <Icon size={14} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-1.5 text-[14px] font-extrabold leading-5 text-ctext">
          <span className="truncate">{title}</span>
          {count > 0 && (
            <span className="num shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-black" style={tonal(color)}>
              {toFa(count)}
            </span>
          )}
        </h2>
        <p className="mt-0.5 truncate text-[11px] leading-4 text-cmuted">{subtitle}</p>
      </div>
    </div>
  );
}

/** کارت یک گزارش مدیریتی موبایل — فهرست وضعیت اولویت‌دار با نشان شدت (بدون نمودار) */
function ReportSection({
  icon,
  color,
  title,
  subtitle,
  rows,
  onOpen,
}: {
  icon: React.ElementType;
  color: string;
  title: string;
  subtitle: string;
  rows: ReportRowData[];
  onOpen: () => void;
}) {
  return (
    <section className="rounded-2xl border border-cborder bg-ccard p-4">
      <ReportHead icon={icon} color={color} title={title} subtitle={subtitle} count={rows.length} />
      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-1.5 rounded-xl bg-ccard2 px-3 py-2.5 text-[12px] font-bold text-cmuted">
          <CheckCircle2 size={13} style={{ color: C.success }} aria-hidden />
          موردی نیست — وضعیت مطلوب
        </p>
      ) : (
        <ul className="mt-1.5 space-y-0.5">
          {rows.map((r) => (
            <ReportRow key={r.id} title={r.title} meta={r.meta} chip={r.chip} dotColor={color} onClick={onOpen} />
          ))}
        </ul>
      )}
    </section>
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

  // درخواست‌های معلق — قدیمی‌ترین نخست؛ سن درخواست از آخرین به‌روزرسانی
  const pendingExtRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.status === "awaiting_ext")
        .sort((x, y) => x.updatedAt - y.updatedAt)
        .slice(0, INSIGHT_TAKE)
        .map((a) => ({
          id: a.id,
          title: a.title,
          meta: `${andMoreOf(a)} · در انتظار تصمیم معاون`,
          chip: null,
        })),
    [live, people, andMoreOf],
  );
  const pendingClosureRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.status === "awaiting_closure")
        .sort((x, y) => x.updatedAt - y.updatedAt)
        .slice(0, INSIGHT_TAKE)
        .map((a) => ({
          id: a.id,
          title: a.title,
          meta: `${andMoreOf(a)} · در انتظار تصمیم دبیرخانه`,
          chip: null,
        })),
    [live, people, andMoreOf],
  );

  // تکالیف راکد — فعال با بیش از ۱۴ روز بی‌به‌روزرسانی، کهنه‌ترین نخست
  const staleRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.status === "active" && nowMs - a.updatedAt > STALE_DAYS * DAY_MS)
        .sort((x, y) => x.updatedAt - y.updatedAt)
        .slice(0, INSIGHT_TAKE)
        .map((a) => ({
          id: a.id,
          title: a.title,
          meta: `${andMoreOf(a)}${a.lastAction ? ` · آخرین اقدام: ${a.lastAction}` : ""}`,
          chip: { text: `${toFa(Math.floor((nowMs - a.updatedAt) / DAY_MS))} روز رکود`, tone: C.warn },
        })),
    [live, people, nowMs, andMoreOf],
  );

  // بیشترین تأخیرها — فعال با مهلت گذشته، بزرگ‌ترین تأخیر نخست
  const topOverdueRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.status === "active")
        .map((a) => ({ a, min: minutesToDeadline(a, now) }))
        .filter((x) => x.min < 0)
        .sort((x, y) => x.min - y.min)
        .slice(0, INSIGHT_TAKE)
        .map(({ a, min }) => ({
          id: a.id,
          title: a.title,
          meta: andMoreOf(a),
          chip: { text: `${toFa(Math.max(1, Math.ceil(-min / 1440)))} روز تأخیر`, tone: C.danger },
        })),
    [live, people, now, andMoreOf],
  );

  // بحرانی در جریان — اهمیت «آنی و حائز اهمیت»، نزدیک‌ترین مهلت نخست
  const criticalRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.importance === "critical")
        .map((a) => ({ a, min: minutesToDeadline(a, now) }))
        .sort((x, y) => x.min - y.min)
        .slice(0, INSIGHT_TAKE)
        .map(({ a, min }) => {
          const chip =
            min < 0
              ? { text: `${toFa(Math.max(1, Math.ceil(-min / 1440)))} روز گذشته`, tone: C.danger }
              : min < 1440
                ? { text: "مهلت امروز", tone: C.warn }
                : { text: `${toFa(Math.ceil(min / 1440))} روز مانده`, tone: min <= 2 * 1440 ? C.warn : C.success };
          return {
            id: a.id,
            title: a.title,
            meta: `${andMoreOf(a)} · ${ASSIGNMENT_STATUS_LABEL[a.status]}`,
            chip,
          };
        }),
    [live, people, now, andMoreOf],
  );

  // پیگیری‌های هفتهٔ جاری — تعیین‌شده برای ۷ روز آینده
  const followUpRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.followUpDateKey && a.followUpDateKey >= todayKey && a.followUpDateKey <= addDaysKey(todayKey, 7))
        .sort((x, y) => (x.followUpDateKey! < y.followUpDateKey! ? -1 : 1))
        .slice(0, INSIGHT_TAKE)
        .map((a) => {
          const d = diffDaysKeys(a.followUpDateKey!, todayKey);
          return {
            id: a.id,
            title: a.title,
            meta: `${andMoreOf(a)}${a.followUpLabel ? ` · ${a.followUpLabel}` : ""}`,
            chip: { text: d === 0 ? "امروز" : `${toFa(d)} روز دیگر`, tone: d === 0 ? C.warn : C.cyan },
          };
        }),
    [live, people, todayKey, andMoreOf],
  );

  // بیشترین تذکر پیامکی — کاندیدای مداخله
  const topReminderRows = useMemo<ReportRowData[]>(
    () =>
      live
        .filter((a) => a.remindersSent > 0)
        .sort((x, y) => y.remindersSent - x.remindersSent)
        .slice(0, INSIGHT_TAKE)
        .map((a) => ({
          id: a.id,
          title: a.title,
          meta: `${andMoreOf(a)} · آخرین اقدام: ${a.lastAction || "—"}`,
          chip: { text: `${toFa(a.remindersSent)} تذکر`, tone: C.warn },
        })),
    [live, people, andMoreOf],
  );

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

          {/* ================= تب گزارش‌ها ================= */}
          {tab === "reports" && (
            <>
              <ReportSection
                icon={Hourglass}
                color={C.warn}
                title="درخواست‌های تمدید معلق"
                subtitle="قدیمی‌ترین نخست — نوبت تصمیم معاون"
                rows={pendingExtRows}
                onOpen={() => onOpen("followups")}
              />
              <ReportSection
                icon={Gavel}
                color={C.cyan}
                title="درخواست‌های اختتام معلق"
                subtitle="قدیمی‌ترین نخست — نوبت تصمیم دبیرخانه"
                rows={pendingClosureRows}
                onOpen={() => onOpen("followups")}
              />
              <ReportSection
                icon={PauseCircle}
                color={C.warn}
                title="تکالیف راکد"
                subtitle="فعال با بیش از ۱۴ روز بی‌به‌روزرسانی"
                rows={staleRows}
                onOpen={() => onOpen("assignments")}
              />
              <ReportSection
                icon={AlertTriangle}
                color={C.danger}
                title="بیشترین تأخیرها"
                subtitle="فعال، مرتب بر اساس بزرگ‌ترین تأخیر"
                rows={topOverdueRows}
                onOpen={() => onOpen("followups")}
              />
              <ReportSection
                icon={Flame}
                color={C.danger}
                title="بحرانی در جریان"
                subtitle="اهمیت «آنی و حائز اهمیت» — نزدیک‌ترین مهلت نخست"
                rows={criticalRows}
                onOpen={() => onOpen("assignments")}
              />
              <ReportSection
                icon={CalendarClock}
                color={C.cyan}
                title="پیگیری‌های هفتهٔ جاری"
                subtitle="تعیین‌شده برای ۷ روز آینده"
                rows={followUpRows}
                onOpen={() => onOpen("followups")}
              />
              <ReportSection
                icon={BellRing}
                color={C.warn}
                title="بیشترین تذکر پیامکی"
                subtitle="تکالیفی که بیشترین یادآوری را خورده‌اند — کاندیدای مداخله"
                rows={topReminderRows}
                onOpen={() => onOpen("followups")}
              />

              {/* سلامت چرخه — سنجه‌های متنی بدون نمودار */}
              <section className="rounded-2xl border border-cborder bg-ccard p-4">
                <ReportHead icon={Workflow} color={C.success} title="سلامت چرخهٔ اختتام و تمدید" subtitle="از تاریخچهٔ اقدامات تکالیف همگام‌شده" count={0} />
                {(() => {
                  const events = assignments.flatMap((a) => a.history ?? []);
                  const count = (k: string) => events.filter((e) => e.action === k).length;
                  const submitted = count("submit_closure");
                  const approved = count("approve_closure") + count("terminate");
                  const rejected = count("reject_closure");
                  const defect = submitted > 0 ? Math.round((rejected / submitted) * 100) : null;
                  return (
                    <>
                      <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-cprimary">{toFa(submitted)}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">ثبت اختتام</p>
                        </div>
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-csuccess">{toFa(approved)}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">تایید و خاتمه</p>
                        </div>
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-cdanger">{toFa(rejected)}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">رد و بازگشت</p>
                        </div>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-cwarn">{defect === null ? "—" : `${toFa(defect)}٪`}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">نرخ نقص</p>
                        </div>
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-csuccess">{toFa(count("approve_ext"))}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">تایید تمدید</p>
                        </div>
                        <div className="rounded-xl bg-ccard2 px-3 py-2.5">
                          <p className="num text-[18px] font-extrabold leading-none text-cdanger">{toFa(count("reject_ext"))}</p>
                          <p className="mt-1 text-[10.5px] font-bold text-cmuted">رد تمدید</p>
                        </div>
                      </div>
                      {events.length === 0 && (
                        <p className="mt-2 text-[11px] leading-4 text-cmuted">
                          تاریخچهٔ اقدامات این دستگاه هنوز کامل همگام نشده است — این بخش با تکالیفِ ثبت‌شده پس از ارتقا پر می‌شود.
                        </p>
                      )}
                    </>
                  );
                })()}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

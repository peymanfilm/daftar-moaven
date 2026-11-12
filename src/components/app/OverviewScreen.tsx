"use client";

// داشبورد مدیریتی موبایل — مسیر: /?page=overview
//
// این صفحه «تحلیل» است، نه «امروز من». صفحهٔ اصلی (خانه) کارهای امروز و
// اقدام‌های فوری را نشان می‌دهد؛ اینجا شاخص و روند و توزیع‌ها هستند و هر سنجه
// به فهرست مرتبط و فیلترشده می‌برد. ساختار بازطراحی‌شده:
//   ۱) سرصفحه: عنوان + تاریخ شمسی امروز
//   ۲) شبکهٔ ۲×۲ شاخص‌های کلان — صفر، آرام و بی‌هشدار نمایش داده می‌شود
//   ۳) رویدادهای پیش‌رو (۷ روز آینده) — گروه‌بندی روزانه، حداکثر ۳ روز / ۶ ردیف
//   ۴) توزیع تکالیف فعال بر اساس نوع — هر ردیف به فیلتر همان دسته می‌رود
//   ۵) بار کاری مسئولان — ۵ نفر اول با آواتار
//   ۶) روند ثبت و تکمیل ۶ هفته اخیر — برچسب مقدار روی ستون‌ها
//   ۷) میانگین زمان رسیدگی — ردیف آماری فشرده (بدون کارت کامل)
//
// همهٔ اعداد از دادهٔ واقعی (useApp/usePeople) می‌آیند؛ هیچ نموداری بدون داده
// رندر نمی‌شود و هیچ عدد ساختگی‌ای در صفحه وجود ندارد.

import { useMemo } from "react";
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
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
import { DOC_TYPE_LABEL, MEETING_STATUS_META, isPrayerMeeting, type DocType, type Meeting } from "@/lib/types";
import { Avatar } from "./Avatar";
import type { Tab } from "./BottomNav";

const CATS: DocType[] = ["note", "council", "memo", "verbal"];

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

  // ===== شاخص‌های کلان =====
  const live = useMemo(() => assignments.filter((a) => a.status !== "archived"), [assignments]);
  const overdue = useMemo(
    () => live.filter((a) => a.status === "active" && minutesToDeadline(a, now) < 0).length,
    [live, now],
  );
  const awaiting = useMemo(
    () => live.filter((a) => a.status === "awaiting_ext" || a.status === "awaiting_closure").length,
    [live],
  );

  // رویدادهای ۷ روز آینده — بدون لغوشده و بدون «نماز/اذان» (دادهٔ قدیمی)؛
  // بازدید درون‌سازمانی رویداد واقعی است و باید دیده شود (هم‌سان با صفحهٔ خانه)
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

  // ===== توزیع بر اساس نوع سند (هر چهار دسته) =====
  const byType = useMemo(
    () =>
      CATS.map((c) => ({
        key: c,
        label: DOC_TYPE_LABEL[c],
        count: live.filter((a) => a.docType === c).length,
      })),
    [live],
  );
  const maxType = Math.max(1, ...byType.map((x) => x.count));

  // ===== بار کاری مجریان (۵ نفر اول) — تکلیف چندمجری به‌ازای هر مجری شمرده می‌شود =====
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of live) {
      for (const id of new Set(a.mainDgIds?.length ? a.mainDgIds : [a.mainDgId])) {
        map.set(id, (map.get(id) ?? 0) + 1);
      }
    }
    return [...map.entries()]
      .map(([id, count]) => {
        const p = people.find((x) => x.id === id);
        return { id, count, name: p?.name ?? id, color: p?.color ?? "#64748b", photo: p?.photo };
      })
      .sort((x, y) => y.count - x.count)
      .slice(0, 5);
  }, [live, people]);
  const maxOwner = Math.max(1, ...byOwner.map((x) => x.count));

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

  // ===== میانگین زمان رسیدگی — فقط رکوردهای خاتمه‌یافته با هر دو تاریخ =====
  const avgDays = useMemo(() => {
    const closed = assignments.filter((a) => a.status === "archived" && a.closedDateKey);
    if (closed.length === 0) return null;
    const sum = closed.reduce(
      (acc, a) => acc + Math.max(diffDaysKeys(a.closedDateKey!, a.regDateKey), 0),
      0,
    );
    return Math.round((sum / closed.length) * 10) / 10;
  }, [assignments]);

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

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">

        {/* ===== ۱) سرصفحه ===== */}
        <header>
          <h1 className="text-[17px] font-extrabold leading-6 text-ctext">داشبورد</h1>
          <p className="num mt-0.5 text-[12px] text-cmuted">{fmtJDate(todayKey, { withWeekday: true })}</p>
        </header>

        <div className="mt-4 space-y-3">

          {/* ===== ۲) شاخص‌های کلان ===== */}
          <div className="grid grid-cols-2 gap-2.5">
            {kpis.map((k) => (
              <KpiTile key={k.label} icon={k.icon} label={k.label} value={k.value} color={k.color} onClick={k.onClick} />
            ))}
          </div>

          {/* ===== ۳) رویدادهای پیش‌رو ===== */}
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

          {/* ===== ۴) توزیع تکالیف فعال بر اساس نوع ===== */}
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
              <ul className="mt-3 space-y-1">
                {byType.map((row) => (
                  <li key={row.key}>
                    <button
                      onClick={() => onOpenCat(row.key)}
                      aria-label={`${row.label}: ${toFa(row.count)} تکلیف فعال`}
                      className="flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-right transition-colors hover:bg-ccard2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                    >
                      <span className="w-20 shrink-0 truncate text-right text-[12.5px] font-bold text-ctext">
                        {row.label}
                      </span>
                      <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ccard2">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${(row.count / maxType) * 100}%`, background: C.indigo }}
                        />
                      </span>
                      <span className="num w-7 shrink-0 text-left text-[12.5px] font-extrabold text-csoft">
                        {toFa(row.count)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ===== ۵) بار کاری مسئولان ===== */}
          <section className="rounded-2xl border border-cborder bg-ccard p-4">
            <SectionHead
              icon={Users}
              color={C.cyan}
              title="بار کاری مسئولان"
              subtitle={<span className="num">۵ مسئول نخست بر پایهٔ تکالیف فعال</span>}
            />
            {byOwner.length === 0 ? (
              <p className="py-3 text-center text-[12.5px] text-cmuted">تکلیف فعالی برای نمایش بار کاری وجود ندارد.</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {byOwner.map((row) => (
                  <li key={row.id} className="flex min-h-[44px] items-center gap-2 px-1">
                    <Avatar name={row.name} color={row.color} src={row.photo} size={24} />
                    <span className="w-[72px] shrink-0 truncate text-[12.5px] font-bold text-ctext">{row.name}</span>
                    <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ccard2">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${(row.count / maxOwner) * 100}%`, background: C.primary }}
                      />
                    </span>
                    <span className="num w-7 shrink-0 text-left text-[12.5px] font-extrabold text-csoft">
                      {toFa(row.count)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ===== ۶) روند ثبت و تکمیل — ۶ هفته اخیر ===== */}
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

          {/* ===== ۷) میانگین زمان رسیدگی — ردیف فشرده، نه کارت کامل ===== */}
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
        </div>
      </div>
    </div>
  );
}

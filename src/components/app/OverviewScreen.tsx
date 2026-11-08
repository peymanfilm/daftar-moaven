"use client";

// داشبورد مدیریتی موبایل — مسیر: /?page=overview
//
// این صفحه «تحلیل» است، نه «امروز من». صفحهٔ اصلی (خانه) کارهای امروز و
// اقدام‌های فوری را نشان می‌دهد؛ اینجا شاخص و روند و توزیع‌ها هستند و هر کدام
// کاربر را به فهرست مرتبط و فیلترشده می‌برند. هیچ نموداری بدون داده رندر نمی‌شود.

import { useMemo } from "react";
import { AlertTriangle, CalendarDays, CheckCircle2, ClipboardList, Timer } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { minutesToDeadline } from "@/lib/deadlines";
import { toFa } from "@/lib/format";
import { DOC_TYPE_LABEL, type Assignment, type DocType } from "@/lib/types";
import { useNow } from "@/hooks/use-now";
import type { Tab } from "./BottomNav";

const CATS: DocType[] = ["note", "council", "memo", "verbal"];

const C = {
  primary: "var(--primary)",
  indigo: "var(--indigo)",
  success: "var(--success)",
  warn: "var(--warn)",
  danger: "var(--danger)",
} as const;

function tonal(color: string) {
  return { color, background: `color-mix(in srgb, ${color} 14%, transparent)` };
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

  const live = useMemo(() => assignments.filter((a) => a.status !== "archived"), [assignments]);
  const overdue = live.filter((a) => a.status === "active" && minutesToDeadline(a, now) < 0).length;
  const awaiting = live.filter(
    (a) => a.status === "awaiting_ext" || a.status === "awaiting_closure",
  ).length;
  const upcomingMeetings = meetings.filter(
    (m) => m.dateKey >= todayKey && m.dateKey <= addDaysKey(todayKey, 7) && m.status !== "cancelled",
  );

  // توزیع بر اساس نوع سند (هر چهار دسته)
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

  // بار کاری مسئولان (۵ نفر اول)
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of live) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()]
      .map(([id, count]) => ({
        id,
        count,
        name: people.find((p) => p.id === id)?.name ?? id,
      }))
      .sort((x, y) => y.count - x.count)
      .slice(0, 5);
  }, [live, people]);
  const maxOwner = Math.max(1, ...byOwner.map((x) => x.count));

  // روند ۶ هفته: ثبت در برابر تکمیل
  const trend = useMemo(() => {
    const today = dateToKey(now);
    const weeks: { label: string; regs: number; done: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const end = w * 7;
      const regs = assignments.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, today);
        return d <= end && d > end - 7;
      }).length;
      const done = assignments.filter((a) => {
        if (a.status !== "archived" || !a.closedDateKey) return false;
        const d = diffDaysKeys(a.closedDateKey, today);
        return d <= end && d > end - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, done });
    }
    return weeks;
  }, [assignments, now]);
  const maxTrend = Math.max(1, ...trend.map((t) => Math.max(t.regs, t.done)));

  // میانگین زمان رسیدگی — فقط رکوردهای خاتمه‌یافته با هر دو تاریخ
  const avgDays = useMemo(() => {
    const closed = assignments.filter((a) => a.status === "archived" && a.closedDateKey);
    if (closed.length === 0) return null;
    const sum = closed.reduce(
      (acc, a: Assignment) => acc + Math.max(diffDaysKeys(a.closedDateKey!, a.regDateKey), 0),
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
      label: "رویدادها ۷ روز آینده",
      value: upcomingMeetings.length,
      color: C.indigo,
      icon: CalendarDays,
      onClick: () => onOpen("dashboard"),
    },
  ];

  return (
    <div className="screen-in h-full overflow-y-auto pb-24" dir="rtl">
      <div className="mx-auto flex max-w-[430px] flex-col px-4 pt-4">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-[17px] font-extrabold text-ctext">داشبورد</h1>
            <p className="text-[12.5px] text-cmuted">شاخص‌ها و روند تکالیف و رویدادها — {fmtJDate(todayKey)}</p>
          </div>
        </header>

        {/* شاخص‌های کلان */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <button
                key={k.label}
                onClick={k.onClick}
                className="rounded-2xl border border-cborder bg-ccard p-3 text-right transition-colors hover:border-cprimary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cprimary/40 active:scale-[0.98]"
                aria-label={`${k.label}: ${toFa(k.value)}`}
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={tonal(k.color)}>
                    <Icon size={15} />
                  </span>
                  <span className="text-[12.5px] font-bold text-cmuted">{k.label}</span>
                </span>
                <span className="num mt-2 block text-[23px] font-extrabold leading-none" style={{ color: k.color }}>
                  {toFa(k.value)}
                </span>
              </button>
            );
          })}
        </div>

        {/* توزیع بر اساس نوع سند */}
        <section className="mt-4 rounded-2xl border border-cborder bg-ccard p-4">
          <h2 className="text-[15px] font-extrabold text-ctext">توزیع تکالیف فعال بر اساس نوع</h2>
          <p className="mt-0.5 text-[11.5px] text-cmuted">با لمس هر ردیف، همان دسته در صفحهٔ تکالیف باز می‌شود</p>
          <ul className="mt-3 space-y-2">
            {byType.map((row) => (
              <li key={row.key}>
                <button
                  onClick={() => onOpenCat(row.key)}
                  className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-right transition-colors hover:bg-ccard2"
                >
                  <span className="w-24 shrink-0 truncate text-[13px] font-bold text-ctext">{row.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-ccard2">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(row.count / maxType) * 100}%`, background: C.indigo }}
                    />
                  </span>
                  <span className="num w-6 shrink-0 text-left text-[12.5px] font-bold text-cmuted">
                    {toFa(row.count)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* بار کاری مسئولان */}
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard p-4">
          <h2 className="text-[15px] font-extrabold text-ctext">بار کاری مسئولان</h2>
          <p className="mt-0.5 text-[11.5px] text-cmuted">تعداد تکالیف فعال هر مسئول اصلی</p>
          {byOwner.length === 0 ? (
            <p className="mt-2 text-[13px] text-cmuted">تکلیف فعالی وجود ندارد.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {byOwner.map((row) => (
                <li key={row.id} className="flex items-center gap-2">
                  <span className="w-24 shrink-0 truncate text-[13px] font-bold text-ctext">{row.name}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-ccard2">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(row.count / maxOwner) * 100}%`, background: C.primary }}
                    />
                  </span>
                  <span className="num w-6 shrink-0 text-left text-[12.5px] font-bold text-cmuted">
                    {toFa(row.count)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* روند ۶ هفته */}
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard p-4">
          <h2 className="text-[15px] font-extrabold text-ctext">روند ثبت و تکمیل — ۶ هفته اخیر</h2>
          <div className="mt-3 flex items-end justify-between gap-2">
            {trend.map((w) => (
              <div key={w.label} className="flex flex-1 flex-col items-center">
                <div className="flex h-24 w-full items-end justify-center gap-1">
                  <span
                    className="w-2.5 rounded-t-sm"
                    style={{ height: `${Math.max((w.regs / maxTrend) * 90, 2)}%`, background: C.indigo }}
                    title={`ثبت: ${w.regs}`}
                  />
                  <span
                    className="w-2.5 rounded-t-sm"
                    style={{ height: `${Math.max((w.done / maxTrend) * 90, 2)}%`, background: C.success }}
                    title={`تکمیل: ${w.done}`}
                  />
                </div>
                <span className="num mt-1 text-[11px] font-bold text-cmuted">{w.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-center gap-4 text-[11.5px] text-cmuted">
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: C.indigo }} /> ثبت
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm" style={{ background: C.success }} /> تکمیل
            </span>
          </div>
        </section>

        {/* میانگین زمان رسیدگی */}
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ctext">
            <CheckCircle2 size={15} style={{ color: C.success }} />
            میانگین زمان رسیدگی
          </h2>
          <p className="num mt-1 text-[23px] font-extrabold leading-none text-ctext">
            {avgDays === null ? "—" : `${toFa(avgDays)} روز`}
          </p>
          <p className="mt-1.5 text-[11.5px] leading-4 text-cmuted">
            مبنای محاسبه: فاصلهٔ تاریخ ثبت تا تاریخ خاتمه؛ فقط تکالیف بایگانی‌شده‌ای که هر دو تاریخ را دارند وارد
            محاسبه می‌شوند.
          </p>
        </section>
      </div>
    </div>
  );
}

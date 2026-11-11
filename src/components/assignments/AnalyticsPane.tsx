"use client";

// پنل «تحلیل» — داشبورد گزارش تحلیلی و رتبه‌بندی مدیران (صفحه ۱۳ طرح، فاز ۲)
// همهٔ اعداد به‌صورت قطعی از استور محاسبه می‌شوند (بدون ثابت ساختگی)
// طراحی تخت: نمودار میله‌ای سه‌ستونه با رنگ‌های تخت سازمانی

import { useMemo, useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { dateToKey, diffDaysKeys, parseJKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { MINUTES_PER_DAY } from "@/lib/constants";
import { Avatar } from "@/components/app/Avatar";
import type { Assignment } from "@/lib/types";

type Period = "week" | "month" | "quarter" | "year";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "year", label: "سالانه" },
];

/** آیا تاریخ ثبت تکلیف در بازهٔ انتخابی است؟ (هفته = ۷ روز اخیر، ماه/سال جلالی، سه‌ماهه = ۳ ماه جلالی اخیر) */
function inPeriod(a: Assignment, period: Period, todayKey: string): boolean {
  if (period === "week") {
    const d = diffDaysKeys(a.regDateKey, todayKey);
    return d >= -6 && d <= 0;
  }
  const reg = parseJKey(a.regDateKey);
  const now = parseJKey(todayKey);
  if (period === "month") return reg.jy === now.jy && reg.jm === now.jm;
  if (period === "quarter") {
    const cur = now.jy * 12 + (now.jm - 1);
    const r = reg.jy * 12 + (reg.jm - 1);
    return r <= cur && r >= cur - 2;
  }
  return reg.jy === now.jy;
}

export function AnalyticsPane() {
  const assignments = useApp((s) => s.assignments);
  const people = usePeople();
  const [period, setPeriod] = useState<Period>("month");
  const [now] = useState(() => new Date());
  const todayKey = dateToKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const stats = useMemo(() => {
    const list = assignments.filter((a) => inPeriod(a, period, todayKey));
    const archived = list.filter((a) => a.status === "archived");
    const nonArchived = list.filter((a) => a.status !== "archived");
    const total = list.length;

    // نرخ تحقق = (تعداد بایگانی + مجموع نسبت پیشرفت فعال‌ها) / کل بازه
    const sumProgress = nonArchived.reduce((n, a) => n + a.progress, 0);
    const rate = total > 0 ? Math.round((100 * (archived.length + sumProgress / 100)) / total) : 0;

    // میانگین زمان پاسخگویی: فاصلهٔ ثبت تا خاتمه برای بایگانی‌شده‌های بازه
    const closedOnes = archived.filter((a) => a.closedDateKey);
    const avgResp =
      closedOnes.length > 0
        ? closedOnes.reduce((n, a) => n + diffDaysKeys(a.closedDateKey!, a.regDateKey), 0) / closedOnes.length
        : null;

    // موارد بحرانی و رسوب‌کرده: اهمیت آنی یا (فعال و از مهلت گذشته)
    const overMin = (a: Assignment) =>
      diffDaysKeys(a.deadlineDateKey, todayKey) * MINUTES_PER_DAY + (a.deadlineMin - nowMin);
    const criticalCount = list.filter(
      (a) => a.status !== "archived" && (a.importance === "critical" || (a.status === "active" && overMin(a) < 0)),
    ).length;

    // نمودار وضعیت: تکمیل‌شده / در حال اقدام / تاخیردار
    const completed = archived.length;
    const inProgress = nonArchived.length;
    const delayed = list.filter((a) => a.status === "active" && overMin(a) < 0).length;

    // رتبه‌بندی مدیران (حداقل یک تکلیف در بازه)
    type Row = { id: string; rate: number; lateActive: number };
    const rows = people.filter((p) => p.kind === "director")
      .map((p) => {
        const mine = list.filter((a) => a.mainDgId === p.id);
        if (mine.length === 0) return null;
        const arc = mine.filter((a) => a.status === "archived").length;
        const act = mine.filter((a) => a.status !== "archived");
        const sp = act.reduce((n, a) => n + a.progress, 0);
        const r: Row = {
          id: p.id,
          rate: Math.round((100 * (arc + sp / 100)) / mine.length),
          lateActive: mine.filter((a) => a.status === "active" && overMin(a) < 0).length,
        };
        return r;
      })
      .filter((r): r is Row => r !== null)
      .sort((a, b) => b.rate - a.rate);

    return { total, rate, avgResp, criticalCount, completed, inProgress, delayed, rows };
  }, [assignments, people, period, todayKey, nowMin]);

  const maxBar = Math.max(stats.completed, stats.inProgress, stats.delayed, 1);
  const avgText =
    stats.avgResp === null
      ? "—"
      : `${toFa(stats.avgResp.toFixed(1)).replace(".", "٫")} روز`;

  const bars = [
    { label: "تکمیل‌شده", count: stats.completed, color: "bg-csuccess" },
    { label: "در حال اقدام", count: stats.inProgress, color: "bg-cprimary" },
    { label: "تاخیردار", count: stats.delayed, color: "bg-cdanger" },
  ];

  return (
    <div className="space-y-3 pt-1">
      {/* چیپ‌های بازهٔ زمانی */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {PERIODS.map((p) => {
          const sel = period === p.key;
          return (
            <button
              key={p.key}
              onClick={() => setPeriod(p.key)}
              aria-pressed={sel}
              className={
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* ردیف KPI */}
      <div className="grid grid-cols-2 gap-3">
        {/* نرخ تحقق کل */}
        <div className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
          <span className="text-[13px] font-bold text-cmuted">نرخ تحقق کل</span>
          <div className="num mt-1 text-[32px] font-extrabold leading-none text-ctext">٪{toFa(stats.rate)}</div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-cmuted/20">
            <div className="h-full rounded-full bg-cprimary" style={{ width: `${Math.min(100, Math.max(0, stats.rate))}%` }} />
          </div>
        </div>

        {/* میانگین زمان پاسخگویی */}
        <div className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
          <span className="flex items-center gap-1.5 text-[13px] font-bold text-cmuted">
            <Clock size={13} className="text-cprimary" aria-hidden />
            میانگین زمان پاسخگویی
          </span>
          <div className="num mt-1.5 text-[27px] font-extrabold leading-none text-ctext">{avgText}</div>
          <p className="mt-2 text-[11.5px] text-cmuted">از ثبت تا خاتمه — تکالیف بایگانی‌شدهٔ بازه</p>
        </div>

        {/* موارد بحرانی و رسوب‌کرده */}
        <div className="col-span-2 flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cdanger/10 text-cdanger">
            <AlertTriangle size={22} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14.5px] font-bold">موارد بحرانی و رسوب‌کرده</p>
            <p className="text-[13px] text-cmuted">نیازمند پیگیری فوری</p>
          </div>
          <span className="num text-[27px] font-extrabold leading-none text-cdanger">{toFa(stats.criticalCount)}</span>
        </div>
      </div>

      {/* وضعیت تکالیف — نمودار میله‌ای تخت */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">وضعیت تکالیف</h3>
        <div className="mt-3 flex items-end gap-3">
          {bars.map((b) => {
            const pct = (b.count / maxBar) * 100;
            return (
              <div key={b.label} className="flex flex-1 flex-col items-center">
                <span className="num h-5 text-[14px] font-extrabold text-ctext">{toFa(b.count)}</span>
                <div className="flex h-28 w-full items-end" role="img" aria-label={`${b.label}: ${b.count}`}>
                  <div
                    className={"w-full rounded-t-lg " + b.color}
                    style={{ height: `${Math.max(pct, (6 / 112) * 100)}%`, minHeight: 6 }}
                  />
                </div>
                <span className="mt-1.5 text-center text-[12px] leading-4 text-cmuted">{b.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* رتبه‌بندی مدیران */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">رتبه‌بندی مدیران</h3>
        <div className="mt-2.5 space-y-2">
          {stats.rows.map((row, i) => {
            const p = people.find((x) => x.id === row.id);
            if (!p) return null;
            const rank = i + 1;
            return (
              <div key={row.id} className="flex items-center gap-2.5 rounded-2xl border border-cborder bg-ccard2 p-3">
                <Avatar name={p.name} color={p.color} src={p.photo} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-bold">{p.name}</p>
                  <p className="truncate text-[12px] text-cmuted">{p.role}</p>
                  {row.lateActive > 0 && (
                    <p className="num mt-0.5 text-[12px] font-bold text-cdanger">({toFa(row.lateActive)} تاخیر فعال)</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="num text-[15px] font-extrabold text-ctext">تحقق ٪{toFa(row.rate)}</span>
                  <span
                    className={
                      "num rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                      (rank === 1
                        ? "bg-csuccess text-white"
                        : rank === 2
                          ? "bg-cprimary text-white"
                          : "border border-cborder bg-ccard2 text-cmuted")
                    }
                  >
                    رتبه {toFa(rank)}
                  </span>
                </div>
              </div>
            );
          })}

          {stats.rows.length === 0 && (
            <p className="py-8 text-center text-[13.5px] text-cmuted">در این بازه تکلیفی ثبت نشده است</p>
          )}
        </div>
      </section>
    </div>
  );
}

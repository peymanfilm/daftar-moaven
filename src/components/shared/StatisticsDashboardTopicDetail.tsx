"use client";

// جزئیات موضوع آماری (سرکارت، آخرین وضعیت معتبر، تاریخچهٔ نسخه‌ها، نسخهٔ انتخاب‌شده،
// مقایسه، جزئیات تغییرات و ابطال) — جدا شده از StatisticsDashboard.tsx (فقط انتقال کد)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import type { Dispatch, SetStateAction } from "react";
import { History, Layers } from "lucide-react";
import type { ComparisonRow } from "@/lib/statistics-comparison";
import { toFa } from "@/lib/format";
import { StatisticsOrgChart } from "@/components/shared/StatisticsOrgChart";
import { Tree } from "./StatisticsDashboardTree";
import { button, card, field, jalali, stamp } from "./statistics-dashboard-core";
import type { Report, Topic } from "./statistics-dashboard-core";

export function StatisticsDashboardTopicDetail({
  topic,
  current,
  reports,
  selected,
  baseline,
  comparison,
  selectedId,
  setSelectedId,
  setTopic,
  setCurrent,
  setComparison,
  compareId,
  setCompareId,
  nextCursor,
  busy,
  loadMore,
  compare,
  invalidate,
  invalidationReason,
  setInvalidationReason,
  writable,
}: {
  topic: Topic;
  current: Report | null;
  reports: Report[];
  selected: Report | undefined;
  baseline: Report | undefined;
  comparison: { from: string; to: string; rows: ComparisonRow[] } | null;
  selectedId: string;
  setSelectedId: Dispatch<SetStateAction<string>>;
  setTopic: Dispatch<SetStateAction<Topic | null>>;
  setCurrent: Dispatch<SetStateAction<Report | null>>;
  setComparison: Dispatch<SetStateAction<{ from: string; to: string; rows: ComparisonRow[] } | null>>;
  compareId: string;
  setCompareId: Dispatch<SetStateAction<string>>;
  nextCursor: string | null;
  busy: boolean;
  loadMore: () => Promise<void>;
  compare: () => Promise<void>;
  invalidate: () => Promise<void>;
  invalidationReason: string;
  setInvalidationReason: Dispatch<SetStateAction<string>>;
  writable: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold">{topic.title}</h3>
            <p className="num mt-1 text-xs text-cmuted">
              نسخه {toFa(topic.revision)} · واحد: {topic.unitLabel}
            </p>
          </div>
          <button
            type="button"
            className={button}
            onClick={() => { setTopic(null); setCurrent(null); setComparison(null); }}
          >
            بازگشت به فهرست
          </button>
        </div>
        {!current && (
          <p className="rounded-xl border border-cborder bg-ccard2 p-3 text-sm leading-6 text-cmuted">
            برای این موضوع در بازهٔ انتخابی گزارش معتبری ثبت نشده است.
          </p>
        )}
      </div>

      {current && (
        <div className={card}>
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-cborder pb-4">
            <div>
              <p className="text-xs font-bold text-cprimary">آخرین وضعیت معتبر</p>
              <h4 className="mt-1 text-lg font-extrabold">{topic.title}</h4>
              <p className="num mt-1 text-xs text-cmuted">
                تاریخ مرجع {jalali(current.referenceDate)} · نسخه {toFa(current.revision)}
              </p>
            </div>
            <div className="min-w-36 rounded-xl bg-cprimary-soft px-4 py-3 text-right text-cprimary">
              <span className="block text-xs font-semibold">مجموع ثبت‌شده</span>
              <span className="num mt-1 block text-2xl font-extrabold">{toFa(current.total)}</span>
              <span className="block text-xs">{topic.unitLabel}</span>
            </div>
          </div>
           <p className="text-xs text-cmuted">
            ثبت‌کننده: {current.author?.name ?? "نامشخص"} · {stamp(current.createdAt)}
          </p>
          <StatisticsOrgChart
            total={current.total}
            unitLabel={topic.unitLabel}
            dimensions={current.snapshot}
          />
          <p className="text-sm text-cmuted">
            منبع: {current.source || "ثبت نشده"} · توضیح: {current.description || "ثبت نشده"}
          </p>
        </div>
      )}

          {reports.length > 0 && (
            <div className={card}>
              <div className="flex items-center gap-2">
                <History size={16} className="shrink-0 text-cprimary" aria-hidden />
                <div>
                  <h4 className="text-sm font-bold">تاریخچهٔ نسخه‌ها</h4>
                  <p className="mt-0.5 text-xs text-cmuted">برای مشاهدهٔ جزئیات، یک نسخه را انتخاب کنید.</p>
                </div>
              </div>
          <div className="space-y-2">
            {reports.map((report) => (
              <button
                type="button"
                key={report.id}
                className={`${button} w-full text-right ${selectedId === report.id ? "border-cprimary bg-cprimary-soft text-cprimary" : ""}`}
                onClick={() => { setSelectedId(report.id); setComparison(null); }}
              >
                <span className="num">
                  نسخه {toFa(report.revision)} · {jalali(report.referenceDate)} · {toFa(report.total)} {topic.unitLabel}
                </span>
                {report.invalidation && <span className="text-cdanger"> · ابطال‌شده</span>}
                <span className="block text-xs text-cmuted">
                  {report.author?.name ?? "نامشخص"} · {stamp(report.createdAt)}
                </span>
              </button>
            ))}
          </div>
          {nextCursor && (
            <button type="button" className={button} disabled={busy} onClick={() => void loadMore()}>
              نمایش نسخه‌های قدیمی‌تر
            </button>
          )}
        </div>
      )}


      {selected && selected.id !== current?.id && (
        <div className={card}>
          <h4 className="text-sm font-bold">نسخهٔ انتخاب‌شده {toFa(selected.revision)}</h4>
          <p className="num rounded-xl border border-cborder bg-ccard2 p-3 text-sm font-bold">
            کل: {toFa(selected.total)} {topic.unitLabel}
          </p>
          {selected.snapshot.map((dimension) => (
            <div key={dimension.id} className="rounded-xl border border-cborder p-3">
              <p className="text-sm font-bold">{dimension.name}</p>
              <Tree nodes={dimension.categories} unitLabel={topic.unitLabel} total={selected.total} />
            </div>
          ))}
        </div>
      )}

      {reports.length > 1 && selected && (
        <div className={card}>
          <div className="flex items-center gap-2">
            <Layers size={16} className="shrink-0 text-cprimary" aria-hidden />
            <h4 className="text-sm font-bold">مقایسهٔ نسخه‌ها</h4>
          </div>
          <label className="block text-sm text-csoft">
            نسخهٔ پایه
            <select
              className={field}
              value={compareId}
              onChange={(event) => { setCompareId(event.target.value); setComparison(null); }}
            >
              <option value="">انتخاب نسخه پایه</option>
              {reports
                .filter((report) => report.id !== selected.id)
                .map((report) => (
                  <option key={report.id} value={report.id}>
                    نسخه {toFa(report.revision)} · {jalali(report.referenceDate)}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            className={button}
            disabled={busy || !compareId}
            onClick={() => void compare()}
          >
            مقایسه با نسخهٔ انتخاب‌شده
          </button>
          {baseline && (
            <p className="num rounded-xl bg-ccard2 p-3 text-sm">
              پایه: {toFa(baseline.total)}؛ انتخابی: {toFa(selected.total)}؛ اختلاف:{" "}
              {toFa(selected.total - baseline.total)}؛ تغییر:{" "}
              {baseline.total === 0
                ? "برای مقدار پایه صفر قابل محاسبه نیست"
                : `${toFa(Math.round(((selected.total - baseline.total) / baseline.total) * 100))}٪`}
            </p>
          )}
        </div>
      )}


      {comparison && comparison.from === compareId && comparison.to === selected?.id && (
        <div className={card}>
          <h4 className="text-sm font-bold">جزئیات تغییرات</h4>
          <div className="space-y-2">
            {comparison.rows.map((row) => (
              <div key={row.key} className="rounded-xl border border-cborder p-3 text-sm">
                <p className="font-bold">
                  {row.currentPath?.join(" / ") || row.previousPath?.join(" / ") || "مقدار کل"}
                </p>
                {row.previousPath && row.currentPath && row.previousPath.join(" / ") !== row.currentPath.join(" / ") && (
                  <p className="mt-1 text-cmuted">عنوان قبلی: {row.previousPath.join(" / ")}</p>
                )}
                <p className="num mt-2 leading-6">
                  پایه: {row.previous === null ? "ثبت نشده" : toFa(row.previous)} · انتخابی:{" "}
                  {row.current === null ? "ثبت نشده" : toFa(row.current)}
                  {row.difference !== null && <> · اختلاف: {toFa(row.difference)}</>}
                </p>
                <p className="mt-1 text-cmuted">
                  {row.status === "added"
                    ? "در نسخه پایه وجود نداشته است"
                    : row.status === "removed"
                      ? "در نسخه انتخابی وجود ندارد"
                      : row.status === "missing"
                        ? "مقدار یکی از نسخه‌ها ثبت نشده است"
                        : row.percent === null
                          ? "درصد تغییر برای پایه صفر قابل محاسبه نیست"
                          : `تغییر: ${toFa(Math.round(row.percent * 100) / 100)}٪`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <div className={card}>
          <h4 className="text-sm font-bold">وضعیت نسخهٔ انتخاب‌شده {toFa(selected.revision)}</h4>
          {selected.invalidation ? (
            <p className="text-sm leading-6 text-cdanger">
              ابطال‌شده توسط {selected.invalidation.actor.name} در{" "}
              {stamp(selected.invalidation.createdAt)}؛ دلیل: {selected.invalidation.reason}
            </p>
          ) : writable ? (
            <>
              <label className="block text-sm text-csoft">
                دلیل ابطال
                <input
                  className={field}
                  value={invalidationReason}
                  maxLength={1000}
                  onChange={(event) => setInvalidationReason(event.target.value)}
                />
              </label>
              <button
                type="button"
                className={button}
                disabled={busy || !invalidationReason.trim()}
                onClick={() => void invalidate()}
              >
                ابطال نسخهٔ انتخاب‌شده
              </button>
            </>
          ) : (
            <p className="text-sm text-cmuted">این نسخه معتبر است.</p>
          )}
        </div>
      )}
    </div>
  );
}

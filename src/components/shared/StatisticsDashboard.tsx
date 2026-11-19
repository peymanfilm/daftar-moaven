"use client";

// داشبورد آمار اداره‌ها — مشاهده، تاریخچه و مقایسه (فقط خواندنی)
//
// چرا این کامپوننت جدا شد: فرم قبلی (StatisticsWorkspace) دو نقش در یک
// کامپوننت داشت: ثبت دستی «کل + تفکیک» و نمایش تاریخچه/مقایسه. با حذف
// ثبت دستی (سبک ثبت آمار فقط پایین‌به‌بالا شد)، بخش نمایش به این کامپوننت
// منتقل شد تا دادهٔ گزارش‌های موجود بی‌مسیر نماند.
//
// نماها: فهرست موضوع‌ها ← جزئیات (درخت تفکیک + تاریخچهٔ نسخه‌ها + مقایسه +
// ابطال). طبق قواعد پروژه: تخت، RTL، توکن‌های رنگ، آیکون lucide، اعداد
// فارسی با .num، تاریخ شمسی.

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Building2, CalendarDays, History, Layers, LineChart, RefreshCw } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { toFa } from "@/lib/format";
import { dateToKey, fmtJDate, parseJKey, toGregorian } from "@/lib/jalali";
import { parseJalaliDate } from "@/lib/assignment-import";
import type { ComparisonRow } from "@/lib/statistics-comparison";

type Category = { id: string; name: string; value: number | null; exhaustive: boolean; children: Category[] };
type Dimension = { id: string; name: string; exhaustive: boolean; categories: Category[] };
type Report = {
  id: string;
  revision: number;
  referenceDate: string;
  total: number;
  snapshot: Dimension[];
  description: string;
  source: string;
  createdAt: string;
  author?: { name: string };
  invalidation?: { reason: string; createdAt: string; actor: { name: string } } | null;
};
type Topic = { id: string; unitId: string; title: string; unitLabel: string; revision: number; reports: Report[] };
type Response = {
  units: { id: string; name: string }[];
  writable: string[];
  today: string;
  topics?: Topic[];
  nextTopicsCursor?: string | null;
  topic?: Topic;
  currentReport?: Report | null;
  nextCursor?: string | null;
};

const field = "min-h-12 w-full rounded-xl border border-cborder bg-ccard px-3 text-sm text-ctext";
const button = "min-h-12 rounded-xl border border-cborder px-4 text-sm font-bold text-ctext disabled:opacity-50";
const card = "space-y-4 rounded-2xl border border-cborder bg-ccard p-4 sm:p-5";

const referenceDateLocal = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};
const jalali = (date: string) => fmtJDate(dateToKey(referenceDateLocal(date)));
const stamp = (value: string) => new Date(value).toLocaleString("fa-IR");

/** نمایش درختی تفکیک‌ها؛ عدد دقیق همیشه متنی است، نه فقط نمودار */
function Tree({ nodes, unitLabel, total, depth = 0 }: { nodes: Category[]; unitLabel: string; total: number; depth?: number }) {
  if (nodes.length === 0) return null;
  return (
    <ul className={depth > 0 ? "mt-1 space-y-2 border-r border-cborder pr-3" : "mt-1 space-y-2"}>
      {nodes.map((node) => {
        const share = total > 0 && node.value !== null ? Math.round((node.value / total) * 100) : null;
        return (
          <li key={node.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm leading-6">{node.name}</span>
              <span className="num text-sm font-bold">
                {node.value === null ? "ثبت نشده" : `${toFa(node.value)} ${unitLabel}`}
                {share !== null && <span className="ms-2 text-xs font-normal text-cmuted">{toFa(share)}٪</span>}
              </span>
            </div>
            {share !== null && (
              <div aria-hidden="true" className="my-1 h-1.5 overflow-hidden rounded-full bg-ccard2">
                <div className="h-full rounded-full bg-cprimary" style={{ width: `${Math.min(100, share)}%` }} />
              </div>
            )}
            <Tree nodes={node.children} unitLabel={unitLabel} total={total} depth={depth + 1} />
          </li>
        );
      })}
    </ul>
  );
}

export function StatisticsDashboard() {
  const [data, setData] = useState<Response | null>(null);
  const [unitId, setUnitId] = useState("");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [current, setCurrent] = useState<Report | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [compareId, setCompareId] = useState("");
  const [comparison, setComparison] = useState<{ from: string; to: string; rows: ComparisonRow[] } | null>(null);
  const [filterDate, setFilterDate] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [invalidationReason, setInvalidationReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (selectedUnit = "", asOf = "") => {
    setBusy(true);
    try {
      const result = await apiRequest<Response>("/api/statistics", "GET", {
        query: { unitId: selectedUnit || undefined, asOf: asOf || undefined },
      });
      setData(result);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openTopic = async (topicId: string, asOf = activeFilter) => {
    setBusy(true);
    setError("");
    setNotice("");
    setSelectedId("");
    setCompareId("");
    setComparison(null);
    try {
      const result = await apiRequest<Response>("/api/statistics", "GET", {
        query: { topicId, unitId: unitId || undefined, asOf: asOf || undefined },
      });
      if (!result.topic) return;
      setTopic(result.topic);
      setCurrent(result.currentReport ?? null);
      setNextCursor(result.nextCursor ?? null);
      setSelectedId(result.currentReport?.id ?? "");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const loadMore = async () => {
    if (!topic || !nextCursor) return;
    setBusy(true);
    try {
      const result = await apiRequest<Response>("/api/statistics", "GET", {
        query: { unitId: unitId || undefined, topicId: topic.id, cursor: nextCursor, asOf: activeFilter || undefined },
      });
      if (result.topic) {
        const incoming = result.topic.reports;
        setTopic((existing) =>
          existing
            ? {
                ...existing,
                reports: [
                  ...existing.reports,
                  ...incoming.filter((report) => !existing.reports.some((item) => item.id === report.id)),
                ],
              }
            : existing,
        );
        setNextCursor(result.nextCursor ?? null);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const applyDateFilter = async (clear = false) => {
    let value = "";
    if (!clear && filterDate.trim()) {
      const key = parseJalaliDate(filterDate);
      if (!key || key === "empty") {
        setError("تاریخ فیلتر را به صورت شمسی وارد کنید؛ مانند ۱۴۰۵/۰۸/۲۴.");
        return;
      }
      const parts = parseJKey(key);
      const gregorian = toGregorian(parts.jy, parts.jm, parts.jd);
      value = `${gregorian.getFullYear()}-${String(gregorian.getMonth() + 1).padStart(2, "0")}-${String(gregorian.getDate()).padStart(2, "0")}`;
    }
    setActiveFilter(value);
    if (clear) setFilterDate("");
    setTopic(null);
    setCurrent(null);
    setComparison(null);
    await load(unitId, value);
  };

  const compare = async () => {
    if (!topic || !compareId || !selected) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<{ comparison: ComparisonRow[] }>("/api/statistics", "GET", {
        query: { topicId: topic.id, unitId: unitId || undefined, compareFrom: compareId, compareTo: selected.id },
      });
      setComparison({ from: compareId, to: selected.id, rows: result.comparison });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const invalidate = async () => {
    if (!topic || !selected || !invalidationReason.trim()) return;
    if (!window.confirm("این نسخه بدون حذف سابقه ابطال می‌شود. ادامه می‌دهید؟")) return;
    setBusy(true);
    setError("");
    try {
      await apiRequest("/api/statistics", "POST", {
        body: {
          action: "invalidate",
          topicId: topic.id,
          reportId: selected.id,
          expectedRevision: topic.revision,
          reason: invalidationReason,
        },
      });
      setInvalidationReason("");
      setNotice("نسخه ابطال شد و تاریخچه آن حفظ شد.");
      await openTopic(topic.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reports = topic?.reports ?? [];
  const selected = reports.find((report) => report.id === selectedId) ?? current ?? undefined;
  const baseline = reports.find((report) => report.id === compareId);
  const writable = Boolean(unitId && data?.writable.includes(unitId));
  const units = data?.units ?? [];

  return (
    <section className="space-y-4 text-ctext" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-cborder bg-ccard p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
            <LineChart size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-cprimary">مرور و تحلیل</p>
            <h2 className="mt-0.5 text-lg font-extrabold text-ctext">داشبورد آمار</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-cmuted">
              گزارش‌های معتبر، تاریخچهٔ نسخه‌ها و مقایسهٔ تغییرات را یک‌جا دنبال کنید.
            </p>
          </div>
        </div>
        <p className="rounded-lg border border-cborder bg-ccard2 px-3 py-2 text-xs leading-5 text-csoft">
          هر بُعد جداگانه با کل سنجیده می‌شود.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-cdanger/30 bg-cdanger/10 p-3 text-sm text-cdanger">
          {error}{" "}
          <button type="button" className="underline" onClick={() => void load(unitId)}>
            تلاش دوباره
          </button>
        </div>
      )}
      {notice && <p role="status" className="rounded-xl border border-cprimary/30 bg-cprimary-soft px-4 py-3 text-sm text-cprimary">{notice}</p>}

      {!data ? (
        <div className="rounded-2xl border border-cborder bg-ccard p-5 text-sm text-cmuted">در حال دریافت اطلاعات…</div>
      ) : units.length === 0 ? (
        <p className="rounded-2xl border border-cborder bg-ccard p-5 text-sm leading-6 text-cmuted">
          دسترسی آماری هیچ اداره‌ای به شما تخصیص داده نشده است؛ از معاون یا مسئول دفتر درخواست دسترسی کنید.
        </p>
      ) : (
        <>
          <div className="grid gap-3 rounded-2xl border border-cborder bg-ccard p-4 sm:grid-cols-[minmax(13rem,0.85fr)_minmax(0,1.4fr)] sm:p-5">
            <label className="block text-sm font-bold text-ctext">
              <span className="mb-1.5 flex items-center gap-2"><Building2 size={15} className="text-cprimary" aria-hidden />ادارهٔ مورد بررسی</span>
              <select
                className={field}
                value={unitId}
                onChange={(event) => {
                  const value = event.target.value;
                  setUnitId(value);
                  setTopic(null);
                  setCurrent(null);
                  setComparison(null);
                  void load(value, activeFilter);
                }}
              >
                <option value="">انتخاب اداره</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>{unit.name}</option>
                ))}
              </select>
            </label>

            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <label className="block text-sm font-bold text-ctext">
                <span className="mb-1.5 flex items-center gap-2"><CalendarDays size={15} className="text-cprimary" aria-hidden />نمایش تا تاریخ مرجع</span>
                <input
                  className={field}
                  value={filterDate}
                  onChange={(event) => setFilterDate(event.target.value)}
                  placeholder="مثلاً ۱۴۰۵/۰۸/۲۴"
                  aria-label="تاریخ مرجع شمسی"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="min-h-12 rounded-xl bg-cprimary px-4 text-sm font-bold text-white disabled:opacity-50" disabled={busy || !unitId} onClick={() => void applyDateFilter()}>
                  اعمال فیلتر
                </button>
                {activeFilter && (
                  <button type="button" className={button} disabled={busy} onClick={() => void applyDateFilter(true)}>
                    پاک‌کردن
                  </button>
                )}
              </div>
            </div>

            <p className="text-xs leading-5 text-cmuted sm:col-span-2">
              آخرین گزارش معتبر تا آن تاریخ نمایش داده می‌شود؛ تاریخچهٔ کامل نسخه‌ها حفظ خواهد شد.
              {activeFilter && <span className="me-1 font-bold text-cprimary"> فیلتر فعال: {jalali(activeFilter)}</span>}
            </p>
          </div>

          {unitId && !topic && (
            <div className={card}>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-cprimary">فهرست گزارش‌ها</p>
                  <h3 className="mt-0.5 text-lg font-extrabold">موضوع‌های آماری</h3>
                </div>
                <span className="rounded-lg bg-ccard2 px-3 py-1.5 text-xs text-csoft">{toFa(data.topics?.length ?? 0)} موضوع</span>
              </div>
              {(data.topics?.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-cborder bg-ccard2 p-4 text-sm text-cmuted">برای این اداره هنوز موضوعی ثبت نشده است.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {(data.topics ?? []).map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className="group flex min-h-[5.25rem] items-center justify-between gap-3 rounded-xl border border-cborder bg-ccard px-4 py-3 text-right transition-colors hover:border-cprimary hover:bg-cprimary-soft"
                      onClick={() => void openTopic(item.id)}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold text-ctext">{item.title}</span>
                        <span className="mt-1 block text-xs text-cmuted">
                        {item.reports[0]
                          ? `${jalali(item.reports[0].referenceDate)} · ${toFa(item.reports[0].total)} ${item.unitLabel}`
                          : "بدون گزارش در بازهٔ انتخابی"}
                        </span>
                      </span>
                      <ArrowLeft size={17} className="shrink-0 text-cmuted transition-colors group-hover:text-cprimary" aria-hidden />
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cborder px-4 text-sm font-bold text-csoft transition-colors hover:bg-ccard2"
                disabled={busy}
                onClick={() => void load(unitId, activeFilter)}
              >
                <span className="inline-flex items-center gap-2"><RefreshCw size={14} aria-hidden />تازه‌سازی فهرست</span>
              </button>
            </div>
          )}

          {topic && (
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
                  {current.snapshot.map((dimension) => (
                    <div key={dimension.id} className="rounded-xl border border-cborder bg-ccard2 p-4">
                      <p className="border-b border-cborder pb-2 text-sm font-bold">
                        {dimension.name}{" "}
                        <span className="text-xs font-normal text-cmuted">
                          ({dimension.exhaustive ? "تفکیک کامل" : "تفکیک ناقص"})
                        </span>
                      </p>
                      <Tree nodes={dimension.categories} unitLabel={topic.unitLabel} total={current.total} />
                    </div>
                  ))}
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
          )}
        </>
      )}
    </section>
  );
}


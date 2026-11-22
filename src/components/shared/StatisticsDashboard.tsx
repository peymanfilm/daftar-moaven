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
//
// بخش‌های نمایشی به کامپوننت‌های هم‌مسیر جدا شده‌اند (انتقال صرف JSX، بدون
// تغییر منطق): نوار فیلتر، فهرست موضوع‌ها، جزئیات موضوع. وضعیت و هندلرها
// اینجا می‌مانند.

import { useCallback, useEffect, useState } from "react";
import { LineChart } from "lucide-react";
import { apiRequest, errorMessage } from "@/lib/api";
import { parseJKey, toGregorian } from "@/lib/jalali";
import { parseJalaliDate } from "@/lib/assignment-import";
import type { ComparisonRow } from "@/lib/statistics-comparison";
import { StatisticsDashboardFilterBar } from "./StatisticsDashboardFilterBar";
import { StatisticsDashboardTopicList } from "./StatisticsDashboardTopicList";
import { StatisticsDashboardTopicDetail } from "./StatisticsDashboardTopicDetail";
import type { Report, Response, Topic } from "./statistics-dashboard-core";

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
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-ca1-soft bg-ca1-soft p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ca1-line text-ca1">
            <LineChart size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-ca1">مرور و تحلیل</p>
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
          <StatisticsDashboardFilterBar
            units={units}
            unitId={unitId}
            setUnitId={setUnitId}
            setTopic={setTopic}
            setCurrent={setCurrent}
            setComparison={setComparison}
            load={load}
            activeFilter={activeFilter}
            filterDate={filterDate}
            setFilterDate={setFilterDate}
            busy={busy}
            applyDateFilter={applyDateFilter}
          />

          {unitId && !topic && (
            <StatisticsDashboardTopicList
              data={data}
              unitId={unitId}
              openTopic={openTopic}
              busy={busy}
              load={load}
              activeFilter={activeFilter}
            />
          )}

          {topic && (
            <StatisticsDashboardTopicDetail
              topic={topic}
              current={current}
              reports={reports}
              selected={selected}
              baseline={baseline}
              comparison={comparison}
              selectedId={selectedId}
              setSelectedId={setSelectedId}
              setTopic={setTopic}
              setCurrent={setCurrent}
              setComparison={setComparison}
              compareId={compareId}
              setCompareId={setCompareId}
              nextCursor={nextCursor}
              busy={busy}
              loadMore={loadMore}
              compare={compare}
              invalidate={invalidate}
              invalidationReason={invalidationReason}
              setInvalidationReason={setInvalidationReason}
              writable={writable}
            />
          )}
        </>
      )}
    </section>
  );
}

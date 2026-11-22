"use client";

// پنجرهٔ اختصاصی «مصوبات» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: سربرگ + چیپ‌های شاخص (کلیک = فیلتر) + جستجو/فیلتر + فهرست (کارت/جدول) + گزارش
// وضعیت مصوبه: باز/در حال اجرا، تکمیل‌شده (بایگانی)، دارای تأخیر (باز و مهلت‌گذشته).
// (ثابت‌ها/کمکی‌ها در CouncilsMeta، ردیف‌ها و CSV در CouncilsRows، نمای طرح‌ها در CouncilsPlansView، گزارش‌ها در CouncilsReports)

import { useMemo, useState } from "react";
import { Gavel, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import type { DocType } from "@/lib/types";
import { queryAssignments, councilProgressFromSteps, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState, type ListView } from "./shared";
import { PERIODS, councilStateOf, inPeriod, type Period, type StateFilter, type CouncilState } from "./CouncilsMeta";
import { buildCouncilRows, exportCouncilsCsv } from "./CouncilsRows";
import { CouncilsPlansView } from "./CouncilsPlansView";
import { CouncilsProgressSection, CouncilsTrendSection } from "./CouncilsReports";

export function CouncilsPane({
  onOpenDetail,
  onNewDoc,
  initialRf,
  initialDg,
}: {
  onOpenDetail: (id: string) => void;
  onNewDoc?: (docType: DocType) => void;
  initialRf?: string | null;
  initialDg?: string | null;
}) {
  const assignments = useApp((s) => s.assignments);
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["assignments.create"]); // پان دبیرخانه — مجوزمحور
  const personById = usePersonLookup();
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = dateToKey(now);

  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [authFilter, setAuthFilter] = useState<string>(""); // مرجع تصویب — "" = همه
  const [stateFilter, setStateFilter] = useState<StateFilter>(() => {
    const rf = initialRf ?? readRf();
    return rf === "open" || rf === "done" || rf === "late" ? rf : "all";
  });
  const [dg, setDg] = useState<string>(() => initialDg ?? readDg() ?? "");
  const [view, setView] = useState<ListView>("cards");

  // مرجع‌های تصویب موجود (برای فیلتر)
  const authorities = useMemo(() => {
    const set = new Set<string>();
    for (const a of assignments) if (a.docType === "council" && a.council?.authority) set.add(a.council.authority);
    return [...set];
  }, [assignments]);

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "council" as DocType, includeArchived: true };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!inPeriod(a, period, todayKey)) return false;
        if (authFilter && a.council?.authority !== authFilter) return false;
        if (dg && a.mainDgId !== dg) return false;
        if (stateFilter !== "all" && councilStateOf(a, now) !== stateFilter) return false;
        return true;
      })
      .sort((a, b) => {
        // تاخیردارها اول، سپس نزدیک‌ترین مهلت
        const ta = councilStateOf(a, now) === "late" ? 0 : 1;
        const tb = councilStateOf(b, now) === "late" ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return (
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + a.deadlineMin -
          (diffDaysKeys(b.deadlineDateKey, todayKey) * 1440 + b.deadlineMin)
        );
      });
  }, [assignments, q, period, authFilter, stateFilter, dg, now, todayKey]);

  // شاخص‌ها — بدون فیلتر وضعیت (کلیک چیپ فقط وضعیت را تغییر می‌دهد)
  const stats = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "council" as DocType, includeArchived: true };
    const rows = queryAssignments(assignments, base, now).filter(
      (a) => inPeriod(a, period, todayKey) && (!authFilter || a.council?.authority === authFilter) && (!dg || a.mainDgId === dg),
    );
    const c: Record<CouncilState, number> = { open: 0, done: 0, late: 0 };
    for (const a of rows) c[councilStateOf(a, now)] += 1;
    return c;
  }, [assignments, q, period, authFilter, dg, now, todayKey]);

  // پیشرفت به تفکیک مسئول اجرا — میانگین a.progress تکلیف‌های باز
  const progressByOwner = useMemo(() => {
    const map = new Map<string, { sum: number; n: number }>();
    for (const a of list) {
      if (a.status === "archived") continue;
      const cur = map.get(a.mainDgId) ?? { sum: 0, n: 0 };
      map.set(a.mainDgId, { sum: cur.sum + a.progress, n: cur.n + 1 });
    }
    return [...map.entries()]
      .map(([id, v]) => ({ id, avg: Math.round(v.sum / v.n) }))
      .sort((x, y) => y.avg - x.avg);
  }, [list]);

  // روند ثبت و تکمیل — ۶ هفته اخیر
  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; done: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7;
      const regs = list.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      const done = list.filter((a) => {
        if (!a.closedDateKey) return false;
        const d = diffDaysKeys(a.closedDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, done });
    }
    return weeks;
  }, [list, todayKey]);

  const maxTrend = Math.max(1, ...trend.flatMap((t) => [t.regs, t.done]));

  // خروجی CSV از فهرست فیلترشده
  const exportCsv = () => exportCouncilsCsv(list, now, personById);

  // گروه‌بندی فازبندی به تفکیک طرح — مصوبات بدون طرح در این نما نمی‌آیند (در کارت/جدول هستند)
  const plans = useMemo(() => {
    const map = new Map<
      string,
      { title: string; items: typeof list; phasesTotal: number; phasesDone: number; progressSum: number }
    >();
    for (const a of list) {
      const t = a.council?.planTitle?.trim();
      if (!t) continue;
      const steps = a.council?.steps ?? [];
      const cur =
        map.get(t) ?? { title: t, items: [], phasesTotal: 0, phasesDone: 0, progressSum: 0 };
      cur.items.push(a);
      cur.phasesTotal += steps.length;
      cur.phasesDone += steps.filter((x) => x.done).length;
      cur.progressSum += councilProgressFromSteps(a.council) ?? a.progress;
      map.set(t, cur);
    }
    // کم‌پیشرفت‌ترین طرح اول — اولویت پیگیری
    return [...map.values()].sort((x, y) => {
      const px = x.items.length ? x.progressSum / x.items.length : 0;
      const py = y.items.length ? y.progressSum / y.items.length : 0;
      return px - py;
    });
  }, [list]);

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setAuthFilter("");
    setStateFilter("all");
    setDg("");
  };
  const hasFilter = q.trim() || period !== "all" || authFilter || stateFilter !== "all" || dg;

  const rows: AssignmentRowSpec[] = useMemo(
    () => buildCouncilRows(list, now, personById),
    [list, now, personById],
  );

  return (
    <div>
      {/* سربرگ صفحه — توضیح یک‌خطی + عمل اصلی (فقط دفتر) */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <p className="text-[12.5px] leading-5 text-cmuted">
          پیگیری اجرای مصوبات جلسات و شوراها به تفکیک مسئول
        </p>
        {isOffice && onNewDoc && (
          <button
            type="button"
            onClick={() => onNewDoc("council")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cprimary px-3.5 text-[13px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={15} aria-hidden />
            ثبت مصوبه
          </button>
        )}
      </div>

      {/* ۱) شاخص‌ها — کلیک = فیلتر وضعیت */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        <KpiChip label="باز و در حال اجرا" count={stats.open} tone="warn" selected={stateFilter === "open"} onClick={() => setStateFilter((p) => (p === "open" ? "all" : "open"))} />
        <KpiChip label="تکمیل‌شده" count={stats.done} tone="success" selected={stateFilter === "done"} onClick={() => setStateFilter((p) => (p === "done" ? "all" : "done"))} />
        <KpiChip label="دارای تأخیر" count={stats.late} tone="late" selected={stateFilter === "late"} onClick={() => setStateFilter((p) => (p === "late" ? "all" : "late"))} />
      </div>

      {/* ۲) جستجو و فیلترها */}
      <div className="pb-2">
        <SearchInput value={q} onChange={setQ} placeholder="جستجو: موضوع، متن مصوبه، مسئول…" label="جستجو در مصوبات" />
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
          <select
            value={authFilter}
            onChange={(e) => setAuthFilter(e.target.value)}
            className="shrink-0 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[13.5px] font-bold text-csoft outline-none"
            aria-label="فیلتر مرجع تصویب"
          >
            <option value="">همهٔ مراجع</option>
            {authorities.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPeriod(p.key)}
              aria-pressed={period === p.key}
              className={
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-all active:scale-95 " +
                (period === p.key ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {p.label}
            </button>
          ))}
          {hasFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 rounded-full border border-cdanger/40 bg-cdanger/10 px-3 py-1.5 text-[12.5px] font-bold text-cdanger transition-transform active:scale-95"
            >
              پاک‌سازی فیلترها
            </button>
          )}
        </div>
      </div>

      {/* ۳) فهرست — کارت/جدول یا نمای طرح‌ها (فازبندی تجمیعی) */}
      <ListToolbar
        view={view}
        onViewChange={setView}
        onExport={exportCsv}
        canExport={list.length > 0}
        resultCount={list.length}
        showPlans
        onPlansView={() => setView("plans")}
      />
      {view === "plans" ? (
        <CouncilsPlansView plans={plans} now={now} personById={personById} onOpenDetail={onOpenDetail} />
      ) : (
        <AssignmentList
        rows={rows}
        view={view}
        onOpenDetail={onOpenDetail}
        columns={[
          { key: "authority", label: "مرجع تصویب", render: (r) => <span className="text-cmuted">{r.badge ?? "—"}</span> },
        ]}
        emptyState={
          <ListEmptyState
            icon={<Gavel size={26} />}
            title={q.trim() ? "نتیجه‌ای برای این جستجو نیست" : "مصوبه‌ای ثبت نشده است"}
            hint={q.trim() ? "عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید" : "با دکمهٔ «ثبت مصوبه» بالای صفحه، مصوبهٔ جدید ثبت کنید"}
          />
        }
      />
      )}

      {/* ۴) گزارش اختصاصی */}
      <CouncilsProgressSection progressByOwner={progressByOwner} personById={personById} onPick={setDg} />

      <CouncilsTrendSection trend={trend} maxTrend={maxTrend} />
    </div>
  );
}

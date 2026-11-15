"use client";

// پنجرهٔ اختصاصی «مصوبات» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: سربرگ + چیپ‌های شاخص (کلیک = فیلتر) + جستجو/فیلتر + فهرست (کارت/جدول) + گزارش
// وضعیت مصوبه: باز/در حال اجرا، تکمیل‌شده (بایگانی)، دارای تأخیر (باز و مهلت‌گذشته).

import { useMemo, useState } from "react";
import { Gavel, Layers, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import type { Assignment, DocType } from "@/lib/types";
import { queryAssignments, councilProgressFromSteps, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, parseJKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState, type ListView } from "./shared";

type Period = "week" | "month" | "quarter" | "all";
type StateFilter = "all" | "open" | "done" | "late";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

/** وضعیت کلی مصوبه: باز/در حال اجرا، تکمیل‌شده، دارای تأخیر (محاسبه‌ای از مهلت) */
type CouncilState = "open" | "done" | "late";
function councilStateOf(a: Assignment, now: Date): CouncilState {
  if (a.status === "archived") return "done";
  const m = deadlineInfo(a, now);
  return m.tone === "late" ? "late" : "open";
}

/** آیا تاریخ ثبت در بازهٔ انتخابی است؟ (همه = بدون محدودیت) */
function inPeriod(a: Assignment, period: Period, todayKey: string): boolean {
  if (period === "all") return true;
  if (period === "week") {
    const d = diffDaysKeys(a.regDateKey, todayKey);
    return d >= -6 && d <= 0;
  }
  const reg = parseJKey(a.regDateKey);
  const now = parseJKey(todayKey);
  if (period === "month") return reg.jy === now.jy && reg.jm === now.jm;
  const cur = now.jy * 12 + (now.jm - 1);
  const r = reg.jy * 12 + (reg.jm - 1);
  return r <= cur && r >= cur - 2;
}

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
  const exportCsv = () => {
    const header = ["موضوع", "طرح مرتبط", "مرجع تصویب", "تاریخ تصویب", "مسئول اجرا", "مهلت اجرا", "پیشرفت", "وضعیت", "فازهای انجام‌شده", "تاریخ تکمیل", "نتیجه نهایی"];
    const rows = list.map((a) => {
      const st = councilStateOf(a, now);
      const steps = a.council?.steps ?? [];
      return [
        // موضوع مصوبه اگر ثبت شده باشد همان است؛ وگرنه عنوان تکلیف (رفتار پیشین)
        a.council?.subject ?? a.title,
        a.council?.planTitle ?? "—",
        a.council?.authority ?? "—",
        fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey),
        personById(a.mainDgId).name,
        fmtJDate(a.deadlineDateKey),
        `${a.progress}٪`,
        st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز/در حال اجرا",
        steps.length > 0 ? `${steps.filter((x) => x.done).length} از ${steps.length}` : "—",
        a.closedDateKey ? fmtJDate(a.closedDateKey) : "",
        a.council?.finalResult ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "masobat.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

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
    () =>
      list.map((a) => {
        const dl = deadlineInfo(a, now);
        const st = councilStateOf(a, now);
        const steps = a.council?.steps ?? [];
        const doneSteps = steps.filter((x) => x.done).length;
        return {
          id: a.id,
          // موضوع واقعی مصوبه — اگر «موضوع مصوبه» ثبت شده باشد همان نمایش داده می‌شود
          title: a.council?.subject ?? a.title,
          meta:
            (steps.length > 0
              ? `تصویب: ${fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey)} — فازها: ${toFa(doneSteps)}/${toFa(steps.length)}`
              : `تصویب: ${fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey)}`) +
            (a.council?.planTitle ? ` — طرح: ${a.council.planTitle}` : ""),
          badge: a.council?.authority ?? undefined,
          action: a.expectedAction,
          dg: personById(a.mainDgId),
          execCount: a.mainDgIds?.length ?? 1,
          ccCount: a.ccDgIds.length,
          statusLabel: st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز / در حال اجرا",
          statusTone: st === "done" ? "success" : st === "late" ? "late" : "primary",
          deadlineText: dl.text,
          deadlineTone: dl.tone,
          progress: councilProgressFromSteps(a.council) ?? a.progress,
          lastAction: a.lastAction || undefined,
        };
      }),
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
        plans.length === 0 ? (
          <ListEmptyState
            icon={<Layers size={26} />}
            title="طرحی ثبت نشده است"
            hint="در فرم مصوبه، فیلد «طرح مرتبط» را پر کنید؛ طرح‌هایی که در هیچ پروژه‌ای ثبت نشده‌اند هم با تایپ آزاد همین‌جا دیده می‌شوند."
          />
        ) : (
          <div className="space-y-3">
            {plans.map((p) => {
              const avg = p.items.length ? Math.round(p.progressSum / p.items.length) : 0;
              return (
                <section key={p.title} className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"
                      aria-hidden
                    >
                      <Layers size={17} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-extrabold text-ctext">{p.title}</p>
                      <p className="num text-[11.5px] font-bold text-cmuted">
                        {toFa(p.items.length)} مصوبه — فازها: {toFa(p.phasesDone)}/{toFa(p.phasesTotal)}
                      </p>
                    </div>
                    <div className="flex w-36 items-center gap-2">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                        <span className="block h-full rounded-full bg-cprimary" style={{ width: `${avg}%` }} />
                      </span>
                      <span className="num text-[11.5px] font-bold text-cmuted">٪{toFa(avg)}</span>
                    </div>
                  </div>
                  <ul className="mt-2.5 space-y-1.5">
                    {[...p.items]
                      .sort((a, b) =>
                        (a.deadlineDateKey + String(a.deadlineMin).padStart(4, "0")).localeCompare(
                          b.deadlineDateKey + String(b.deadlineMin).padStart(4, "0"),
                        ),
                      )
                      .map((a) => {
                        const steps = a.council?.steps ?? [];
                        const done = steps.filter((x) => x.done).length;
                        const st = councilStateOf(a, now);
                        return (
                          <li key={a.id}>
                            <button
                              type="button"
                              onClick={() => onOpenDetail(a.id)}
                              className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-cborder bg-ccard px-3 py-2 text-right transition-colors hover:border-cprimary/40"
                            >
                              <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ctext">
                                {a.council?.subject ?? a.title}
                              </span>
                              <span className="truncate text-[11.5px] font-semibold text-cmuted">
                                {personById(a.mainDgId).name}
                              </span>
                              <span className="num rounded-full bg-cmuted/12 px-2 py-0.5 text-[11px] font-bold text-cmuted">
                                فاز {toFa(done)}/{toFa(steps.length)}
                              </span>
                              <span
                                className={
                                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold " +
                                  (st === "done"
                                    ? "bg-csuccess/12 text-csuccess"
                                    : st === "late"
                                      ? "bg-cdanger/12 text-cdanger"
                                      : "bg-cprimary-soft text-cprimary")
                                }
                              >
                                {st === "done" ? "تکمیل" : st === "late" ? "تأخیر" : "باز"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                </section>
              );
            })}
            <p className="text-[11.5px] leading-5 text-cmuted">
              طرح‌های این نما از فیلد «طرح مرتبط» فرم مصوبه می‌آیند؛ مصوبات بدون طرح در نمای کارت و جدول هستند. کم‌پیشرفت‌ترین طرح بالای فهرست است.
            </p>
          </div>
        )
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
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">میانگین پیشرفت به تفکیک مسئول (تکالیف باز)</h3>
        {progressByOwner.length === 0 ? (
          <p className="py-3 text-center text-[12.5px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {progressByOwner.slice(0, 6).map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setDg(row.id)}
                className="flex w-full items-center gap-2 text-right"
              >
                <span className="w-24 shrink-0 truncate text-[12px] font-bold text-ctext">{personById(row.id).name}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <span className="block h-full rounded-full bg-cprimary" style={{ width: `${row.avg}%` }} />
                </span>
                <span className="num w-9 shrink-0 text-left text-[11.5px] font-bold text-cmuted">٪{toFa(row.avg)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">روند ثبت و تکمیل — ۶ هفته اخیر</h3>
        <div className="mt-3 flex items-end gap-3">
          {trend.map((t) => (
            <div key={t.label} className="flex flex-1 flex-col items-center">
              <span className="num h-5 text-[12.5px] font-extrabold text-ctext">
                {toFa(t.regs)}/{toFa(t.done)}
              </span>
              <div className="flex h-24 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، تکمیل: ${t.done} — ${t.label}`}>
                <span className="w-full rounded-t-md bg-cprimary" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <span className="w-full rounded-t-md bg-csuccess" style={{ height: `${Math.max((t.done / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت مصوبه</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> تکمیل</span>
        </div>
      </section>
    </div>
  );
}

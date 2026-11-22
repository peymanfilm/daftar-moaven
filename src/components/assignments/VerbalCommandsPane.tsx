"use client";

// پنجرهٔ اختصاصی «دستورات شفاهی» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: سربرگ + چیپ‌های شاخص (کلیک = فیلتر) + جستجو/فیلتر + فهرست (کارت/جدول) + گزارش
// وضعیت دستور: باز، در حال انجام (نتیجه ثبت‌شده)، تکمیل‌شده، دارای تأخیر (بی‌نتیجه و مهلت‌گذشته).
// (ثابت‌ها/کمکی‌ها در VerbalCommandsMeta، گزارش‌ها در VerbalCommandsReports)

import { useMemo, useState } from "react";
import { MessageSquareQuote, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { IMPORTANCE_LABEL, type DocType } from "@/lib/types";
import { queryAssignments, verbalStateOf, averageHandlingDaysForVerbal, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { toFa, fmtTime } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState } from "./shared";
import { PERIODS, STATE_FILTERS, inPeriod, type Period, type StateFilter } from "./VerbalCommandsMeta";
import { VerbalAvgHandlingSection, VerbalOwnerSection, VerbalTrendSection } from "./VerbalCommandsReports";

export function VerbalCommandsPane({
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
  const [stateFilter, setStateFilter] = useState<StateFilter>(() => {
    const rf = initialRf ?? readRf();
    return rf === "open" || rf === "in_progress" || rf === "completed" || rf === "late" ? rf : "all";
  });
  const [importanceFilter, setImportanceFilter] = useState<string>(""); // "" = همه
  const [dg, setDg] = useState<string>(() => initialDg ?? readDg() ?? "");
  const [view, setView] = useState<"cards" | "table">("cards");

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "verbal" as const, includeArchived: true };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!a.verbal) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (stateFilter !== "all" && verbalStateOf(a, now) !== stateFilter) return false;
        if (importanceFilter && a.importance !== importanceFilter) return false;
        if (dg && a.mainDgId !== dg) return false;
        return true;
      })
      .sort((a, b) => {
        // تاخیردارها اول، سپس نزدیک‌ترین مهلت
        const ta = verbalStateOf(a, now) === "late" ? 0 : 1;
        const tb = verbalStateOf(b, now) === "late" ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return (
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + a.deadlineMin -
          (diffDaysKeys(b.deadlineDateKey, todayKey) * 1440 + b.deadlineMin)
        );
      });
  }, [assignments, q, period, stateFilter, importanceFilter, dg, now, todayKey]);

  // شاخص‌ها — بدون فیلتر وضعیت (کلیک چیپ فقط وضعیت را تغییر می‌دهد)
  const stats = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "verbal" as const, includeArchived: true };
    const rows = queryAssignments(assignments, base, now).filter(
      (a) => a.verbal && inPeriod(a, period, todayKey) && (!importanceFilter || a.importance === importanceFilter) && (!dg || a.mainDgId === dg),
    );
    const c: Record<Exclude<StateFilter, "all">, number> = { open: 0, in_progress: 0, completed: 0, late: 0 };
    for (const a of rows) c[verbalStateOf(a, now) as Exclude<StateFilter, "all">] += 1;
    return c;
  }, [assignments, q, period, importanceFilter, dg, now, todayKey]);

  // توزیع بر اساس مسئول اجرا
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()].map(([id, count]) => ({ id, count })).sort((x, y) => y.count - x.count);
  }, [list]);

  // روند ثبت و تکمیل — ۶ هفتهٔ اخیر
  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; completed: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7;
      const regs = list.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      const completed = list.filter((a) => {
        if (!a.closedDateKey) return false;
        const d = diffDaysKeys(a.closedDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, completed });
    }
    return weeks;
  }, [list, todayKey]);

  const maxTrend = Math.max(1, ...trend.flatMap((t) => [t.regs, t.completed]));
  const maxOwner = Math.max(1, ...byOwner.map((b) => b.count));

  // میانگین زمان رسیدگی — روی همان فهرست فیلترشده تا با سایر شاخص‌ها هم‌خوان بماند
  const avgHandling = useMemo(() => averageHandlingDaysForVerbal(list), [list]);

  // خروجی CSV از فهرست فیلترشده
  const exportCsv = () => {
    const header = [
      "موضوع",
      "صادرکننده",
      "دریافت‌کننده",
      "ثبت‌کننده",
      "تاریخ صدور",
      "ساعت صدور",
      "مسئول اجرا",
      "فوریت",
      "مهلت اقدام",
      "وضعیت",
      "تاریخ تکمیل",
      "نتیجه اجرا",
    ];
    const rows = list.map((a) => {
      const st = verbalStateOf(a, now);
      return [
        a.title,
        a.verbal?.issuerLabel ?? "—",
        a.verbal?.receiverLabel ?? "—",
        a.verbal?.registrantPersonId ? personById(a.verbal.registrantPersonId).name : "—",
        fmtJDate(a.verbal?.issueDateKey ?? a.regDateKey),
        fmtTime(a.verbal?.issueTime ?? 0),
        personById(a.mainDgId).name,
        IMPORTANCE_LABEL[a.importance],
        fmtJDate(a.deadlineDateKey),
        st === "late" ? "تأخیر" : st === "completed" ? "تکمیل‌شده" : st === "in_progress" ? "در حال انجام" : "باز",
        a.closedDateKey ? fmtJDate(a.closedDateKey) : "",
        a.verbal?.executionResult ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dasturat-shafahi.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setStateFilter("all");
    setImportanceFilter("");
    setDg("");
  };
  const hasFilter = q.trim() || period !== "all" || stateFilter !== "all" || importanceFilter || dg;

  const rows: AssignmentRowSpec[] = useMemo(
    () =>
      list.map((a) => {
        const dl = deadlineInfo(a, now);
        const st = verbalStateOf(a, now);
        const stateLabel = st === "late" ? "دارای تأخیر" : st === "completed" ? "تکمیل‌شده" : st === "in_progress" ? "در حال انجام" : "باز";
        const tone = st === "late" ? "late" : st === "completed" ? "success" : st === "in_progress" ? "primary" : "warn";
        return {
          id: a.id,
          title: a.title,
          meta: `صدور: ${fmtJDate(a.verbal?.issueDateKey ?? a.regDateKey)} ساعت ${fmtTime(a.verbal?.issueTime ?? 0)}`,
          badge: a.verbal?.issuerLabel ?? undefined,
          dg: personById(a.mainDgId),
          execCount: a.mainDgIds?.length ?? 1,
          ccCount: a.ccDgIds.length,
          statusLabel: stateLabel,
          statusTone: tone,
          deadlineText: dl.text,
          deadlineTone: dl.tone,
          progress: a.progress,
          lastAction: a.verbal?.executionResult || undefined,
        };
      }),
    [list, now, personById],
  );

  return (
    <div>
      {/* سربرگ صفحه — توضیح یک‌خطی + عمل اصلی (فقط دفتر) */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <p className="text-[12.5px] leading-5 text-cmuted">
          دستورهای شفاهی معاون با ثبت نتیجهٔ اجرا و مهلت پیگیری
        </p>
        {isOffice && onNewDoc && (
          <button
            type="button"
            onClick={() => onNewDoc("verbal")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cprimary px-3.5 text-[13px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={15} aria-hidden />
            ثبت دستور
          </button>
        )}
      </div>

      {/* ۱) شاخص‌ها — کلیک = فیلتر وضعیت */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {STATE_FILTERS.map((s) => (
          <KpiChip
            key={s.key}
            label={s.label}
            count={stats[s.key]}
            tone={s.tone}
            selected={stateFilter === s.key}
            onClick={() => setStateFilter((p) => (p === s.key ? "all" : s.key))}
          />
        ))}
      </div>

      {/* ۲) جستجو و فیلترها */}
      <div className="pb-2">
        <SearchInput value={q} onChange={setQ} placeholder="جستجو: موضوع، صادرکننده، دریافت‌کننده…" label="جستجو در دستورات شفاهی" />
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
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
          {(["normal", "urgent", "critical"] as const).map((imp) => (
            <button
              key={imp}
              type="button"
              onClick={() => setImportanceFilter((prev) => (prev === imp ? "" : imp))}
              aria-pressed={importanceFilter === imp}
              className={
                "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-all active:scale-95 " +
                (importanceFilter === imp ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {IMPORTANCE_LABEL[imp]}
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

      {/* ۳) فهرست */}
      <ListToolbar view={view} onViewChange={setView} onExport={exportCsv} canExport={list.length > 0} resultCount={list.length} />
      <AssignmentList
        rows={rows}
        view={view}
        onOpenDetail={onOpenDetail}
        columns={[
          { key: "issuer", label: "صادرکننده", render: (r) => <span className="text-cmuted">{r.badge ?? "—"}</span> },
        ]}
        emptyState={
          <ListEmptyState
            icon={<MessageSquareQuote size={26} />}
            title={q.trim() ? "نتیجه‌ای برای این جستجو نیست" : "دستور شفاهی ثبت نشده است"}
            hint={q.trim() ? "عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید" : "با دکمهٔ «ثبت دستور» بالای صفحه، دستور جدید ثبت کنید"}
          />
        }
      />

      {/* ۴) گزارش اختصاصی */}
      <VerbalAvgHandlingSection avgHandling={avgHandling} />

      <VerbalOwnerSection byOwner={byOwner} maxOwner={maxOwner} personById={personById} onPick={setDg} />

      <VerbalTrendSection trend={trend} maxTrend={maxTrend} />
    </div>
  );
}

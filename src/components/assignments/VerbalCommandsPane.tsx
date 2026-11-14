"use client";

// پنجرهٔ اختصاصی «دستورات شفاهی» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: سربرگ + چیپ‌های شاخص (کلیک = فیلتر) + جستجو/فیلتر + فهرست (کارت/جدول) + گزارش
// وضعیت دستور: باز، در حال انجام (نتیجه ثبت‌شده)، تکمیل‌شده، دارای تأخیر (بی‌نتیجه و مهلت‌گذشته).

import { useMemo, useState } from "react";
import { MessageSquareQuote, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { IMPORTANCE_LABEL, type Assignment, type DocType } from "@/lib/types";
import { queryAssignments, verbalStateOf, averageHandlingDaysForVerbal, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, parseJKey, fmtJDate } from "@/lib/jalali";
import { toFa, fmtTime } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState } from "./shared";

type Period = "week" | "month" | "quarter" | "all";
type StateFilter = "all" | "open" | "in_progress" | "completed" | "late";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

const STATE_FILTERS: { key: Exclude<StateFilter, "all">; label: string; tone: "warn" | "primary" | "success" | "late" }[] = [
  { key: "open", label: "باز", tone: "warn" },
  { key: "in_progress", label: "در حال انجام", tone: "primary" },
  { key: "completed", label: "تکمیل‌شده", tone: "success" },
  { key: "late", label: "دارای تأخیر", tone: "late" },
];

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
          action: a.expectedAction,
          dg: personById(a.mainDgId),
          execCount: a.mainDgIds?.length ?? 1,
          ccCount: a.ccDgIds.length,
          statusLabel: stateLabel,
          statusTone: tone,
          deadlineText: dl.text,
          deadlineTone: dl.tone,
          progress: a.progress,
          lastAction: a.verbal?.executionResult || undefined,
          extraChips: [{ label: IMPORTANCE_LABEL[a.importance], tone: "muted" as const }],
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
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">میانگین زمان رسیدگی</h3>
        <p className="mt-1 text-[11.5px] leading-4 text-cmuted">
          مبنای محاسبه: دستورهای خاتمه‌یافتهٔ همین فهرست؛ فاصلهٔ تاریخ صدور تا خاتمه. رکورد بدون تاریخ خاتمه وارد محاسبه نمی‌شود.
        </p>
        <p className="num mt-2 text-[22px] font-extrabold text-ctext">
          {avgHandling != null ? `${toFa(avgHandling)} روز` : "دادهٔ کافی نیست"}
        </p>
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">توزیع بر اساس مسئول اجرا</h3>
        {byOwner.length === 0 ? (
          <p className="py-3 text-center text-[12.5px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {byOwner.slice(0, 6).map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => setDg(row.id)}
                className="flex w-full items-center gap-2 text-right"
              >
                <span className="w-24 shrink-0 truncate text-[12px] font-bold text-ctext">{personById(row.id).name}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <span className="block h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxOwner) * 100}%` }} />
                </span>
                <span className="num w-5 shrink-0 text-left text-[11.5px] font-bold text-cmuted">{toFa(row.count)}</span>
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
                {toFa(t.regs)}/{toFa(t.completed)}
              </span>
              <div className="flex h-24 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، تکمیل: ${t.completed} — ${t.label}`}>
                <span className="w-full rounded-t-md bg-cprimary" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <span className="w-full rounded-t-md bg-csuccess" style={{ height: `${Math.max((t.completed / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت دستور</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> تکمیل</span>
        </div>
      </section>
    </div>
  );
}

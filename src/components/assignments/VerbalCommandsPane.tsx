"use client";

// پنجرهٔ اختصاصی «دستورات شفاهی» (مرحله ۸) — روی زیرساخت مشترک تکالیف استور-محور
// ساختار: خلاصه مدیریتی (شاخص‌ها) / جستجو و فیلتر / فهرست / ثبت و ویرایش (فرم مشترک) / جزئیات (اورلی مشترک) / گزارش اختصاصی
// همهٔ اعداد از دادهٔ واقعی استور محاسبه می‌شوند.
// طراحی تخت: بدون گرادیان و سایه — نمودارها به سبک AnalyticsPane.

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, LayoutList, Table2, Clock } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { personById } from "@/lib/data";
import {
  type Assignment,
  type VerbalInfo,
  DOC_TYPE_LABEL,
  IMPORTANCE_LABEL,
} from "@/lib/types";
import {
  queryAssignments,
  type AssignmentQuery,
  verbalStateOf,
  averageHandlingDaysForVerbal,
} from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, parseJKey, fmtJDate } from "@/lib/jalali";
import { toFa, fmtTime } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";

type Period = "week" | "month" | "quarter" | "all";
type StateFilter = "all" | "open" | "in_progress" | "completed" | "late";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

const STATE_FILTERS: { key: StateFilter; label: string; color: string }[] = [
  { key: "open", label: "باز", color: "var(--warn)" },
  { key: "in_progress", label: "در حال انجام", color: "var(--primary)" },
  { key: "completed", label: "تکمیل‌شده", color: "var(--success)" },
  { key: "late", label: "دارای تأخیر", color: "var(--danger)" },
];

/** آیا تاریخ ثبت دستور شفاهی در بازهٔ انتخابی است؟ */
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

export function VerbalCommandsPane({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const assignments = useApp((s) => s.assignments);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const todayKey = dateToKey(now);

  // فیلترهای مشترک — فهرست، شاخص‌ها و گزارش‌ها همگی از همین پرس‌وجو تغذیه می‌شوند
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [importanceFilter, setImportanceFilter] = useState<string>(""); // "" = همه
  const [view, setView] = useState<"cards" | "table">("cards");

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = {
      q: q || undefined,
      docType: "verbal" as const,
      includeArchived: true,
    };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!a.verbal) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (stateFilter !== "all" && verbalStateOf(a, now) !== stateFilter) return false;
        if (importanceFilter && a.importance !== importanceFilter) return false;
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
  }, [assignments, q, period, stateFilter, importanceFilter, now, todayKey]);

  // شاخص‌ها روی فهرست فیلترشده (بدون	stateFilter) — کلیک شاخص فقط فیلتر وضعیت را تغییر می‌دهد
  const stats = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "verbal" as const, includeArchived: true };
    const rows = queryAssignments(assignments, base, now).filter(
      (a) => a.verbal && inPeriod(a, period, todayKey) && (!importanceFilter || a.importance === importanceFilter),
    );
    const c: Record<Exclude<StateFilter, "all">, number> = { open: 0, in_progress: 0, completed: 0, late: 0 };
    for (const a of rows) c[verbalStateOf(a, now) as Exclude<StateFilter, "all">] += 1;
    return c;
  }, [assignments, q, period, importanceFilter, now, todayKey]);

  // توزیع بر اساس مسئول اجرا (mainDgId)
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((x, y) => y.count - x.count);
  }, [list]);

  // توزیع بر اساس فوریت
  const byImportance = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.importance, (map.get(a.importance) ?? 0) + 1);
    return [...map.entries()].map(([key, count]) => ({ key, count }));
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

  // میانگین زمان رسیدگی
  // میانگین روی همان فهرست فیلترشده محاسبه می‌شود تا با سایر شاخص‌ها هم‌خوان بماند
  const avgHandling = useMemo(() => averageHandlingDaysForVerbal(list), [list]);

  // خروجی جدولی CSV از فهرست فیلترشده
  const exportCsv = () => {
    const header = [
      "شماره",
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
        a.letterNo,
        a.title,
        a.verbal?.issuerLabel ?? "—",
        a.verbal?.receiverLabel ?? "—",
        personById(a.verbal?.registrantPersonId ?? "").name,
        fmtJDate(a.verbal?.issueDateKey ?? a.regDateKey),
        fmtTime(a.verbal?.issueTime ?? 0),
        personById(a.mainDgId).name,
        IMPORTANCE_LABEL[a.importance],
        fmtJDate(a.deadlineDateKey),
        st === "late" ? "تأخیر" : st === "completed" ? "تکمیل‌شده" : st === "in_progress" ? "در حال انجام" : "باز",
        a.closedDateKey ? fmtJDate(a.closedDateKey) : "",
        a.verbal?.executionResult ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, "'")}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kar-saz-dasturat-shafahi.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setStateFilter("all");
    setImportanceFilter("");
  };

  return (
    <div>
      {/* ---------- ۱) شاخص‌های مهم ---------- */}
      <div className="grid grid-cols-4 gap-2 pt-1">
        {STATE_FILTERS.map((s) => {
          const sel = stateFilter === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setStateFilter((prev) => (prev === s.key ? "all" : s.key))}
              aria-pressed={sel}
              className={
                "rounded-2xl border p-3 text-right transition-all active:scale-[0.97] " +
                (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/50")
              }
            >
              <span className="block text-[12px] font-bold text-cmuted">{s.label}</span>
              <span className="num mt-0.5 block text-[21px] font-extrabold leading-none" style={{ color: s.color }}>
                {toFa(stats[s.key as keyof typeof stats])}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- ۲) جستجو و فیلترها ---------- */}
      <div className="mt-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] outline-none placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="جستجو: موضوع، صادرکننده، دریافت‌کننده..."
          aria-label="جستجو در دستورات شفاهی"
        />
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key)}
            aria-pressed={period === p.key}
            className={
              "num shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
              (period === p.key ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            {p.label}
          </button>
        ))}
        {(["normal", "urgent", "critical"] as const).map((imp) => (
          <button
            key={imp}
            onClick={() => setImportanceFilter((prev) => (prev === imp ? "" : imp))}
            aria-pressed={importanceFilter === imp}
            className={
              "num shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-all active:scale-95 " +
              (importanceFilter === imp ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            {IMPORTANCE_LABEL[imp]}
          </button>
        ))}
        {(q.trim() || period !== "all" || stateFilter !== "all" || importanceFilter) && (
          <button
            onClick={clearFilters}
            className="shrink-0 rounded-full border border-cdanger/40 bg-cdanger/10 px-3 py-1.5 text-[12.5px] font-bold text-cdanger transition-transform active:scale-95"
          >
            پاک‌سازی
          </button>
        )}
      </div>

      {/* ابزار نمای فهرست: کارت/جدول + خروجی CSV */}
      <div className="mt-1 flex items-center gap-1.5 pb-1">
        <button
          onClick={() => setView("cards")}
          aria-pressed={view === "cards"}
          className={
            "flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12.5px] font-bold transition-all active:scale-95 " +
            (view === "cards" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <LayoutList size={13} />
          کارت
        </button>
        <button
          onClick={() => setView("table")}
          aria-pressed={view === "table"}
          className={
            "flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12.5px] font-bold transition-all active:scale-95 " +
            (view === "table" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <Table2 size={13} />
          جدولی
        </button>
        <button
          onClick={exportCsv}
          disabled={list.length === 0}
          className="ms-auto flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[12.5px] font-bold text-cmuted transition-colors hover:text-cprimary disabled:opacity-50"
        >
          <Download size={13} />
          خروجی CSV
        </button>
      </div>

      {/* ---------- ۳) فهرست دستورات شفاهی ---------- */}
      {view === "cards" ? (
        list.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-2 pt-1">
            {list.map((a) => {
              const st = verbalStateOf(a, now);
              const dl = deadlineInfo(a, now);
              const v = a.verbal;
              if (!v) return null;
              const isLate = st === "late";
              return (
                <button
                  key={a.id}
                  onClick={() => onOpenDetail(a.id)}
                  className={`relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 pl-4 text-right transition-transform active:scale-[0.985]${isLate ? " border-cdanger" : ""}`}
                >
                  <span
                    className="absolute inset-y-0 right-0 w-1"
                    style={{
                      background: st === "completed" ? "var(--success)" : st === "in_progress" ? "var(--primary)" : isLate ? "var(--danger)" : "var(--warn)",
                    }}
                    aria-hidden
                  />
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[16px] font-bold leading-6">{a.title}</h3>
                    <span className="num shrink-0 rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
                      {a.letterNo}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[13px] text-cmuted">
                    صادرکننده: {v.issuerLabel} · دریافت‌کننده: {v.receiverLabel} · ثبت‌کننده: {personById(v.registrantPersonId ?? "").name}
                  </p>
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="num rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
                      {fmtJDate(v.issueDateKey)} ساعت {fmtTime(v.issueTime)}
                    </span>
                    <span className="num rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
                      مسئول: {personById(a.mainDgId).name}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
                      {dl.text}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11.5px] font-bold"
                      style={{
                        background: st === "late" ? "color-mix(in srgb, var(--danger) 12%, transparent)" : st === "completed" ? "color-mix(in srgb, var(--success) 12%, transparent)" : "color-mix(in srgb, var(--primary) 12%, transparent)",
                        color: st === "late" ? "var(--danger)" : st === "completed" ? "var(--success)" : "var(--primary)",
                      }}
                    >
                      {st === "late" ? "تأخیر" : st === "completed" ? "تکمیل‌شده" : st === "in_progress" ? "در حال انجام" : "باز"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : list.length === 0 ? (
        <EmptyState table />
      ) : (
        <div className="slim-scroll mt-1 overflow-x-auto rounded-2xl border border-cborder bg-ccard2">
          <table className="w-full min-w-[560px] border-collapse text-right text-[13px]">
            <thead>
              <tr className="border-b border-cborder bg-ccard text-[12px] text-cmuted">
                <th className="px-2 py-2 font-bold">شماره</th>
                <th className="px-2 py-2 font-bold">موضوع</th>
                <th className="px-2 py-2 font-bold">صادرکننده</th>
                <th className="px-2 py-2 font-bold">دریافت‌کننده</th>
                <th className="px-2 py-2 font-bold">مسئول</th>
                <th className="px-2 py-2 font-bold">فوریت</th>
                <th className="px-2 py-2 font-bold">مهلت</th>
                <th className="px-2 py-2 font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const st = verbalStateOf(a, now);
                const dl = deadlineInfo(a, now);
                const v = a.verbal;
                return (
                  <tr
                    key={a.id}
                    onClick={() => onOpenDetail(a.id)}
                    className="cursor-pointer border-b border-cborder/50 last:border-b-0 transition-colors hover:bg-ccard"
                  >
                    <td className="num px-2 py-2 whitespace-nowrap font-bold">{a.letterNo}</td>
                    <td className="px-2 py-2 font-semibold">{a.title}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{v?.issuerLabel ?? "—"}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{v?.receiverLabel ?? "—"}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{personById(a.mainDgId).name}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{IMPORTANCE_LABEL[a.importance]}</td>
                    <td className="num px-2 py-2 whitespace-nowrap">{dl.text}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (st === "late" ? "bg-cdanger/10 text-cdanger" : st === "completed" ? "bg-csuccess/10 text-csuccess" : st === "in_progress" ? "bg-cprimary-soft text-cprimary" : "bg-cwarn/10 text-cwarn")
                        }
                      >
                        {st === "late" ? "تأخیر" : st === "completed" ? "تکمیل‌شده" : st === "in_progress" ? "در حال انجام" : "باز"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------- ۶) گزارش اختصاصی (از همان فهرست فیلترشده) ---------- */}
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">توزیع بر اساس مسئول اجرا</h3>
        {byOwner.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {byOwner.slice(0, 6).map((row) => {
              const p = personById(row.id);
              return (
                <div key={row.id} className="flex items-center gap-2">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={20} />
                  <span className="w-24 shrink-0 truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                    <div className="h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxOwner) * 100}%` }} />
                  </div>
                  <span className="num w-5 shrink-0 text-left text-[12px] font-bold text-cmuted">{toFa(row.count)}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">توزیع بر اساس فوریت</h3>
        {byImportance.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {byImportance.map((row) => (
              <div key={row.key} className="flex items-center gap-1.5">
                <span className="text-[12px] font-bold text-cmuted">{IMPORTANCE_LABEL[row.key]}:</span>
                <span className="num font-extrabold text-ctext">{toFa(row.count)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">روند ثبت و تکمیل دستورات شفاهی — ۶ هفته اخیر</h3>
        <div className="mt-3 flex items-end gap-3">
          {trend.map((t) => (
            <div key={t.label} className="flex flex-1 flex-col items-center">
              <span className="num h-5 text-[13px] font-extrabold text-ctext">
                {toFa(t.regs)}/{toFa(t.completed)}
              </span>
              <div className="flex h-28 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، تکمیل: ${t.completed} — ${t.label}`}>
                <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <div className="w-full rounded-t-md bg-emerald-600" style={{ height: `${Math.max((t.completed / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11.5px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11.5px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-blue-600" /> ثبت دستور</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-emerald-600" /> تکمیل (خاتمه)</span>
        </div>
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="flex items-center gap-1.5 text-[14.5px] font-extrabold">
          <Clock size={13} className="text-cprimary" aria-hidden />
          میانگین زمان رسیدگی به دستورات تکمیل‌شده
        </h3>
        <p className="num mt-1 text-[23px] font-extrabold leading-none text-ctext">
          {avgHandling === null ? "—" : `${toFa(avgHandling.toFixed(1)).replace(".", "٫")} روز`}
        </p>
        <p className="mt-1 text-[11.5px] text-cmuted">
          مبنای محاسبه: فاصلهٔ تاریخ صدور (فیلد verbal.issueDateKey) تا تاریخ خاتمه (closedDateKey)؛ فقط رکوردهای دارای هر دو تاریخ وارد محاسبه می‌شوند.
        </p>
      </section>

      <p className="mt-3 text-center text-[12px] text-cmuted">
        ثبت دستور شفاهی جدید با دکمه (+) پایین صفحه انجام می‌شود؛ پیگیری و تأیید نهایی در شناسنامه انجام می‌شود.
      </p>
    </div>
  );
}

function EmptyState({ table = false }: { table?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
        <FileText size={26} />
      </span>
      <p className="text-[14px] font-bold text-csoft">{table ? "ردیفی در جدول نیست" : "دستور شفاهی ثبت نشده است"}</p>
      <p className="text-[12.5px] leading-4 text-cmuted">
        برای ثبت دستور شفاهی، از دکمه (+) پایین صفحه استفاده کنید و نوع «دستور شفاهی رئیس» را انتخاب نمایید.
      </p>
    </div>
  );
}

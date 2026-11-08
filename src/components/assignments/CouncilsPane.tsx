"use client";

// پنجرهٔ اختصاصی «مصوبات» (مرحله ۶) — روی زیرساخت مشترک تکالیف استور-محور
// ساختار: خلاصه مدیریتی (شاخص‌ها) / جستجو و فیلتر / فهرست / ثبت و ویرایش (فرم مشترک) / جزئیات (اورلی مشترک) / گزارش اختصاصی
// همهٔ اعداد از دادهٔ واقعی استور محاسبه می‌شوند؛ «دارای تأخیر» از مهلت اجرا محاسبه می‌شود (بدون ورود دستی).
// پیشرفت همیشه از همان a.progress تکلیف خوانده می‌شود (اگر مراحل تعریف شده باشد از نسبت مراحل) — درصد متناقض نداریم.
// طراحی تخت: بدون گرادیان و سایه (الگوی AnalyticsPane).

import { useEffect, useMemo, useState } from "react";
import { Download, Gavel, LayoutList, Table2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { personById } from "@/lib/data";
import { type Assignment, type DocType } from "@/lib/types";
import { councilProgressFromSteps, queryAssignments, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, fmtJDate, parseJKey } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";

type Period = "week" | "month" | "quarter" | "all";
type StateFilter = "all" | "open" | "done" | "late";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

/** آیا مصوبه در بازهٔ انتخابی ثبت شده؟ (الگوی AnalyticsPane؛ همه = بدون محدودیت) */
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

/** وضعیت کلی مصوبه: باز/در حال اجرا، تکمیل‌شده، دارای تأخیر (محاسبه‌ای از مهلت) */
type CouncilState = "open" | "done" | "late";
function councilStateOf(a: Assignment, now: Date): CouncilState {
  if (a.status === "archived") return "done";
  const diffMin =
    diffDaysKeys(a.deadlineDateKey, dateToKey(now)) * 1440 +
    (a.deadlineMin - (now.getHours() * 60 + now.getMinutes()));
  if (diffMin < 0) return "late";
  return "open";
}

export function CouncilsPane({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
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
  const [authFilter, setAuthFilter] = useState<string>(""); // مرجع تصویب — "" = همه
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [view, setView] = useState<"cards" | "table">("cards");

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "council" as DocType, includeArchived: true };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!inPeriod(a, period, todayKey)) return false;
        if (authFilter && a.council?.authority !== authFilter) return false;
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
  }, [assignments, q, period, authFilter, stateFilter, now, todayKey]);

  // شاخص‌ها روی فهرست فیلترشده (بخشِ غیر از فیلتر وضعیت) — کلیک شاخص فقط فیلتر وضعیت را تغیر می‌دهد
  const stats = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "council" as DocType, includeArchived: true };
    const rows = queryAssignments(assignments, base, now).filter(
      (a) => inPeriod(a, period, todayKey) && (!authFilter || a.council?.authority === authFilter),
    );
    const c: Record<CouncilState, number> = { open: 0, done: 0, late: 0 };
    for (const a of rows) c[councilStateOf(a, now)] += 1;
    return c;
  }, [assignments, q, period, authFilter, now, todayKey]);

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

  // روند تکمیل مصوبات — ۶ هفته اخیر بر اساس تاریخ خاتمه (closedDateKey) و ثبت
  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; done: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7; // قدیم به جدید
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

  // خروجی جدولی CSV از فهرست فیلترشده (فقط اطلاعات نمایان کاربر)
  const exportCsv = () => {
    const header = ["موضوع", "مرجع تصویب", "تاریخ تصویب", "مسئول اجرا", "مهلت اجرا", "پیشرفت", "وضعیت", "مراحل انجام‌شده", "تاریخ تکمیل", "نتیجه نهایی"];
    const rows = list.map((a) => {
      const st = councilStateOf(a, now);
      const steps = a.council?.steps ?? [];
      return [
        a.title,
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
        .map((v) => `"${String(v).replace(/"/g, "'")}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kar-saz-masobat.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setAuthFilter("");
    setStateFilter("all");
  };

  // مرجعهای تصویب موجود (برای فیلتر)
  const authorities = useMemo(() => {
    const set = new Set<string>();
    for (const a of assignments) if (a.docType === "council" && a.council?.authority) set.add(a.council.authority);
    return [...set];
  }, [assignments]);

  return (
    <div>
      {/* ---------- خلاصه مدیریتی: شاخص‌های کلیک‌پذیر ---------- */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        {(
          [
            { key: "open" as StateFilter, label: "باز و در حال اجرا", color: "var(--warn)" },
            { key: "done" as StateFilter, label: "تکمیل‌شده", color: "var(--success)" },
            { key: "late" as StateFilter, label: "دارای تأخیر", color: "var(--danger)" },
          ]
        ).map((s) => {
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
              <span className="num mt-0.5 block text-[23px] font-extrabold leading-none" style={{ color: s.color }}>
                {toFa(stats[s.key])}
              </span>
            </button>
          );
        })}
      </div>

      {/* ---------- جستجو و فیلترها ---------- */}
      <div className="mt-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] outline-none placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="جستجو: موضوع، متن مصوبه، مسئول..."
          aria-label="جستجو در مصوبات"
        />
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
        <select
          value={authFilter}
          onChange={(e) => setAuthFilter(e.target.value)}
          className="shrink-0 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[14px] font-bold text-csoft outline-none"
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
        {(q.trim() || period !== "all" || authFilter || stateFilter !== "all") && (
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
        <CardViewSwitch view={view} setView={setView} />
        <button
          onClick={exportCsv}
          disabled={list.length === 0}
          className="ms-auto flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[12.5px] font-bold text-cmuted transition-colors hover:text-cprimary disabled:opacity-50"
        >
          <Download size={13} />
          خروجی CSV
        </button>
      </div>

      {/* ---------- فهرست مصوبات ---------- */}
      {view === "cards" ? (
        list.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-2 pt-1">
            {list.map((a) => {
              const dl = deadlineInfo(a, now);
              const st = councilStateOf(a, now);
              const steps = a.council?.steps ?? [];
              const doneSteps = steps.filter((x) => x.done).length;
              return (
                <button
                  key={a.id}
                  onClick={() => onOpenDetail(a.id)}
                  className="relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 pl-4 text-right transition-transform active:scale-[0.985]"
                >
                  <span
                    className="absolute inset-y-0 right-0 w-1"
                    style={{
                      background: st === "late" ? "var(--danger)" : st === "done" ? "var(--success)" : "var(--primary)",
                    }}
                    aria-hidden
                  />
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[16px] font-bold leading-6">{a.title}</h3>
                    <span className="shrink-0 rounded-full bg-ccard px-2 py-0.5 text-[11.5px] font-bold text-cmuted">
                      {a.council?.authority ?? "—"}
                    </span>
                  </div>
                  <p className="num mt-1 truncate text-[13px] text-cmuted">
                    تصویب: {fmtJDate(a.council?.adoptedDateKey ?? a.regDateKey)} — {personById(a.mainDgId).name}
                    {steps.length > 0 ? ` · مراحل: ${toFa(doneSteps)}/${toFa(steps.length)}` : ""}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cmuted/20">
                      <span
                        className="block h-full rounded-full bg-cprimary transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, a.progress))}%` }}
                      />
                    </span>
                    <span className="num shrink-0 text-[12.5px] font-bold text-csoft">٪{toFa(a.progress)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
                      {dl.text}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11.5px] font-bold"
                      style={{
                        background:
                          st === "late" ? "color-mix(in srgb, var(--danger) 12%, transparent)" : st === "done" ? "color-mix(in srgb, var(--success) 12%, transparent)" : "color-mix(in srgb, var(--primary) 12%, transparent)",
                        color: st === "late" ? "var(--danger)" : st === "done" ? "var(--success)" : "var(--primary)",
                      }}
                    >
                      {st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز / در حال اجرا"}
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
                <th className="px-2 py-2 font-bold">موضوع</th>
                <th className="px-2 py-2 font-bold">مرجع تصویب</th>
                <th className="px-2 py-2 font-bold">مسئول</th>
                <th className="px-2 py-2 font-bold">مهلت</th>
                <th className="px-2 py-2 font-bold">پیشرفت</th>
                <th className="px-2 py-2 font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const dl = deadlineInfo(a, now);
                const st = councilStateOf(a, now);
                return (
                  <tr
                    key={a.id}
                    onClick={() => onOpenDetail(a.id)}
                    className="cursor-pointer border-b border-cborder/50 last:border-b-0 transition-colors hover:bg-ccard"
                  >
                    <td className="px-2 py-2 font-semibold">{a.title}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{a.council?.authority ?? "—"}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{personById(a.mainDgId).name}</td>
                    <td className="num px-2 py-2 whitespace-nowrap">{dl.text}</td>
                    <td className="num px-2 py-2 whitespace-nowrap">٪{toFa(a.progress)}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (st === "late" ? "bg-cdanger/10 text-cdanger" : st === "done" ? "bg-csuccess/10 text-csuccess" : "bg-cprimary-soft text-cprimary")
                        }
                      >
                        {st === "done" ? "تکمیل‌شده" : st === "late" ? "دارای تأخیر" : "باز"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ---------- گزارش اختصاصی (از همان فهرست فیلترشده) ---------- */}
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">میانگین پیشرفت به تفکیک مسئول اجرا</h3>
        {progressByOwner.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-cmuted">مصوبهٔ بازی برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {progressByOwner.slice(0, 6).map((row) => {
              const p = personById(row.id);
              return (
                <div key={row.id} className="flex items-center gap-2">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={20} />
                  <span className="w-24 shrink-0 truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                    <div className="h-full rounded-full bg-cprimary" style={{ width: `${row.avg}%` }} />
                  </div>
                  <span className="num w-9 shrink-0 text-left text-[12px] font-bold text-cmuted">٪{toFa(row.avg)}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">روند ثبت و تکمیل مصوبات — ۶ هفته اخیر</h3>
        <div className="mt-3 flex items-end gap-3">
          {trend.map((t) => (
            <div key={t.label} className="flex flex-1 flex-col items-center">
              <span className="num h-5 text-[13px] font-extrabold text-ctext">
                {toFa(t.regs)}/{toFa(t.done)}
              </span>
              <div className="flex h-28 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، تکمیل: ${t.done} — ${t.label}`}>
                <div className="w-full rounded-t-md bg-blue-600" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <div className="w-full rounded-t-md bg-emerald-600" style={{ height: `${Math.max((t.done / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11.5px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11.5px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-blue-600" /> ثبت مصوبه</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-emerald-600" /> تکمیل (خاتمه)</span>
        </div>
      </section>

      <p className="mt-3 text-center text-[12px] text-cmuted">
        ثبت مصوبه جدید با دکمهٔ (+) پایین همین صفحه است؛ جزئیات و سوابق با لمس هر ردیف باز می‌شود.
      </p>
    </div>
  );
}

/** سوییچ نمای کارت/جدول — همان الگوی پنل مکاتبات */
function CardViewSwitch({
  view,
  setView,
}: {
  view: "cards" | "table";
  setView: (v: "cards" | "table") => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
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
    </div>
  );
}

function EmptyState({ table = false }: { table?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
        <Gavel size={26} />
      </span>
      <p className="text-[14px] font-bold text-csoft">{table ? "ردیفی در جدول نیست" : "مصوبه‌ای ثبت نشده است"}</p>
      <p className="text-[12.5px] leading-4 text-cmuted">
        برای ثبت، از دکمهٔ (+) پایین صفحه دستور جدید بگیرید و نوع «مصوبه رویداد شورا» را انتخاب نمایید.
      </p>
    </div>
  );
}


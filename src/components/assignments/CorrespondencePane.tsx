"use client";

// پنجرهٔ اختصاصی «مکاتبات» (مرحله ۵) — روی زیرساخت مشترک تکالیف استور-محور
// ساختار: ۱) خلاصهٔ شاخص‌ها  ۲) جستجو و فیلترها  ۳) فهرست  ۴) ثبت/ویرایش (فرم مشترک)  ۵) جزئیات و سوابق (اورلی مشترک)  ۶) گزارش اختصاصی
// همهٔ اعداد از دادهٔ واقعی استور محاسبه می‌شوند؛ «تأخیر» از مهلت پاسخ محاسبه می‌شود (بدون ورود دستی).
// مکاتبات نیازمند پاسخ نیستند، هرگز تاخیردار محسوب نمی‌شوند.
// طراحی تخت: بدون گرادیان و سایه — نمودارها به سبک AnalyticsPane (میله تخت).

import { useEffect, useMemo, useState } from "react";
import { Download, FileText, LayoutList, Table2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { personById } from "@/lib/data";
import {
  CORR_KIND_LABEL,
  type CorrReplyState,
  type DocType,
  type Assignment,
} from "@/lib/types";
import {
  corrReplyStateOf,
  queryAssignments,
  type AssignmentQuery,
} from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, parseJKey, fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { deadlineChipClass, deadlineInfo } from "@/lib/deadlines";

type Period = "week" | "month" | "quarter" | "all";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

const REPLY_STATES: { key: CorrReplyState; label: string; color: string }[] = [
  { key: "awaiting", label: "در انتظار پاسخ", color: "var(--warn)" },
  { key: "answered", label: "پاسخ‌داده‌شده", color: "var(--success)" },
  { key: "late", label: "تأخیر در پاسخ", color: "var(--danger)" },
  { key: "none", label: "بی‌نیاز از پاسخ", color: "var(--muted)" },
];

/** آیا تاریخ ثبت/پاسخ در بازهٔ انتخابی است؟ (الگو از AnalyticsPane؛ همه = بدون محدودیت) */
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

type ReplyFilter = "all" | CorrReplyState;

export function CorrespondencePane({
  onOpenDetail,
}: {
  onOpenDetail: (id: string) => void;
}) {
  const assignments = useApp((s) => s.assignments);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const todayKey = dateToKey(now);

  // فیلترهای مشترک — فهرست، شاخص‌ها و گزارش‌ها همگی از همین پرس‌وجو تغذیه می‌شوند
  const [q, setQ] = useState("");
  const [corrKind, setCorrKind] = useState<"all" | "incoming" | "outgoing" | "internal">("all");
  const [period, setPeriod] = useState<Period>("all");
  const [replyFilter, setReplyFilter] = useState<ReplyFilter>("all");
  const [view, setView] = useState<"cards" | "table">("cards");

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = {
      q: q || undefined,
      docType: "note" as DocType,
      includeArchived: true, // مکاتبات خاتمه‌یافته هم با فیلتر قابل رؤیت‌اند
    };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        // مکاتبات از روی docType واقعیِ تکلیف شناخته می‌شود؛ اطلاعات اختصاصی
        // نامه (فرستنده/گیرنده/نوع) تا تکمیل مدل سرور اختیاری است و اگر نباشد
        // ردیف با «—» نمایش داده می‌شود، نه اینکه پنهان شود.
        if (corrKind !== "all" && a.corr?.corrKind !== corrKind) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (replyFilter !== "all") {
          // در شاخص «در انتظار پاسخ» تاخیردارها هم بیایند؟ نه — هر شاخص فهرست خودش را دارد
          return corrReplyStateOf(a, now) === replyFilter;
        }
        return true;
      })
      .sort((a, b) => {
        // مرتب‌سازی پیش‌فرض: تاخیردارها اول، سپس نزدیک‌ترین مهلت
        const ta = corrReplyStateOf(a, now) === "late" ? 0 : 1;
        const tb = corrReplyStateOf(b, now) === "late" ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return (
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + a.deadlineMin -
          (diffDaysKeys(b.deadlineDateKey, todayKey) * 1440 + b.deadlineMin)
        );
      });
  }, [assignments, q, corrKind, period, replyFilter, now, todayKey]);

  // شاخص‌ها روی فهرستِ فیلترشدهٔ مشترک (در کلیک شاخص، فقط فیلتر پاسخ تغیر می‌کند)
  const stats = useMemo(() => {
    const rows = list.filter((a) => a.status !== "archived" || true);
    const counts: Record<CorrReplyState, number> = { none: 0, awaiting: 0, answered: 0, late: 0 };
    for (const a of rows) counts[corrReplyStateOf(a, now)] += 1;
    return counts;
  }, [list, now]);

  // ---------- گزارش‌ها (از همان فهرست فیلترشده) ----------
  // ۱) توزیع مکاتبات بر اساس مسئول پاسخ‌گویی
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((x, y) => y.count - x.count);
  }, [list]);

  // ۲) روند ثبت و پاسخ‌گویی — ۶ هفتهٔ اخیر (ثبت نامه با regDateKey، ثبت پاسخ با replyDateKey)
  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; replies: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7; // هفته‌های قدیم‌تر ابتدا — قدیم به جدید
      const regs = list.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      const replies = list.filter((a) => {
        if (!a.corr?.replyDateKey) return false;
        const d = diffDaysKeys(a.corr.replyDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, replies });
    }
    return weeks;
  }, [list, todayKey]);

  const maxTrend = Math.max(1, ...trend.flatMap((t) => [t.regs, t.replies]));
  const maxOwner = Math.max(1, ...byOwner.map((b) => b.count));

  // خروجی جدولی CSV از فهرست فیلترشده (بدون محتوای حساس؛ فقط اطلاعات نمایان کاربر)
  const exportCsv = () => {
    const header = ["شماره", "موضوع", "فرستنده", "گیرنده", "نوع", "مسئول پاسخ‌گویی", "تاریخ نامه", "مهلت پاسخ", "وضعیت پاسخ", "تاریخ خاتمه"];
    const rows = list.map((a) => {
      const dl = deadlineInfo(a, now);
      return [
        a.letterNo,
        a.title,
        a.corr?.sender ?? "",
        a.corr?.receiver ?? "",
        a.corr ? CORR_KIND_LABEL[a.corr.corrKind] : "",
        personById(a.mainDgId).name,
        fmtJDate(a.regDateKey),
        fmtJDate(a.deadlineDateKey) + (a.status !== "archived" ? ` (${dl.text})` : ""),
        corrReplyStateOf(a, now) === "answered" ? "پاسخ‌داده‌شده" : corrReplyStateOf(a, now) === "late" ? "تأخیر در پاسخ" : corrReplyStateOf(a, now) === "awaiting" ? "در انتظار پاسخ" : "بدون نیاز به پاسخ",
        a.closedDateKey ? fmtJDate(a.closedDateKey) : "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '"')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kar-saz-mokatbat.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setCorrKind("all");
    setPeriod("all");
    setReplyFilter("all");
  };

  return (
    <div>
      {/* ---------- ۱) شاخص‌های مهم (کلیک = اعمال فیلتر همان شاخص روی فهرست و گزارش) ---------- */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        {REPLY_STATES.map((s) => {
          const sel = replyFilter === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setReplyFilter((prev) => (prev === s.key ? "all" : s.key))}
              aria-pressed={sel}
              className={
                "rounded-2xl border p-3 text-right transition-all active:scale-[0.97] " +
                (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/50")
              }
            >
              <span className="block text-[12.5px] font-bold text-cmuted">{s.label}</span>
              <span className="num mt-0.5 block text-[23px] font-extrabold leading-none" style={{ color: s.color }}>
                {toFa(stats[s.key])}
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
          placeholder="جستجو: موضوع، شماره، فرستنده، گیرنده..."
          aria-label="جستجو در مکاتبات"
        />
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setCorrKind("all")}
            aria-pressed={corrKind === "all"}
            className={
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
              (corrKind === "all" ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            همهٔ نوع‌ها
          </button>
          {(Object.keys(CORR_KIND_LABEL) as (keyof typeof CORR_KIND_LABEL)[]).map((k) => (
            <button
              key={k}
              onClick={() => setCorrKind(k)}
              aria-pressed={corrKind === k}
              className={
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
                (corrKind === k ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {CORR_KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 pt-1">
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
          {(q.trim() || corrKind !== "all" || period !== "all" || replyFilter !== "all") && (
            <button
              onClick={clearFilters}
              className="shrink-0 rounded-full border border-cdanger/40 bg-cdanger/10 px-3 py-1.5 text-[12.5px] font-bold text-cdanger transition-transform active:scale-95"
            >
              پاک‌سازی
            </button>
          )}
        </div>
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

      {/* ---------- ۳) فهرست مکاتبات (کارت یا جدول) از فهرست فیلترشده ---------- */}
      {view === "cards" ? (
        list.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-2 pt-1">
            {list.map((a) => {
              const dl = deadlineInfo(a, now);
              const st = corrReplyStateOf(a, now);
              return (
                <button
                  key={a.id}
                  onClick={() => onOpenDetail(a.id)}
                  className="relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 pl-4 text-right transition-transform active:scale-[0.985]"
                >
                  <span
                    className="absolute inset-y-0 right-0 w-1"
                    style={{
                      background:
                        st === "late" ? "var(--danger)" : st === "answered" ? "var(--success)" : st === "awaiting" ? "var(--warn)" : "var(--muted)",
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
                    {a.corr?.sender ?? "—"} → {a.corr?.receiver ?? "—"}
                    {a.corr ? ` · ${CORR_KIND_LABEL[a.corr.corrKind]}` : ""}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar name={personById(a.mainDgId).name} color={personById(a.mainDgId).color} src={personById(a.mainDgId).photo} size={20} />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-cmuted">{personById(a.mainDgId).name}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
                      {dl.text}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11.5px] font-bold"
                      style={{
                        background:
                          st === "late" ? "color-mix(in srgb, var(--danger) 12%, transparent)" : st === "answered" ? "color-mix(in srgb, var(--success) 12%, transparent)" : "color-mix(in srgb, var(--warn) 12%, transparent)",
                        color: st === "late" ? "var(--danger)" : st === "answered" ? "var(--success)" : "var(--warn)",
                      }}
                    >
                      {st === "none" ? "بدون نیاز به پاسخ" : st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر در پاسخ" : "در انتظار پاسخ"}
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
                <th className="px-2 py-2 font-bold">فرستنده</th>
                <th className="px-2 py-2 font-bold">گیرنده</th>
                <th className="px-2 py-2 font-bold">مسئول</th>
                <th className="px-2 py-2 font-bold">مهلت</th>
                <th className="px-2 py-2 font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const dl = deadlineInfo(a, now);
                const st = corrReplyStateOf(a, now);
                return (
                  <tr
                    key={a.id}
                    onClick={() => onOpenDetail(a.id)}
                    className="cursor-pointer border-b border-cborder/50 last:border-b-0 transition-colors hover:bg-ccard"
                  >
                    <td className="num px-2 py-2 whitespace-nowrap font-bold">{a.letterNo}</td>
                    <td className="px-2 py-2 font-semibold">{a.title}</td>
                    <td className="px-2 py-2">{a.corr?.sender ?? "—"}</td>
                    <td className="px-2 py-2">{a.corr?.receiver ?? "—"}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{personById(a.mainDgId).name}</td>
                    <td className="num px-2 py-2 whitespace-nowrap">{dl.text}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (st === "late" ? "bg-cdanger/10 text-cdanger" : st === "answered" ? "bg-csuccess/10 text-csuccess" : "bg-cwarn/10 text-cwarn")
                        }
                      >
                        {st === "none" ? "بی‌نیاز" : st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر" : "در انتظار"}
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
        <h3 className="text-[14.5px] font-extrabold">توزیع مکاتبات بر اساس مسئول پاسخ‌گویی</h3>
        {byOwner.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {byOwner.slice(0, 6).map((row) => (
              <div key={row.id} className="flex items-center gap-2">
                <span className="w-24 shrink-0 truncate text-[12.5px] font-bold text-ctext">{personById(row.id).name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <div className="h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxOwner) * 100}%` }} />
                </div>
                <span className="num w-5 shrink-0 text-left text-[12px] font-bold text-cmuted">{toFa(row.count)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">روند ثبت و پاسخ‌گویی — ۶ هفته اخیر</h3>
        <div className="mt-3 flex items-end gap-3">
          {trend.map((t) => (
            <div key={t.label} className="flex flex-1 flex-col items-center">
              <span className="num h-5 text-[13px] font-extrabold text-ctext">
                {toFa(t.regs)}/{toFa(t.replies)}
              </span>
              <div className="flex h-28 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، پاسخ: ${t.replies} — ${t.label}`}>
                <div className="w-full rounded-t-md bg-cprimary" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <div className="w-full rounded-t-md bg-csuccess" style={{ height: `${Math.max((t.replies / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11.5px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11.5px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت نامه</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> ثبت پاسخ</span>
        </div>
      </section>

      {/* ثبت تکلیف/مکاتبه جدید: از دکمهٔ FAB پایین کارتابل (فرم مشترک) انجام می‌شود */}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[12px] text-cmuted">
        <FileText size={12} />
        ثبت مکاتبه جدید با دکمهٔ (+) پایین همین صفحه است؛ جزئیات و سوابق با لمس هر ردیف باز می‌شود.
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
      <p className="text-[14px] font-bold text-csoft">{table ? "ردیفی در جدول نیست" : "مکاتبه‌ای ثبت نشده است"}</p>
      <p className="text-[12.5px] leading-4 text-cmuted">
        برای ثبت، از دکمهٔ (+) پایین صفحه دستور/مکاتبه جدید بگیرید و نوع «مکاتبات» را انتخاب و مشخصات نامه را تکمیل کنید.
      </p>
    </div>
  );
}

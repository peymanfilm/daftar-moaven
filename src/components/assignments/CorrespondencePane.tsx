"use client";

// پنجرهٔ اختصاصی «مکاتبات» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: ۱) چیپ‌های شاخص (کلیک = فیلتر)  ۲) جستجو و فیلترها  ۳) فهرست (کارت/جدول)
// ۴) گزارش اختصاصی — همهٔ اعداد از دادهٔ واقعی استور.
// «تأخیر» فقط برای مکاتبات نیازمند پاسخِ بی‌پاسخِ مهلت‌گذشته محاسبه می‌شود؛
// مکاتبات بی‌نیاز از پاسخ هرگز تأخیردار محسوب نمی‌شوند.

import { useMemo, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { CORR_KIND_LABEL, type CorrReplyState, type DocType, type Assignment } from "@/lib/types";
import { corrReplyStateOf, queryAssignments, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys, parseJKey } from "@/lib/jalali";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";
import { deadlineInfo } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, type ChipTone, ListEmptyState } from "./shared";

type Period = "week" | "month" | "quarter" | "all";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "این هفته" },
  { key: "month", label: "این ماه" },
  { key: "quarter", label: "سه ماهه" },
  { key: "all", label: "همه" },
];

const REPLY_STATES: { key: CorrReplyState; label: string; tone: ChipTone }[] = [
  { key: "awaiting", label: "در انتظار پاسخ", tone: "warn" },
  { key: "late", label: "تأخیر در پاسخ", tone: "late" },
  { key: "answered", label: "پاسخ‌داده‌شده", tone: "success" },
  { key: "none", label: "بی‌نیاز از پاسخ", tone: "muted" },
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

type ReplyFilter = "all" | CorrReplyState;

export function CorrespondencePane({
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
  const [corrKind, setCorrKind] = useState<"all" | "incoming" | "outgoing" | "internal">("all");
  const [period, setPeriod] = useState<Period>("all");
  const [replyFilter, setReplyFilter] = useState<ReplyFilter>(() => {
    const rf = initialRf ?? readRf();
    return rf && REPLY_STATES.some((s) => s.key === rf) ? (rf as ReplyFilter) : "all";
  });
  const [dg, setDg] = useState<string>(() => initialDg ?? readDg() ?? "");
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
        if (corrKind !== "all" && a.corr?.corrKind !== corrKind) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (dg && a.mainDgId !== dg) return false;
        if (replyFilter !== "all") {
          // هر شاخص فهرست خودش را دارد — تاخیردار در شاخص «در انتظار» نمی‌آید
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
  }, [assignments, q, corrKind, period, replyFilter, dg, now, todayKey]);

  // شاخص‌ها روی فهرستِ بدون فیلتر وضعیت پاسخ (کلیک چیپ فقط فیلتر پاسخ را تغییر می‌دهد)
  const stats = useMemo(() => {
    const rows = queryAssignments(assignments, { q: q || undefined, docType: "note" as DocType, includeArchived: true }, now).filter(
      (a) => corrKind === "all" || a.corr?.corrKind === corrKind,
    ).filter((a) => inPeriod(a, period, todayKey) && (!dg || a.mainDgId === dg));
    const counts: Record<CorrReplyState, number> = { none: 0, awaiting: 0, answered: 0, late: 0 };
    for (const a of rows) counts[corrReplyStateOf(a, now)] += 1;
    return counts;
  }, [assignments, q, corrKind, period, dg, now, todayKey]);

  // ---------- گزارش‌ها (از همان فهرست فیلترشده) ----------
  const byOwner = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()].map(([id, count]) => ({ id, count })).sort((x, y) => y.count - x.count);
  }, [list]);

  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; replies: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7;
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

  // خروجی CSV از فهرست فیلترشده
  const exportCsv = () => {
    const header = ["شماره", "موضوع", "فرستنده", "گیرنده", "نوع", "مسئول پاسخ‌گویی", "تاریخ نامه", "مهلت پاسخ", "وضعیت پاسخ", "تاریخ خاتمه"];
    const rows = list.map((a) => {
      const dl = deadlineInfo(a, now);
      const st = corrReplyStateOf(a, now);
      return [
        a.letterNo,
        a.title,
        a.corr?.sender ?? "",
        a.corr?.receiver ?? "",
        a.corr ? CORR_KIND_LABEL[a.corr.corrKind] : "",
        personById(a.mainDgId).name,
        a.regDateKey,
        a.deadlineDateKey + (a.status !== "archived" ? ` (${dl.text})` : ""),
        st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر در پاسخ" : st === "awaiting" ? "در انتظار پاسخ" : "بدون نیاز به پاسخ",
        a.closedDateKey ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mokatbat.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setCorrKind("all");
    setPeriod("all");
    setReplyFilter("all");
    setDg("");
  };
  const hasFilter = q.trim() || corrKind !== "all" || period !== "all" || replyFilter !== "all" || dg;

  const rows: AssignmentRowSpec[] = useMemo(
    () =>
      list.map((a) => {
        const dl = deadlineInfo(a, now);
        const st = corrReplyStateOf(a, now);
        const tone: ChipTone = st === "late" ? "late" : st === "answered" ? "success" : st === "awaiting" ? "warn" : "muted";
        const label = st === "none" ? "بدون نیاز به پاسخ" : st === "answered" ? "پاسخ‌داده‌شده" : st === "late" ? "تأخیر در پاسخ" : "در انتظار پاسخ";
        return {
          id: a.id,
          title: a.title,
          meta: [a.corr?.sender, a.corr?.receiver].filter(Boolean).length ? `${a.corr?.sender ?? "—"} → ${a.corr?.receiver ?? "—"}` : undefined,
          badge: a.letterNo !== "—" ? a.letterNo : undefined,
          action: a.expectedAction,
          dg: personById(a.mainDgId),
          execCount: a.mainDgIds?.length ?? 1,
          ccCount: a.ccDgIds.length,
          statusLabel: label,
          statusTone: tone,
          deadlineText: dl.text,
          deadlineTone: dl.tone,
          progress: a.progress,
          lastAction: a.corr?.replyNote || undefined,
          extraChips: a.corr ? [{ label: CORR_KIND_LABEL[a.corr.corrKind], tone: "muted" as const }] : [],
        };
      }),
    [list, now, personById],
  );

  const columns = useMemo(
    () => [
      {
        key: "sender",
        label: "فرستنده",
        render: (r: AssignmentRowSpec) => <span className="text-cmuted">{(r.meta ?? "—").split(" → ")[0]}</span>,
      },
      {
        key: "receiver",
        label: "گیرنده",
        render: (r: AssignmentRowSpec) => <span className="text-cmuted">{(r.meta ?? "— → —").split(" → ")[1] ?? "—"}</span>,
      },
    ],
    [],
  );

  return (
    <div>
      {/* سربرگ صفحه — توضیح یک‌خطی + عمل اصلی (فقط دفتر) */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <p className="text-[12.5px] leading-5 text-cmuted">
          پیگیری نامه‌های وارده و صادره و وضعیت پاسخ‌گویی
        </p>
        {isOffice && onNewDoc && (
          <button
            type="button"
            onClick={() => onNewDoc("note")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cprimary px-3.5 text-[13px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={15} aria-hidden />
            ثبت مکاتبه
          </button>
        )}
      </div>

      {/* ۱) شاخص‌ها — کلیک = فیلتر */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {REPLY_STATES.map((s) => (
          <KpiChip
            key={s.key}
            label={s.label}
            count={stats[s.key]}
            tone={s.tone}
            selected={replyFilter === s.key}
            onClick={() => setReplyFilter((prev) => (prev === s.key ? "all" : s.key))}
          />
        ))}
      </div>

      {/* ۲) جستجو و فیلترها */}
      <div className="pb-2">
        <SearchInput value={q} onChange={setQ} placeholder="جستجو: موضوع، شماره، فرستنده، گیرنده…" label="جستجو در مکاتبات" />
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCorrKind("all")}
            aria-pressed={corrKind === "all"}
            className={
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-all active:scale-95 " +
              (corrKind === "all" ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            همهٔ نوع‌ها
          </button>
          {(Object.keys(CORR_KIND_LABEL) as (keyof typeof CORR_KIND_LABEL)[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setCorrKind(k)}
              aria-pressed={corrKind === k}
              className={
                "shrink-0 rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-all active:scale-95 " +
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

      {/* ۳) فهرست */}
      <ListToolbar view={view} onViewChange={setView} onExport={exportCsv} canExport={list.length > 0} resultCount={list.length} />
      <AssignmentList
        rows={rows}
        view={view}
        onOpenDetail={onOpenDetail}
        columns={columns}
        emptyState={
          <ListEmptyState
            icon={<FileText size={26} />}
            title={q.trim() ? "نتیجه‌ای برای این جستجو نیست" : "مکاتبه‌ای ثبت نشده است"}
            hint={q.trim() ? "عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید" : "با دکمهٔ «ثبت» بالای صفحه، مکاتبهٔ جدید ثبت کنید"}
          />
        }
      />

      {/* ۴) گزارش اختصاصی */}
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">توزیع بر اساس مسئول پاسخ‌گویی</h3>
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
        <h3 className="text-[14px] font-extrabold">روند ثبت و پاسخ‌گویی — ۶ هفته اخیر</h3>
        <div className="mt-3 flex items-end gap-3">
          {trend.map((t) => (
            <div key={t.label} className="flex flex-1 flex-col items-center">
              <span className="num h-5 text-[12.5px] font-extrabold text-ctext">
                {toFa(t.regs)}/{toFa(t.replies)}
              </span>
              <div className="flex h-24 w-full items-end gap-1" role="img" aria-label={`ثبت: ${t.regs}، پاسخ: ${t.replies} — ${t.label}`}>
                <span className="w-full rounded-t-md bg-cprimary" style={{ height: `${Math.max((t.regs / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
                <span className="w-full rounded-t-md bg-csuccess" style={{ height: `${Math.max((t.replies / maxTrend) * 95, 2)}%`, minHeight: 2 }} />
              </div>
              <span className="mt-1.5 text-center text-[11px] leading-4 text-cmuted">{t.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-cmuted">
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-cprimary" /> ثبت نامه</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-csuccess" /> ثبت پاسخ</span>
        </div>
      </section>
    </div>
  );
}

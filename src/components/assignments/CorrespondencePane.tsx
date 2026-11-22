"use client";

// پنجرهٔ اختصاصی «مکاتبات» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: ۱) چیپ‌های شاخص (کلیک = فیلتر)  ۲) جستجو و فیلترها  ۳) فهرست (کارت/جدول)
// ۴) گزارش اختصاصی — همهٔ اعداد از دادهٔ واقعی استور.
// «تأخیر» فقط برای مکاتبات نیازمند پاسخِ بی‌پاسخِ مهلت‌گذشته محاسبه می‌شود؛
// مکاتبات بی‌نیاز از پاسخ هرگز تأخیردار محسوب نمی‌شوند.
// (ثابت‌ها/کمکی‌ها در CorrespondenceMeta، ردیف‌ها و CSV در CorrespondenceRows، گزارش‌ها در CorrespondenceReports)

import { useMemo, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { CORR_KIND_LABEL, type CorrReplyState, type DocType } from "@/lib/types";
import { corrReplyStateOf, queryAssignments, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState } from "./shared";
import { PERIODS, REPLY_STATES, inPeriod, type Period, type ReplyFilter } from "./CorrespondenceMeta";
import { buildCorrRows, exportCorrCsv } from "./CorrespondenceRows";
import { CorrespondenceOwnerSection, CorrespondenceTrendSection } from "./CorrespondenceReports";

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
  const exportCsv = () => exportCorrCsv(list, now, personById);

  const clearFilters = () => {
    setQ("");
    setCorrKind("all");
    setPeriod("all");
    setReplyFilter("all");
    setDg("");
  };
  const hasFilter = q.trim() || corrKind !== "all" || period !== "all" || replyFilter !== "all" || dg;

  const rows: AssignmentRowSpec[] = useMemo(
    () => buildCorrRows(list, now, personById),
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
      <CorrespondenceOwnerSection byOwner={byOwner} maxOwner={maxOwner} personById={personById} onPick={setDg} />

      <CorrespondenceTrendSection trend={trend} maxTrend={maxTrend} />
    </div>
  );
}

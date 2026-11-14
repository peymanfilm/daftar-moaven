"use client";

// پنل «فعال» کارتابل تکالیف — فهرست زندهٔ همهٔ انواع با فیلتر واقعی و مرتب‌سازی
//
// اصلاحات این بازطراحی:
//  • فیلتر مسئول و مرتب‌سازی که پیش‌تر به UI وصل بودند ولی اعمال نمی‌شدند، اکنون واقعی‌اند
//  • فیلترهای drill-down از هاب/گزارش (rf: overdue|soon|important|awaiting + dg) پشتیبانی می‌شود
//  • ردیف‌ها با قالب مشترک (کارت موبایل / جدول دسکتاپ) — بدون دکمهٔ اضافه؛ جزئیات با لمس

import { useMemo, useState } from "react";
import { Hourglass, Inbox } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Assignment } from "@/lib/types";
import { ASSIGNMENT_STATUS_LABEL, DOC_TYPE_LABEL } from "@/lib/types";
import { IMPORTANCE_STYLE, REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { minutesToDeadline, deadlineInfo } from "@/lib/deadlines";
import { norm } from "@/lib/persian";
import { toFa } from "@/lib/format";
import { usePeople, usePersonLookup } from "@/hooks/use-people";
import { useNow } from "@/hooks/use-now";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, chipToneClass, type AssignmentRowSpec } from "./shared";
import { readRf, readDg } from "@/lib/url-route";

type AFilter = "all" | "important" | "overdue" | "soon" | "awaiting";

const FILTERS: { key: AFilter; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "overdue", label: "تاخیردار" },
  { key: "soon", label: "نزدیک به مهلت" },
  { key: "important", label: "فوری" },
  { key: "awaiting", label: "در انتظار تایید" },
];

type SortBy = "deadline" | "created" | "priority";

export function ActivePane({
  onOpenDetail,
  initialFilter,
  initialDg,
}: {
  onOpenDetail: (id: string) => void;
  /** فیلتر drill-down از هاب/گزارش — کلید یکی از FILTERS */
  initialFilter?: string | null;
  /** فیلتر مسئول از هاب (شناسهٔ مدیرکل) */
  initialDg?: string | null;
}) {
  const assignments = useApp((s) => s.assignments);
  const personById = usePersonLookup();
  const people = usePeople();
  const [filter, setFilter] = useState<AFilter>(() => {
    const rf = initialFilter ?? readRf();
    return FILTERS.some((f) => f.key === rf) ? (rf as AFilter) : "all";
  });
  const [dg, setDg] = useState<string>(() => initialDg ?? readDg() ?? "");
  const [sortBy, setSortBy] = useState<SortBy>("deadline");
  const [q, setQ] = useState("");
  const [view, setView] = useState<"cards" | "table">("cards");
  // به‌روزرسانی چیپ‌های مهلت هر ۳۰ ثانیه — هوک مشترک
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  const live = useMemo(() => assignments.filter((a) => a.status !== "archived"), [assignments]);

  // شمارش هر فیلتر — برای چیپ‌های شاخص
  const counts = useMemo(() => {
    const c: Record<AFilter, number> = { all: live.length, important: 0, overdue: 0, soon: 0, awaiting: 0 };
    for (const a of live) {
      const m = minutesToDeadline(a, now);
      if (a.importance === "urgent" || a.importance === "critical") c.important += 1;
      if (a.status === "active" && m < 0) c.overdue += 1;
      else if (m >= 0 && m <= 72 * 60) c.soon += 1;
      if (a.status === "awaiting_ext" || a.status === "awaiting_closure") c.awaiting += 1;
    }
    return c;
  }, [live, now]);

  const list = useMemo(() => {
    const nq = norm(q.trim());
    const filtered = live.filter((a) => {
      if (filter === "important" && !(a.importance === "urgent" || a.importance === "critical")) return false;
      if (filter === "overdue" && !(a.status === "active" && minutesToDeadline(a, now) < 0)) return false;
      if (filter === "soon") {
        const m = minutesToDeadline(a, now);
        if (!(m >= 0 && m <= 72 * 60)) return false;
      }
      if (filter === "awaiting" && !(a.status === "awaiting_ext" || a.status === "awaiting_closure")) return false;
      if (dg && a.mainDgId !== dg) return false;
      if (nq) {
        const hay = norm(`${a.title} ${a.letterNo} ${a.expectedAction} ${personById(a.mainDgId).name}`);
        if (!hay.includes(nq)) return false;
      }
      return true;
    });
    // مرتب‌سازی واقعی — پیش‌فرض: مهلت؛ سپس جدیدترین / اولویت
    const overdueOf = (a: Assignment) => minutesToDeadline(a, now);
    const impRank = { critical: 2, urgent: 1, normal: 0 } as const;
    return [...filtered].sort((a, b) => {
      if (sortBy === "created") return b.createdAt - a.createdAt;
      if (sortBy === "priority") return impRank[b.importance] - impRank[a.importance] || overdueOf(a) - overdueOf(b);
      return overdueOf(a) - overdueOf(b);
    });
  }, [live, filter, dg, q, sortBy, now, personById]);

  const rows: AssignmentRowSpec[] = useMemo(
    () =>
      list.map((a) => {
        const dl = deadlineInfo(a, now);
        const imp = IMPORTANCE_STYLE[a.importance];
        const late = a.status === "active" && minutesToDeadline(a, now) < 0;
        return {
          id: a.id,
          title: a.title,
          meta: DOC_TYPE_LABEL[a.docType],
          badge: a.letterNo !== "—" ? a.letterNo : undefined,
          action: a.expectedAction,
          dg: personById(a.mainDgId),
          execCount: a.mainDgIds?.length ?? 1,
          ccCount: a.ccDgIds.length,
          statusLabel: a.status === "active" ? imp.label : ASSIGNMENT_STATUS_LABEL[a.status],
          statusTone: a.status === "awaiting_ext" ? "warn" : a.status === "awaiting_closure" ? "primary" : a.importance === "critical" ? "danger" : a.importance === "urgent" ? "warn" : "muted",
          deadlineText: dl.text,
          deadlineTone: dl.tone,
          progress: a.progress,
          lastAction: a.lastAction || undefined,
          extraChips: late ? [{ label: "تأخیر", tone: "late" as const }] : [],
        };
      }),
    [list, now, personById],
  );

  const activeDgName = dg ? personById(dg).name : "";

  return (
    <div>
      {/* فیلترهای سریع — چیپ‌های شاخص با شمارش واقعی */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {FILTERS.map((f) => (
          <KpiChip
            key={f.key}
            label={f.label}
            count={counts[f.key]}
            selected={filter === f.key}
            tone={f.key === "overdue" ? "late" : f.key === "soon" || f.key === "awaiting" ? "warn" : "muted"}
            onClick={() => setFilter((prev) => (prev === f.key ? "all" : f.key))}
          />
        ))}
      </div>

      {/* جستجو + فیلتر مسئول + مرتب‌سازی — هر سه واقعی */}
      <div className="pb-2">
        <SearchInput value={q} onChange={setQ} placeholder="جستجو: موضوع، شماره، شرح..." label="جستجو در تکالیف فعال" />
        <div className="mt-2 flex gap-2">
          <select
            value={dg}
            onChange={(e) => setDg(e.target.value)}
            aria-label="فیلتر مسئول اصلی"
            className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-2.5 py-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
          >
            <option value="">همهٔ مسئولان</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            aria-label="مرتب‌سازی"
            className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-2.5 py-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
          >
            <option value="deadline">مرتب‌سازی: مهلت</option>
            <option value="created">مرتب‌سازی: جدیدترین</option>
            <option value="priority">مرتب‌سازی: اولویت</option>
          </select>
        </div>
        {activeDgName && (
          <button
            type="button"
            onClick={() => setDg("")}
            className={"mt-2 flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold " + chipToneClass("primary")}
          >
            مسئول: {activeDgName} — حذف فیلتر ✕
          </button>
        )}
      </div>

      <ListToolbar view={view} onViewChange={setView} resultCount={list.length} />

      <AssignmentList
        rows={rows}
        view={view}
        onOpenDetail={onOpenDetail}
        emptyState={
          <div className="flex flex-col items-center gap-3 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">
              {filter === "awaiting" ? <Hourglass size={26} /> : <Inbox size={26} />}
            </span>
            <p className="text-[14px] font-bold text-csoft">
              {q.trim() ? "نتیجه‌ای برای این جستجو نیست" : "تکلیفی در این فیلتر نیست"}
            </p>
            <p className="text-[12.5px] text-cmuted">
              {q.trim() ? "عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید" : "با دکمهٔ «ثبت تکلیف» در هاب، دستور جدید ثبت کنید"}
            </p>
          </div>
        }
      />
    </div>
  );
}

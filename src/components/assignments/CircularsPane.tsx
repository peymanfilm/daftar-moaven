"use client";

// پنجرهٔ اختصاصی «ابلاغیه‌ها» — قالب مشترک صفحات اختصاصی تکالیف
// ساختار: سربرگ + چیپ‌های شاخص (کلیک = فیلتر) + جستجو/فیلتر + فهرست (کارت/جدول) + گزارش
// ابلاغیهٔ اطلاع‌رسانی (needsAction=false) هرگز تأخیردار محسوب نمی‌شود.
// رؤیت/رد ابلاغیهٔ خودم — تنها عمل مستقیم روی ردیف؛ بقیه در جزئیات.
// (ثابت‌ها/کمکی‌ها در CircularsMeta، ردیف‌ها و CSV در CircularsRows، گزارش‌ها در CircularsReports)

import { useCallback, useMemo, useState } from "react";
import { Megaphone, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup, usePeople } from "@/hooks/use-people";
import { type Assignment, type DocType } from "@/lib/types";
import { circularStatusOf, queryAssignments, type AssignmentQuery } from "@/lib/assignment-query";
import { dateToKey, diffDaysKeys } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { minutesToDeadline } from "@/lib/deadlines";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { readRf, readDg } from "@/lib/url-route";
import { AssignmentList, KpiChip, ListToolbar, SearchInput, type AssignmentRowSpec, ListEmptyState } from "./shared";
import { PERIODS, STATUS_FILTERS, inPeriod, type Period } from "./CircularsMeta";
import { buildCircularRows, exportCircularsCsv } from "./CircularsRows";
import { CircularAudienceReport, CircularSenderReport, CircularTrendReport } from "./CircularsReports";

export function CircularsPane({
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
  const acknowledgeCircular = useApp((s) => s.acknowledgeCircular);
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["assignments.create"]); // پان دبیرخانه — مجوزمحور
  const people = usePeople();
  const personById = usePersonLookup();
  const myPersonId = me?.id ?? "";
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = dateToKey(now);

  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "in_progress" | "completed">(() => {
    const rf = initialRf ?? readRf();
    return rf === "pending" || rf === "in_progress" || rf === "completed" ? rf : "all";
  });
  const [myFilter, setMyFilter] = useState<"all" | "mine" | "received">(() => {
    const rf = initialRf ?? readRf();
    // «my-ack» از هاب: ابلاغیه‌هایی که من مخاطبم و هنوز رؤیت نکرده‌ام
    return rf === "mine" ? "mine" : rf === "received" || rf === "my-ack" ? "received" : "all";
  });
  const [ackPendingOnly] = useState<boolean>(() => (initialRf ?? readRf()) === "my-ack");
  const [lateOnly, setLateOnly] = useState<boolean>(() => (initialRf ?? readRf()) === "late");
  const [dg, setDg] = useState<string>(() => initialDg ?? readDg() ?? "");
  const [view, setView] = useState<"cards" | "table">("cards");

  /** تأخیر = ابلاغیهٔ اقدام‌دار، خاتمه‌نیافته و مهلت‌گذشته. ابلاغیهٔ اطلاع‌رسانی هرگز تأخیردار نیست. */
  const isCircularLate = useCallback(
    (a: Assignment) =>
      a.circular?.needsAction !== false &&
      a.status !== "archived" &&
      !a.circular?.completionDateKey &&
      minutesToDeadline(a, now) < 0,
    [now],
  );

  // فهرست نهایی فیلترشده — مبنای همهٔ بخش‌های صفحه
  const list = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "memo" as const, includeArchived: true };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!a.circular) return false;
        if (lateOnly && !isCircularLate(a)) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (statusFilter !== "all" && circularStatusOf(a, now) !== statusFilter) return false;
        if (dg && !(a.mainDgIds ?? [a.mainDgId]).includes(dg)) return false;
        if (myFilter === "mine") {
          // کارتابل من — هر یک از مجریان چندگانه
          if (!(a.mainDgIds ?? [a.mainDgId]).includes(myPersonId)) return false;
        } else if (myFilter === "received") {
          if (!a.circular.recipients.some((r) => r.personId === myPersonId)) return false;
          // حالت drill-down «نیازمند رؤیت من»
          if (ackPendingOnly) {
            const mine = a.circular.recipients.find((r) => r.personId === myPersonId);
            if (!mine || mine.ackStatus !== "not_acknowledged") return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        // مرتب‌سازی پیش‌فرض: در انتظار رؤیت اول، سپس نزدیک‌ترین مهلت
        const ta = circularStatusOf(a, now) === "pending" ? 0 : 1;
        const tb = circularStatusOf(b, now) === "pending" ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return (
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + a.deadlineMin -
          (diffDaysKeys(b.deadlineDateKey, todayKey) * 1440 + b.deadlineMin)
        );
      });
  }, [assignments, q, period, statusFilter, myFilter, ackPendingOnly, lateOnly, dg, now, todayKey, myPersonId, isCircularLate]);

  // شاخص‌ها — بدون فیلتر وضعیت و فیلترهای من (کلیک چیپ فقط همان فیلتر را تغییر می‌دهد)
  const stats = useMemo(() => {
    const base: AssignmentQuery = { q: q || undefined, docType: "memo" as const, includeArchived: true };
    const rows = queryAssignments(assignments, base, now).filter(
      (a) => a.circular && inPeriod(a, period, todayKey) && (!dg || a.mainDgId === dg) && (!lateOnly || isCircularLate(a)),
    );
    const counts: Record<"pending" | "in_progress" | "completed", number> = { pending: 0, in_progress: 0, completed: 0 };
    for (const a of rows) counts[circularStatusOf(a, now)] += 1;
    return counts;
  }, [assignments, q, period, dg, lateOnly, now, todayKey, isCircularLate]);

  const lateCount = useMemo(
    () => assignments.filter((a) => a.docType === "memo" && isCircularLate(a)).length,
    [assignments, isCircularLate],
  );

  // ابلاغیه‌هایی که من مخاطبم و رؤیت نکرده‌ام — شمارش مستقل از فیلترهای جاری
  const myAckPendingCount = useMemo(
    () =>
      assignments.filter(
        (a) =>
          a.docType === "memo" &&
          a.status !== "archived" &&
          a.circular?.recipients.some((r) => r.personId === myPersonId && r.ackStatus === "not_acknowledged"),
      ).length,
    [assignments, myPersonId],
  );

  // گزارش اقدام مخاطبان — از فهرست فیلترشده
  const actionByPerson = useMemo(() => {
    const map = new Map<string, { id: string; name: string; total: number; done: number }>();
    for (const a of list) {
      for (const r of a.circular?.recipients ?? []) {
        if (r.isInternal === false) continue;
        const cur = map.get(r.personId) ?? {
          id: r.personId,
          name: people.find((p) => p.id === r.personId)?.name ?? r.name ?? r.personId,
          total: 0,
          done: 0,
        };
        cur.total += 1;
        if (r.actionStatus === "done") cur.done += 1;
        map.set(r.personId, cur);
      }
    }
    return [...map.values()].sort((x, y) => y.total - x.total);
  }, [list, people]);

  const bySender = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()].map(([id, count]) => ({ id, count })).sort((x, y) => y.count - x.count);
  }, [list]);

  const trend = useMemo(() => {
    const weeks: { label: string; regs: number; completed: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const endOffset = w * 7;
      const regs = list.filter((a) => {
        const d = diffDaysKeys(a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      const completed = list.filter((a) => {
        const st = circularStatusOf(a, now);
        if (st !== "completed") return false;
        const d = diffDaysKeys(a.circular?.completionDateKey ?? a.regDateKey, todayKey);
        return d <= endOffset && d > endOffset - 7;
      }).length;
      weeks.push({ label: w === 0 ? "این هفته" : `${toFa(w)} هفته پیش`, regs, completed });
    }
    return weeks;
  }, [list, now, todayKey]);

  const maxTrend = Math.max(1, ...trend.flatMap((t) => [t.regs, t.completed]));
  const maxSender = Math.max(1, ...bySender.map((b) => b.count));

  // خروجی CSV از فهرست فیلترشده
  const exportCsv = () => exportCircularsCsv(list, now, personById);

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setStatusFilter("all");
    setMyFilter("all");
    setLateOnly(false);
    setDg("");
  };
  const hasFilter = q.trim() || period !== "all" || statusFilter !== "all" || myFilter !== "all" || lateOnly || dg;

  const rows: AssignmentRowSpec[] = useMemo(
    () => buildCircularRows(list, now, personById, myPersonId, acknowledgeCircular, isCircularLate),
    [list, now, personById, myPersonId, acknowledgeCircular, isCircularLate],
  );

  return (
    <div>
      {/* سربرگ صفحه — توضیح یک‌خطی + عمل اصلی (فقط دفتر) */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <p className="text-[12.5px] leading-5 text-cmuted">
          ابلاغیه با ثبت رؤیت به تفکیک مخاطب؛ اقدام‌دارها مهلت اجرا دارند
        </p>
        {isOffice && onNewDoc && (
          <button
            type="button"
            onClick={() => onNewDoc("memo")}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cprimary px-3.5 text-[13px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={15} aria-hidden />
            ثبت ابلاغیه
          </button>
        )}
      </div>

      {/* ۱) شاخص‌ها — کلیک = فیلتر */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
        {STATUS_FILTERS.map((s) => (
          <KpiChip
            key={s.key}
            label={s.label}
            count={stats[s.key]}
            tone={s.tone}
            selected={statusFilter === s.key}
            onClick={() => setStatusFilter((p) => (p === s.key ? "all" : s.key))}
          />
        ))}
      </div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
        <KpiChip
          label="ابلاغیه‌های من (ارسال‌کننده)"
          count={list.filter((a) => (a.mainDgIds ?? [a.mainDgId]).includes(myPersonId)).length}
          tone="primary"
          selected={myFilter === "mine"}
          onClick={() => setMyFilter((p) => (p === "mine" ? "all" : "mine"))}
        />
        <KpiChip
          label="نیازمند رؤیت من"
          count={myAckPendingCount}
          tone="warn"
          selected={myFilter === "received" && ackPendingOnly}
          onClick={() => setMyFilter((p) => (p === "received" && ackPendingOnly ? "all" : "received"))}
        />
        <KpiChip
          label="دارای تأخیر"
          count={lateCount}
          tone="late"
          selected={lateOnly}
          onClick={() => setLateOnly((v) => !v)}
        />
      </div>

      {/* ۲) جستجو و فیلترها */}
      <div className="pb-2">
        <SearchInput value={q} onChange={setQ} placeholder="جستجو: موضوع، شماره، مرجع، مخاطب…" label="جستجو در ابلاغیه‌ها" />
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
          { key: "source", label: "مرجع", render: (r) => <span className="text-cmuted">{r.badge ?? "—"}</span> },
          { key: "acks", label: "رؤیت", render: (r) => <span className="num text-cmuted">{r.extraChips?.[0]?.label ?? "—"}</span> },
        ]}
        emptyState={
          <ListEmptyState
            icon={<Megaphone size={26} />}
            title={q.trim() ? "نتیجه‌ای برای این جستجو نیست" : "ابلاغیه‌ای ثبت نشده است"}
            hint={q.trim() ? "عبارت دیگری را امتحان کنید یا فیلترها را پاک کنید" : "با دکمهٔ «ثبت ابلاغیه» بالای صفحه، ابلاغیهٔ جدید ثبت کنید"}
          />
        }
      />

      {/* ۴) گزارش اختصاصی */}
      {actionByPerson.length > 0 && <CircularAudienceReport actionByPerson={actionByPerson} />}

      <CircularSenderReport bySender={bySender} maxSender={maxSender} personById={personById} onPick={setDg} />

      <CircularTrendReport trend={trend} maxTrend={maxTrend} />

      {/* راهنمای کوتاه */}
      <p className="mt-3 rounded-xl bg-cmuted/10 px-3 py-2 text-center text-[11.5px] leading-5 text-cmuted">
        جزئیات، مخاطبان و سوابق هر ابلاغیه با لمس ردیف باز می‌شود؛ رؤیت و رد ابلاغیهٔ خودتان مستقیم روی همین ردیف است.
      </p>
    </div>
  );
}

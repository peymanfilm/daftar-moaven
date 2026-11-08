"use client";

// پنجرهٔ اختصاصی «ابلاغیه‌ها» (مرحله ۷) — روی زیرساخت مشترک تکالیف استور-محور
// ساختار: خلاصه مدیریتی (شاخص‌ها) / جستجو و فیلتر / فهرست / ثبت و ویرایش (فرم مشترک) / جزئیات (اورلی مشترک) / گزارش اختصاصی
// همهٔ اعداد از دادهٔ واقعی استور محاسبه می‌شوند.
// طراحی تخت: بدون گرادیان و سایه — نمودارها به سبک AnalyticsPane.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileText, LayoutList, Table2, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { minutesToDeadline } from "@/lib/deadlines";
import { useMe, usePeople } from "@/hooks/use-people";

import {
  type Assignment,
  type CircularInfo,
  type CircularStatus,
  CIRCULAR_STATUS_LABEL,
  CIRCULAR_ACK_LABEL,
  DOC_TYPE_LABEL,
} from "@/lib/types";
import {
  queryAssignments,
  type AssignmentQuery,
  circularStatusOf,
  circularAckCounts,
  circularProgressFromRecipients,
} from "@/lib/assignment-query";
import { personById } from "@/lib/data";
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

const STATUS_FILTERS: { key: "pending" | "in_progress" | "completed" | "all"; label: string; color: string }[] = [
  { key: "pending", label: "در انتظار رؤیت", color: "var(--warn)" },
  { key: "in_progress", label: "در دسترسی", color: "var(--primary)" },
  { key: "completed", label: "تکمیل‌شده", color: "var(--success)" },
];

/** آیا تاریخ ثبت ابلاغیه در بازهٔ انتخابی است؟ */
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

export function CircularsPane({ onOpenDetail }: { onOpenDetail: (id: string) => void }) {
  const assignments = useApp((s) => s.assignments);
  const acknowledgeCircular = useApp((s) => s.acknowledgeCircular);
  // هویت واقعی کاربر جاری — پیش‌تر شناسهٔ هاردکد «dg» بود و فیلتر «ابلاغیه‌های من» هرگز کار نمی‌کرد
  const me = useMe();
  const people = usePeople();
  const myPersonId = me?.id ?? "";
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  const todayKey = dateToKey(now);

  // فیلترهای مشترک — فهرست، شاخص‌ها و گزارش‌ها همگی از همین پرس‌وجو تغذیه می‌شوند
  const [q, setQ] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [statusFilter, setStatusFilter] = useState<CircularStatus | "all">("all");
  const [myFilter, setMyFilter] = useState<"all" | "mine" | "received">("all");
  const [view, setView] = useState<"cards" | "table">("cards");
  // «دارای تأخیر» فقط برای ابلاغیهٔ اقدام‌دار و باز معنا دارد
  const [lateOnly, setLateOnly] = useState(false);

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
    const base: AssignmentQuery = {
      q: q || undefined,
      docType: "memo" as const,
      includeArchived: true,
    };
    return queryAssignments(assignments, base, now)
      .filter((a) => {
        if (!a.circular) return false;
        if (lateOnly && !isCircularLate(a)) return false;
        if (!inPeriod(a, period, todayKey)) return false;
        if (statusFilter !== "all" && circularStatusOf(a, now) !== statusFilter) return false;
        // فیلتر مخاطبین
        if (myFilter === "mine") {
          // فقط ابلاغیه‌هایی که من ارسال کرده‌ام (منพาะ مسئول اصلی)
          if (a.mainDgId !== myPersonId) return false;
        } else if (myFilter === "received") {
          // فقط ابلاغیه‌هایی که من یکی از مخاطبانم
          if (!a.circular.recipients.some((r) => r.personId === myPersonId)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // مرتب‌سازی پیش‌فرض: تاخیردارها اول، سپس نزدیک‌ترین مهلت
        const ta = circularStatusOf(a, now) === "pending" ? 0 : 1;
        const tb = circularStatusOf(b, now) === "pending" ? 0 : 1;
        if (ta !== tb) return ta - tb;
        return (
          diffDaysKeys(a.deadlineDateKey, todayKey) * 1440 + a.deadlineMin -
          (diffDaysKeys(b.deadlineDateKey, todayKey) * 1440 + b.deadlineMin)
        );
      });
  }, [assignments, q, period, statusFilter, myFilter, now, todayKey, myPersonId, lateOnly, isCircularLate]);

  // شاخص‌ها روی فهرستِ فیلترشدهٔ مشترک
  const stats = useMemo(() => {
    const rows = list;
    const counts: Record<CircularStatus, number> = { pending: 0, in_progress: 0, completed: 0 };
    for (const a of rows) counts[circularStatusOf(a, now)] += 1;
    return counts;
  }, [list, now]);

  // شاخص‌های خاص: نیازمند اقدام (در انتظار رؤیت)، رؤیت‌شده، تکمیل‌شده
  const needActionCount = useMemo(() => {
    return list.filter((a) => {
      return !a.circular || !a.circular.recipients.some((r) =>
        r.ackStatus === "acknowledged" || r.ackStatus === "declined",
      );
    }).length;
  }, [list]);

  const myAcknowledgedCount = useMemo(() => {
    return list.filter((a) => {
      if (!a.circular || myFilter === "mine") return false;
      return a.circular.recipients.some((r) => r.personId === myPersonId && r.ackStatus === "not_acknowledged");
    }).length;
  }, [list, myPersonId, myFilter]);

  const myReceivedCount = useMemo(() => {
    return list.filter((a) => {
      if (myFilter !== "received") return false;
      return a.circular?.recipients.some((r) => r.personId === myPersonId);
    }).length;
  }, [list, myPersonId, myFilter]);  // گزارش اقدام مخاطبان — شمارش به تفکیک هر مخاطب در همین فهرست فیلترشده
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

  // ---------- گزارش‌ها (از همان فهرست فیلترشده) ----------
  // ۱) توزیع ابلاغیه‌ها بر اساس مسئول ارسال
  const bySender = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of list) map.set(a.mainDgId, (map.get(a.mainDgId) ?? 0) + 1);
    return [...map.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((x, y) => y.count - x.count);
  }, [list]);

  // ۲) روند ثبت و تکمیل — ۶ هفتهٔ اخیر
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

  // خروجی جدولی CSV از فهرست فیلترشده
  const exportCsv = () => {
    const header = [
      "شماره",
      "موضوع",
      "مسئول ارسال",
      "تاریخ ابلاغ",
      "مرجع صادرکننده",
      "تعداد مخاطبان",
      "رؤیت‌شده",
      "رد‌شده",
      "در انتظار",
      "وضعیت کلی",
      "مهلت اقدام",
      "وضعیت مهلت",
      "تاریخ تکمیل",
      "결과",
    ];
    const rows = list.map((a) => {
      const st = circularStatusOf(a, now);
      const counts = circularAckCounts(a);
      return [
        a.letterNo,
        a.title,
        personById(a.mainDgId).name,
        fmtJDate(a.circular?.publishDateKey ?? a.regDateKey),
        a.circular?.source ?? "—",
        String(counts.total),
        String(counts.acknowledged),
        String(counts.declined),
        String(counts.total - counts.acknowledged - counts.declined),
        CIRCULAR_STATUS_LABEL[st],
        fmtJDate(a.deadlineDateKey),
        deadlineInfo(a, now).text,
        a.circular?.completionDateKey ? fmtJDate(a.circular.completionDateKey) : "",
        a.circular?.result ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, "'")}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "kar-saz-ablagieh.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast.success("خروجی CSV از فهرست فیلترشده دانلود شد");
  };

  const clearFilters = () => {
    setQ("");
    setPeriod("all");
    setStatusFilter("all");
    setMyFilter("all");
  };

  // آیا کاربر به دسترسی به این ابلاغیه دارد
  const canAcknowledge = (a: Assignment, personId: string): boolean => {
    if (!a.circular) return false;
    const recipient = a.circular.recipients.find((r) => r.personId === personId);
    return !!(recipient && recipient.ackStatus === "not_acknowledged");
  };

  return (
    <div>
      {/* ---------- ۱) شاخص‌های مهم ---------- */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        {STATUS_FILTERS.map((s) => {
          const sel = statusFilter === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setStatusFilter((prev) => (prev === s.key ? "all" : s.key))}
              aria-pressed={sel}
              className={
                "rounded-2xl border p-3 text-right transition-all active:scale-[0.97] " +
                (sel ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/50")
              }
            >
              <span className="block text-[12.5px] font-bold text-cmuted">{s.label}</span>
              <span className="num mt-0.5 block text-[23px] font-extrabold leading-none" style={{ color: s.color }}>
                {toFa(stats[s.key === "all" ? "pending" : s.key])}
              </span>
            </button>
          );
        })}
      </div>

      {/* شاخص‌های خاص کاربر */}
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => setMyFilter((prev) => (prev === "mine" ? "all" : "mine"))}
          aria-pressed={myFilter === "mine"}
          className={
            "flex-1 rounded-2xl border p-2.5 text-right transition-all active:scale-[0.97] " +
            (myFilter === "mine" ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/50")
          }
        >
          <span className="block text-[12px] font-bold text-cmuted">ابلاغیه‌های من</span>
          <span className="num mt-0.5 block text-[19px] font-extrabold leading-none text-cprimary">
            {toFa(list.filter((a) => a.mainDgId === myPersonId).length)}
          </span>
        </button>
        <button
          onClick={() => setMyFilter((prev) => (prev === "received" ? "all" : "received"))}
          aria-pressed={myFilter === "received"}
          className={
            "flex-1 rounded-2xl border p-2.5 text-right transition-all active:scale-[0.97] " +
            (myFilter === "received" ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard2 hover:border-cprimary/50")
          }
        >
          <span className="block text-[12px] font-bold text-cmuted">دریافتی نیازمند اقدام</span>
          <span className="num mt-0.5 block text-[19px] font-extrabold leading-none text-cwarn">
            {toFa(needActionCount)}
          </span>
        </button>

        <button
          onClick={() => setLateOnly((v) => !v)}
          aria-pressed={lateOnly}
          className={
            "flex-1 rounded-2xl border p-2.5 text-right transition-all active:scale-[0.97] " +
            (lateOnly ? "border-cdanger bg-cdanger/10" : "border-cborder bg-ccard2 hover:border-cdanger/40")
          }
        >
          <span className="block text-[12px] font-bold text-cmuted">دارای تأخیر</span>
          <span className="num mt-0.5 block text-[19px] font-extrabold leading-none text-cdanger">
            {toFa(assignments.filter((a) => a.docType === "memo" && isCircularLate(a)).length)}
          </span>
        </button>
      </div>

      {/* گزارش اقدام مخاطبان — از همان فهرست فیلترشده */}
      {actionByPerson.length > 0 && (
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
          <h3 className="text-[14.5px] font-extrabold">گزارش اقدام مخاطبان</h3>
          <p className="mt-0.5 text-[11.5px] text-cmuted">در همین فهرست فیلترشده — مبنا: هر مخاطب در هر ابلاغیه</p>
          <div className="mt-2 space-y-1.5">
            {actionByPerson.slice(0, 8).map((row) => (
              <div key={row.id} className="flex items-center gap-2">
                <span className="w-28 shrink-0 truncate text-[12.5px] font-bold text-ctext">{row.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <div className="h-full rounded-full bg-csuccess" style={{ width: `${(row.done / row.total) * 100}%` }} />
                </div>
                <span className="num w-16 shrink-0 text-left text-[12px] font-bold text-cmuted">
                  {toFa(row.done)}/{toFa(row.total)} اقدام
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---------- ۲) جستجو و فیلترها ---------- */}
      <div className="mt-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] outline-none placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="جستجو: موضوع، شماره، مرجع، مخاطب..."
          aria-label="جستجو در ابلاغیه‌ها"
        />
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

      {/* ---------- ۳) فهرست ابلاغیه‌ها ---------- */}
      {view === "cards" ? (
        list.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-2 pt-1">                {list.map((a) => {
              const st = circularStatusOf(a, now);
              const counts = circularAckCounts(a);
              const circular = a.circular;
              if (!circular) return null;
              const progress = circularProgressFromRecipients(circular.recipients);
              const myRecipient = circular.recipients.find((r) => r.personId === myPersonId);
              const dl = deadlineInfo(a, now);              const isreceived = !!(myRecipient && myRecipient.ackStatus === "not_acknowledged");
              return (
                <button
                  key={a.id}
                  onClick={() => onOpenDetail(a.id)}
                  className={"relative block w-full overflow-hidden rounded-2xl border border-cborder bg-ccard2 p-3.5 pl-4 text-right transition-transform active:scale-[0.985]" + (isreceived ? " border-cdanger" : "")}
                >
                  <span
                    className="absolute inset-y-0 right-0 w-1"
                    style={{
                      background:
                        st === "completed" ? "var(--success)" : st === "in_progress" ? "var(--primary)" : "var(--warn)",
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
                    ارسال: {personById(a.mainDgId).name} · تاریخ ابلاغ: {fmtJDate(a.circular?.publishDateKey ?? a.regDateKey)}
                    · مرجع: {a.circular?.source ?? "—"}
                  </p>
                  {/* کارت‌های مخاطبان */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {a.circular?.recipients.slice(0, 5).map((r, idx) => {
                      const p = personById(r.personId);
                      const label = CIRCULAR_ACK_LABEL[r.ackStatus];
                      const color = r.ackStatus === "acknowledged" ? "text-emerald-500" : r.ackStatus === "declined" ? "text-red-500" : "text-amber-500";
                      const isMy = r.personId === myPersonId;
                      return (
                        <div
                          key={idx}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${color} ${isMy ? "ring-2 ring-cprimary/50" : ""}`}
                          title={`${p.name} - ${label}`}
                        >
                          <CheckCircle size={10} aria-hidden />
                          {p.name}
                        </div>
                      );
                    })}
                    {circular?.recipients?.length && circular.recipients.length > 5 && (
                      <span className="num rounded-full bg-ccard px-2 py-0.5 text-[11px] font-bold text-cmuted">
                        +{toFa(circular.recipients.length - 5)}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className={"num rounded-full px-2 py-0.5 text-[12px] font-bold " + deadlineChipClass(dl.tone)}>
                      {dl.text}
                    </span>
                    <span className="num rounded-full px-2 py-0.5 text-[12px] font-bold bg-cprimary-soft text-cprimary">
                      {toFa(progress ?? 0)}٪ · {counts.acknowledged}/{counts.total} رؤیت
                    </span>
                  </div>
                  {/* دکمه رؤیت برای کاربر */}
                  {isreceived && (
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          acknowledgeCircular(a.id, myPersonId, "رؤیت شد - بررسی و اجرای 날까지");
                          toast.success("ابلاغیه رؤیت شد");
                        }}
                        className="flex-1 rounded-xl bg-emerald-600 py-2 text-[13px] font-extrabold text-white transition-transform active:scale-[0.97]"
                      >
                        رؤیت و تایید
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          acknowledgeCircular(a.id, myPersonId, "رد شد - نیاز به توضیح بیشتر");
                          toast.info("ابلاغیه رد شد");
                        }}
                        className="rounded-xl border border-red-600/60 px-4 py-2 text-[13px] font-extrabold text-red-500 transition-transform active:scale-[0.97]"
                      >
                        رد
                      </button>
                    </div>
                  )}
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
                <th className="px-2 py-2 font-bold">مسئول</th>
                <th className="px-2 py-2 font-bold">مرجع</th>
                <th className="px-2 py-2 font-bold">مخاطبان</th>
                <th className="px-2 py-2 font-bold">وضعیت رؤیت</th>
                <th className="px-2 py-2 font-bold">مهلت</th>
                <th className="px-2 py-2 font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const st = circularStatusOf(a, now);
                const counts = circularAckCounts(a);
                const dl = deadlineInfo(a, now);
                return (
                  <tr
                    key={a.id}
                    onClick={() => onOpenDetail(a.id)}
                    className="cursor-pointer border-b border-cborder/50 last:border-b-0 transition-colors hover:bg-ccard"
                  >
                    <td className="num px-2 py-2 whitespace-nowrap font-bold">{a.letterNo}</td>
                    <td className="px-2 py-2 font-semibold">{a.title}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{personById(a.mainDgId).name}</td>
                    <td className="px-2 py-2 whitespace-nowrap">{a.circular?.source ?? "—"}</td>
                    <td className="num px-2 py-2 whitespace-nowrap">{counts.total}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="rounded-full bg-emerald-600/10 px-2 py-0.5 text-[11px] font-bold text-emerald-500">
                        {toFa(counts.acknowledged)}
                      </span>
                      <span className="text-[11px] text-cmuted mx-1">/</span>
                      <span className="rounded-full bg-amber-600/10 px-2 py-0.5 text-[11px] font-bold text-amber-500">
                        {toFa(counts.declined)}
                      </span>
                      <span className="text-[11px] text-cmuted mx-1">/</span>
                      <span className="rounded-full bg-red-600/10 px-2 py-0.5 text-[11px] font-bold text-red-600">
                        {toFa(counts.total - counts.acknowledged - counts.declined)}
                      </span>
                    </td>
                    <td className="num px-2 py-2 whitespace-nowrap">{dl.text}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span
                        className={
                          "rounded-full px-2 py-0.5 text-[11.5px] font-bold " +
                          (st === "completed" ? "bg-emerald-600/10 text-emerald-500" : st === "in_progress" ? "bg-cprimary-soft text-cprimary" : "bg-cwarn/10 text-cwarn")
                        }
                      >
                        {CIRCULAR_STATUS_LABEL[st]}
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
        <h3 className="text-[14.5px] font-extrabold">توزیع ابلاغیه‌ها بر اساس مسئول ارسال</h3>
        {bySender.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-cmuted">داده‌ای برای نمایش نیست</p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {bySender.slice(0, 6).map((row) => (
              <div key={row.id} className="flex items-center gap-2">
                <Avatar name={personById(row.id).name} color={personById(row.id).color} src={personById(row.id).photo} size={20} />
                <span className="w-24 shrink-0 truncate text-[12.5px] font-bold text-ctext">{personById(row.id).name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-cmuted/15">
                  <div className="h-full rounded-full bg-cprimary" style={{ width: `${(row.count / maxSender) * 100}%` }} />
                </div>
                <span className="num w-5 shrink-0 text-left text-[12px] font-bold text-cmuted">{toFa(row.count)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14.5px] font-extrabold">روند ثبت و تکمیل ابلاغیه‌ها — ۶ هفته اخیر</h3>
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
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-blue-600" /> ثبت ابلاغیه</span>
          <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-emerald-600" /> تکمیل (بررسی)</span>
        </div>
      </section>

      <p className="mt-3 text-center text-[12px] text-cmuted">
        ثبت ابلاغیه جدید با دکمه (+) پایین صفحه انجام می‌شود؛ رؤیت و پیگیری با لمس هر ردیف افزوده می‌شود.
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
      <p className="text-[14px] font-bold text-csoft">{table ? "ردیفی در جدول نیست" : "ابلاغیه‌ای ثبت نشده است"}</p>
      <p className="text-[12.5px] leading-4 text-cmuted">
        برای ثبت ابلاغیه، از دکمه (+) پایین صفحه استفاده کنید و نوع «ابلاغیه» را انتخاب نمایید.
      </p>
    </div>
  );
}

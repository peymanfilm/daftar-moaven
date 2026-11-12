"use client";

// پنل «تحلیل» — گزارش مدیریتی تکالیف (بازنویسی صادقانه)
//
// اصول این گزارش:
//  • همهٔ اعداد از رکوردهای واقعی استور و کتابخانهٔ src/lib/assignment-metrics.ts
//    (منبع واحد حقیقت) محاسبه می‌شوند — هیچ عدد ساختگی وجود ندارد.
//  • «پاسخ‌دادن ≠ تکمیل» — پاسخ مکاتبه و خاتمهٔ تکلیف دو شاخص جدایند.
//  • هر درصد با پایهٔ صریح نمایش داده می‌شود؛ نبودِ دادهٔ کافی یعنی
//    «دادهٔ کافی نیست»، نه صفر.
//  • هر کارت با drill-down واقعی (buildUrl/pushUrl) به فهرست فیلترشده می‌رود.
//  • «اکنون» با useNow تازه می‌شود (قبلاً در mount منجمد بود و چیپ‌ها کهنه می‌شدند).
// طراحی تخت: بدون گرادیان و سایه — فقط توکن‌های تم.

import { useMemo, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import {
  docTypeMetrics,
  dgResponsiveness,
  isOpen,
  isLate,
  reportMetrics,
} from "@/lib/assignment-metrics";
import { corrReplyStateOf } from "@/lib/assignment-query";
import { buildUrl, pushUrl } from "@/lib/url-route";
import { toFa } from "@/lib/format";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import type { DocType } from "@/lib/types";

const DOC_TYPES: { key: DocType; label: string }[] = [
  { key: "note", label: "مکاتبات" },
  { key: "council", label: "مصوبات" },
  { key: "memo", label: "ابلاغیه‌ها" },
  { key: "verbal", label: "دستورات شفاهی" },
];

/** عدد اعشاری با ممیز فارسی: 3.5 → «۳٫۵» */
function faDec(x: number): string {
  return toFa(x.toFixed(1)).replace(".", "٫");
}

/** کارت KPI — با onClick دکمهٔ ناوبری است، بدون آن عدد ساده (غیرقابل کلیک) */
function KpiCard({
  label,
  count,
  countClass,
  sub,
  onClick,
  ariaLabel,
}: {
  label: string;
  count: number;
  countClass?: string;
  sub?: ReactNode;
  onClick?: () => void;
  ariaLabel: string;
}) {
  const cls =
    "flex min-h-[96px] flex-col items-start justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 p-3.5 text-right";
  const body = (
    <>
      <span className={"num text-[30px] font-extrabold leading-none " + (countClass ?? "text-ctext")}>
        {toFa(count)}
      </span>
      <span className="text-[12px] font-bold leading-4 text-cmuted">{label}</span>
      {sub}
    </>
  );
  if (!onClick) {
    return (
      <div className={cls} role="group" aria-label={ariaLabel}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cls + " transition-colors hover:border-cprimary/40"}
    >
      {body}
    </button>
  );
}

export function AnalyticsPane() {
  const assignments = useApp((s) => s.assignments);
  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["assignments.create"]); // پان دبیرخانه — مجوزمحور
  const personById = usePersonLookup();

  // ساعت زنده — شاخص‌ها و چیپ‌های مهلت هر ۳۰ ثانیه تازه می‌شوند
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const todayKey = dateToKey(now);

  // شاخص‌های اصلی گزارش — از منبع واحد حقیقت (assignment-metrics)
  const m = useMemo(() => reportMetrics(assignments, now), [assignments, now]);
  const dgRows = useMemo(() => dgResponsiveness(assignments, now), [assignments, now]);
  const docStats = useMemo(
    () => DOC_TYPES.map((t) => ({ ...t, mt: docTypeMetrics(assignments, now, t.key) })),
    [assignments, now],
  );

  // تأخیرِ اقلام باز — شاخصی جدا از تأخیرِ ثبت‌شدهٔ خاتمه‌یافته‌ها
  const openLate = useMemo(
    () => assignments.filter((a) => isOpen(a, now) && isLate(a, now)).length,
    [assignments, now],
  );

  // تفکیک بی‌پاسخ مکاتبات — دقیقاً با همان قاعدهٔ فهرست مکاتبات (corrReplyStateOf)
  const corr = useMemo(() => {
    let awaiting = 0;
    let late = 0;
    for (const a of assignments) {
      if (a.docType !== "note") continue;
      const st = corrReplyStateOf(a, now);
      if (st === "awaiting") awaiting += 1;
      else if (st === "late") late += 1;
    }
    return { awaiting, late };
  }, [assignments, now]);

  // میانگین تأخیرِ ثبت‌شدهٔ خاتمه‌یافته‌ها — فقط مقادیر مثبت (منفی = تعجیل، تأخیر نیست)
  const closedDelay = useMemo(() => {
    const vals: number[] = [];
    for (const a of assignments) {
      if (a.status === "archived" && typeof a.delayDays === "number" && a.delayDays > 0) {
        vals.push(a.delayDays);
      }
    }
    const base = vals.length;
    const avg = base > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / base) * 10) / 10 : null;
    return { base, avg };
  }, [assignments]);

  // روند ۸ هفتهٔ اخیر — ثبت‌شده (regDateKey) و خاتمه‌یافته (closedDateKey) در پنجره‌های ۷ روزه
  const trend = useMemo(() => {
    const weeks: { label: string; created: number; closed: number }[] = [];
    for (let i = 7; i >= 0; i -= 1) {
      const startKey = addDaysKey(todayKey, -(7 * i + 6));
      weeks.push({ label: fmtJDate(startKey, { withYear: false }), created: 0, closed: 0 });
    }
    for (const a of assignments) {
      const regAgo = diffDaysKeys(todayKey, a.regDateKey);
      if (regAgo >= 0 && regAgo < 56) weeks[7 - Math.floor(regAgo / 7)].created += 1;
      if (a.closedDateKey) {
        const closedAgo = diffDaysKeys(todayKey, a.closedDateKey);
        if (closedAgo >= 0 && closedAgo < 56) weeks[7 - Math.floor(closedAgo / 7)].closed += 1;
      }
    }
    return weeks;
  }, [assignments, todayKey]);

  const maxBar = Math.max(1, ...trend.map((w) => Math.max(w.created, w.closed)));
  const onTimePct =
    m.onTimeBase > 0 && m.onTimeCompleted != null
      ? Math.round((m.onTimeCompleted / m.onTimeBase) * 100)
      : null;
  const latePctOfOpen = m.open > 0 ? Math.round((m.late / m.open) * 100) : null;

  // drill-down — نگاشت هر شاخص به فهرست فیلترشدهٔ همان شاخص
  const goActive = () => pushUrl(buildUrl("assignments", null, { view: "active" }));
  const goOverdue = () => pushUrl(buildUrl("assignments", null, { view: "active", rf: "overdue" }));
  const goSoon = () => pushUrl(buildUrl("assignments", null, { view: "active", rf: "soon" }));
  const goApprovals = () => pushUrl(buildUrl("assignments", null, { view: "approvals" }));
  const goDg = (id: string) => pushUrl(buildUrl("assignments", null, { view: "active", dg: id }));
  const goNote = (rf: string) => pushUrl(buildUrl("assignments", "note", { rf }));
  const goCat = (cat: DocType) => pushUrl(buildUrl("assignments", cat));

  return (
    <div className="space-y-3 pt-1">
      {/* خط سرآیند — مبنای گزارش */}
      <p className="rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 text-[12px] leading-6 text-cmuted">
        مبنای گزارش: <span className="num font-bold text-csoft">{toFa(m.total)}</span> رکورد واقعی ثبت‌شده — همهٔ
        اعداد از همین داده محاسبه می‌شود؛ پاسخ‌دادن ≠ تکمیل.
      </p>

      {/* ردیف KPI — هر کارت به فهرست فیلترشدهٔ همان شاخص می‌رود */}
      <div className="grid grid-cols-2 gap-2.5">
        <KpiCard
          label="باز"
          count={m.open}
          onClick={goActive}
          ariaLabel={`باز: ${toFa(m.open)} — نمایش کارتابل فعال`}
        />
        <KpiCard
          label="دارای تأخیر"
          count={m.late}
          countClass={m.late > 0 ? "text-cdanger" : "text-ctext"}
          sub={
            latePctOfOpen != null ? (
              <span className="num text-[11px] font-bold text-cdanger">{toFa(latePctOfOpen)}٪ از باز</span>
            ) : undefined
          }
          onClick={goOverdue}
          ariaLabel={`دارای تأخیر: ${toFa(m.late)} — نمایش فهرست تأخیردارها`}
        />
        <KpiCard
          label="نزدیک به مهلت (۷۲ ساعت)"
          count={m.dueSoon}
          countClass={m.dueSoon > 0 ? "text-cwarn" : "text-ctext"}
          onClick={goSoon}
          ariaLabel={`نزدیک به مهلت: ${toFa(m.dueSoon)} — نمایش فهرست نزدیک به مهلت`}
        />
        <KpiCard
          label="در انتظار تصمیم"
          count={m.awaitingDecision}
          countClass={m.awaitingDecision > 0 ? "text-cwarn" : "text-ctext"}
          sub={
            !isOffice ? (
              <span className="text-[10.5px] leading-4 text-cmuted">نمای «تاییدات» فقط برای دفتر/رئیس</span>
            ) : undefined
          }
          onClick={isOffice ? goApprovals : undefined}
          ariaLabel={
            isOffice
              ? `در انتظار تصمیم: ${toFa(m.awaitingDecision)} — نمایش تاییدات`
              : `در انتظار تصمیم: ${toFa(m.awaitingDecision)}`
          }
        />
      </div>

      {/* کیفیت تکمیل — با پایهٔ صریح و محدودیت صادقانه */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">کیفیت تکمیل</h3>

        {/* نرخ تکمیل در موعد — مبنای محاسبه: خاتمه‌یافته‌های دارای تاریخ خاتمه */}
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12.5px] font-bold text-csoft">نرخ تکمیل در موعد</span>
            {onTimePct != null ? (
              <span className="num text-[24px] font-extrabold leading-none text-ctext">٪{toFa(onTimePct)}</span>
            ) : (
              <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
            )}
          </div>
          {onTimePct != null && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-cmuted/20">
              <div
                className="h-full rounded-full bg-cprimary"
                style={{ width: `${Math.min(100, Math.max(0, onTimePct))}%` }}
              />
            </div>
          )}
          <p className="num mt-1.5 text-[11px] text-cmuted">
            از {toFa(m.onTimeBase)} خاتمه‌یافته با تاریخ خاتمه
            {m.onTimeCompleted != null ? ` (${toFa(m.onTimeCompleted)} مورد در موعد)` : ""}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-cmuted">
            محدودیت: مقایسه بر پایهٔ مهلت نهایی انجام می‌شود؛ تاریخچهٔ تغییر مهلت (تمدید) نگهداری نمی‌شود.
          </p>
        </div>

        {/* میانگین تأخیر ثبت‌شدهٔ خاتمه‌یافته‌ها */}
        <div className="mt-3 border-t border-cborder/60 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12.5px] font-bold text-csoft">میانگین تأخیر خاتمه‌یافته‌ها</span>
            {closedDelay.avg != null ? (
              <span className="num text-[20px] font-extrabold leading-none text-ctext">
                {faDec(closedDelay.avg)} روز
              </span>
            ) : (
              <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
            )}
          </div>
          <p className="num mt-1 text-[11px] text-cmuted">از {toFa(closedDelay.base)} رکورد دارای ثبت تأخیر</p>
        </div>

        {/* شاخص جدای «اقلام باز» — با یادآوری تفاوتش با تأخیرِ خاتمه‌یافته‌ها */}
        <div className="mt-3 border-t border-cborder/60 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12.5px] font-bold text-csoft">تأخیرِ اقلام باز</span>
            <span
              className={
                "num text-[20px] font-extrabold leading-none " + (openLate > 0 ? "text-cdanger" : "text-ctext")
              }
            >
              {toFa(openLate)}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-cmuted">
            شاخصی جدا از تأخیرِ خاتمه‌یافته‌ها — وضعیت جاری اقلام باز است، نه سابقهٔ خاتمه‌ها.
          </p>
        </div>
      </section>

      {/* پاسخ‌گویی مکاتبات — پاسخ‌دادن با خاتمهٔ تکلیف یکی نیست */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">پاسخ‌گویی مکاتبات</h3>

        {/* بی‌پاسخ = نیازمند پاسخِ بدون پاسخ ثبت‌شده (در انتظار + تأخیر) */}
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-bold text-csoft">بی‌پاسخ (نیازمند پاسخ، بدون پاسخ)</span>
          <span
            className={
              "num text-[24px] font-extrabold leading-none " + (m.corrNoReply > 0 ? "text-cdanger" : "text-ctext")
            }
          >
            {toFa(m.corrNoReply)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => goNote("awaiting")}
            aria-label={`در انتظار پاسخ در موعد: ${toFa(corr.awaiting)} — نمایش در فهرست مکاتبات`}
            className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-cborder bg-ccard2 px-3 py-1.5 text-[12px] font-bold text-ctext transition-colors hover:border-cprimary/40"
          >
            در انتظار (در موعد)
            <span className="num text-cwarn">{toFa(corr.awaiting)}</span>
          </button>
          <button
            type="button"
            onClick={() => goNote("late")}
            aria-label={`تأخیر در پاسخ: ${toFa(corr.late)} — نمایش در فهرست مکاتبات`}
            className="flex min-h-[36px] items-center gap-1.5 rounded-full border border-cdanger/30 bg-cdanger/10 px-3 py-1.5 text-[12px] font-bold text-cdanger transition-colors hover:border-cdanger/50"
          >
            تأخیر در پاسخ
            <span className="num">{toFa(corr.late)}</span>
          </button>
        </div>

        {/* میانگین روز تا اولین پاسخ — فقط پاسخ‌های ثبت‌شده وارد میانگین می‌شوند */}
        <div className="mt-3 border-t border-cborder/60 pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[12.5px] font-bold text-csoft">میانگین روز تا اولین پاسخ</span>
            {m.avgDaysToFirstReply != null ? (
              <span className="num text-[20px] font-extrabold leading-none text-ctext">
                {faDec(m.avgDaysToFirstReply)} روز
              </span>
            ) : (
              <span className="text-[12.5px] font-bold text-cmuted">دادهٔ کافی نیست</span>
            )}
          </div>
          <p className="num mt-1 text-[11px] leading-5 text-cmuted">
            از {toFa(m.replyBase)} پاسخ ثبت‌شده
            {m.replyBase === 0 ? " — پاسخ ثبت‌نشده وارد میانگین نمی‌شود" : ""}
          </p>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-cmuted">
          فقط مکاتبات نیازمند پاسخ شمرده می‌شوند؛ مکاتبهٔ بی‌نیاز از پاسخ تأخیردار نیست.
        </p>
      </section>

      {/* وضعیت مدیرکل‌ها — درصد با پایهٔ «باز»؛ ردیف‌ها به کارتابل فعالِ همان مدیرکل می‌روند */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <h3 className="text-[14px] font-extrabold">وضعیت مدیرکل‌ها</h3>
        {dgRows.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] text-cmuted">
            هنوز تکلیفی ثبت و ارجاع نشده است؛ این جدول با نخستین ارجاع ساخته می‌شود.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_48px_40px_40px_60px] gap-1 px-1 pb-1.5 text-[10.5px] font-bold leading-4 text-cmuted">
              <span>مدیرکل</span>
              <span className="text-center">ارجاع‌شده</span>
              <span className="text-center">باز</span>
              <span className="text-center">تأخیر</span>
              <span className="text-center">٪ از باز</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-cborder">
              {dgRows.map((row, i) => {
                const p = personById(row.id);
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => goDg(row.id)}
                    aria-label={`تکالیف ${p.name} — ارجاع‌شده: ${toFa(row.total)}، باز: ${toFa(row.open)}، تأخیر: ${toFa(row.late)} — نمایش کارتابل فعال این مدیرکل`}
                    className={
                      "grid min-h-[44px] w-full grid-cols-[minmax(0,1fr)_48px_40px_40px_60px] items-center gap-1 px-2.5 py-1.5 text-right transition-colors hover:bg-ccard " +
                      (i > 0 ? "border-t border-cborder/60" : "")
                    }
                  >
                    <span className="truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                    <span className="num text-center text-[12.5px] text-cmuted">{toFa(row.total)}</span>
                    <span className="num text-center text-[12.5px] text-ctext">{toFa(row.open)}</span>
                    <span
                      className={
                        "num text-center text-[12.5px] font-bold " + (row.late > 0 ? "text-cdanger" : "text-cmuted")
                      }
                    >
                      {toFa(row.late)}
                    </span>
                    <span className="num text-center text-[12.5px] font-bold text-ctext">
                      {row.latePct != null ? `٪${toFa(row.latePct)}` : "—"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-cmuted">
              درصدها با پایهٔ «باز» محاسبه می‌شوند؛ کنار درصد، تعداد ملاک است.
            </p>
          </>
        )}
      </section>

      {/* روند ۸ هفتهٔ اخیر — ثبت‌شده در برابر خاتمه‌یافته (بدون دادهٔ ساختگی) */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-extrabold">روند ۸ هفتهٔ اخیر</h3>
          <div className="flex shrink-0 items-center gap-3 text-[11px] font-bold text-cmuted">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-cprimary" aria-hidden />
              ثبت‌شده
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-csuccess" aria-hidden />
              خاتمه‌یافته
            </span>
          </div>
        </div>
        <div className="mt-3 flex items-end gap-1.5">
          {trend.map((w, i) => {
            const cPct = (w.created / maxBar) * 100;
            const kPct = (w.closed / maxBar) * 100;
            return (
              <div key={`w${i}`} className="flex min-w-0 flex-1 flex-col items-center">
                <div
                  className="flex items-end gap-[3px]"
                  role="img"
                  aria-label={`هفتهٔ ${w.label}: ثبت‌شده ${toFa(w.created)}، خاتمه‌یافته ${toFa(w.closed)}`}
                >
                  <div className="flex flex-col items-center">
                    <span className="num h-3.5 text-[9px] font-bold leading-[14px] text-ctext">
                      {toFa(w.created)}
                    </span>
                    <div className="flex h-24 w-2.5 items-end">
                      <div
                        className="w-full rounded-t bg-cprimary"
                        style={{ height: `${w.created > 0 ? Math.max(6, cPct) : 2}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="num h-3.5 text-[9px] font-bold leading-[14px] text-ctext">
                      {toFa(w.closed)}
                    </span>
                    <div className="flex h-24 w-2.5 items-end">
                      <div
                        className="w-full rounded-t bg-csuccess"
                        style={{ height: `${w.closed > 0 ? Math.max(6, kPct) : 2}%` }}
                      />
                    </div>
                  </div>
                </div>
                <span className="num mt-1 whitespace-nowrap text-[9.5px] leading-3 text-cmuted">{w.label}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-5 text-cmuted">
          هر جفت میله یک هفتهٔ ۷ روزه است — از قدیمی‌ترین (راست) تا هفتهٔ جاری (چپ)؛ «ثبت‌شده» بر پایهٔ تاریخ ثبت و
          «خاتمه‌یافته» بر پایهٔ تاریخ خاتمه شمرده می‌شود.
        </p>
      </section>

      {/* تفکیک بر اساس نوع سند — همان شاخص‌های کاشی‌های هاب */}
      <section aria-labelledby="analytics-doctypes">
        <h3 id="analytics-doctypes" className="px-1 text-[14px] font-extrabold">
          تفکیک بر اساس نوع سند
        </h3>
        <div className="mt-2 grid grid-cols-2 gap-2.5">
          {docStats.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => goCat(t.key)}
              aria-label={`${t.label} — باز: ${toFa(t.mt.open)}، تأخیر: ${toFa(t.mt.late)} — نمایش فهرست این دسته`}
              className="min-h-[44px] rounded-2xl border border-cborder bg-ccard2 p-3 text-right transition-colors hover:border-cprimary/40"
            >
              <span className="block text-[13px] font-extrabold leading-5">{t.label}</span>
              <span className="mt-1.5 flex items-baseline gap-3">
                <span className="flex items-baseline gap-1">
                  <span className="num text-[19px] font-extrabold leading-none text-ctext">{toFa(t.mt.open)}</span>
                  <span className="text-[10.5px] font-bold text-cmuted">باز</span>
                </span>
                <span className="flex items-baseline gap-1">
                  <span
                    className={
                      "num text-[19px] font-extrabold leading-none " +
                      (t.mt.late > 0 ? "text-cdanger" : "text-cmuted/60")
                    }
                  >
                    {toFa(t.mt.late)}
                  </span>
                  <span className="text-[10.5px] font-bold text-cmuted">تأخیر</span>
                </span>
              </span>
              <span className="num mt-1.5 block text-[10.5px] text-cmuted">
                خاتمه‌یافته: {toFa(t.mt.completed)}
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

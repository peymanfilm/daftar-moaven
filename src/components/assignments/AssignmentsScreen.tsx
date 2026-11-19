"use client";

// صفحهٔ اختصاصی «تکالیف» — مسیر: /?page=assignments
//
// معماری جدید (هاب مدیریتی):
//   سطح ۰ — هاب: ۴ کاشی اصلی (هر نوع سند با دو شاخص واقعی: باز / تأخیر) +
//           خلاصهٔ مدیریتی «نیازمند توجه» + خلاصهٔ وضعیت مدیرکل‌ها + مسیرهای ثانویه
//   سطح ۱ — دسته‌ها: مکاتبات | مصوبات | ابلاغیه‌ها | دستورات شفاهی (صفحهٔ اختصاصی)
//   سطح ۲ — زیرنماهای کارتابل «همه»: فعال / تاییدات / تحلیل / آرشیو (با URL)
//
// هیچ داده یا گزارش ساختگی ساخته نمی‌شود؛ همهٔ اعداد از استور واقعی محاسبه
// می‌شوند (src/lib/assignment-metrics.ts — منبع واحد حقیقت).
// طراحی تخت: بدون گرادیان و سایه — فقط توکن‌های تم.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  ChevronLeft,
  ClipboardList,
  FileText,
  FileSpreadsheet,
  Gavel,
  Hourglass,
  Inbox,
  Megaphone,
  MessageSquareQuote,
  Plus,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { needsDecision } from "@/lib/deadlines";
import { toFa } from "@/lib/format";
import { docTypeMetrics, hubSummary, dgResponsiveness } from "@/lib/assignment-metrics";
import {
  buildUrl,
  onRouteChange,
  pushUrl,
  readCat,
  readView,
  readRf,
  readDg,
  type AssignmentCat,
  type AssignmentView,
} from "@/lib/url-route";
import type { DocType } from "@/lib/types";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { chipToneClass } from "./shared";
import { ActivePane } from "./ActivePane";
import { ApprovalsPane } from "./ApprovalsPane";
import { AnalyticsPane } from "./AnalyticsPane";
import { ArchivePane } from "./ArchivePane";
import { CorrespondencePane } from "./CorrespondencePane";
import { CouncilsPane } from "./CouncilsPane";
import { CircularsPane } from "./CircularsPane";
import { VerbalCommandsPane } from "./VerbalCommandsPane";
import { Sheet } from "@/components/app/Pickers";
import { AssignmentImportWorkspace } from "@/components/shared/AssignmentImportWorkspace";

type Pane = AssignmentView;

const PANES: { key: Pane; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "approvals", label: "تاییدات" },
  { key: "analytics", label: "تحلیل" },
  { key: "archive", label: "آرشیو" },
];

/** کاشی‌های چهار نوع سند — آیکن و توضیح کوتاه */
const TILES: { key: AssignmentCat; label: string; desc: string; icon: typeof FileText }[] = [
  { key: "note", label: "مکاتبات", desc: "نامه‌های وارده و صادره", icon: FileText },
  { key: "council", label: "مصوبات", desc: "مصوبات جلسات و شوراها", icon: Gavel },
  { key: "memo", label: "ابلاغیه‌ها", desc: "ابلاغیه با ثبت رؤیت", icon: Megaphone },
  { key: "verbal", label: "دستورات شفاهی", desc: "دستورهای ثبت‌شدهٔ شفاهی", icon: MessageSquareQuote },
];

export function AssignmentsScreen({
  onNew,
  onNewDoc,
  onOpenDetail,
}: {
  onNew: () => void;
  onNewDoc: (docType: DocType) => void;
  onOpenDetail: (id: string) => void;
}) {
  // زیرنمای کارتابل — فقط وقتی دسته‌ای انتخاب نشده باشد
  const [view, setView] = useState<Pane | null>(() => readView());
  // دستهٔ نوع سند — اولویت با دسته است
  const [cat, setCat] = useState<AssignmentCat | null>(() => readCat());
  const [importOpen, setImportOpen] = useState(false);
  // فیلتر drill-down از گزارش‌ها/هاب — با ناوبری به‌روز می‌شود
  const [drill, setDrill] = useState<{ rf: string | null; dg: string | null }>(() => ({
    rf: readRf(),
    dg: readDg(),
  }));

  const me = useMe();
  const isOffice = hasAnyPerm(me?.permissions, ["assignments.create"]); // پان‌ها و FAB دبیرخانه — مجوزمحور
  const meId = me?.id ?? null;
  // اگر از URL به «تاییدات» برسیم ولی دفتر نباشیم، به کارتابل فعال برمی‌گردیم
  const activeView: Pane | null = view === "approvals" && !isOffice ? "active" : view;

  const assignments = useApp((s) => s.assignments);
  const refresh = useApp((s) => s.refresh);
  // به‌روزرسانی شاخص‌ها هر ۳۰ ثانیه — هم‌گام با نماها
  const nowMs = useNow(REFRESH_INTERVAL_NORMAL);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  // شاخص‌های کاشی‌ها — از منبع واحد حقیقت
  const tileMetrics = useMemo(
    () => TILES.map((t) => ({ ...t, m: docTypeMetrics(assignments, now, t.key as DocType) })),
    [assignments, now],
  );

  const summary = useMemo(() => hubSummary(assignments, now, meId), [assignments, now, meId]);
  const approvalsCount = useMemo(
    () => assignments.filter((a) => needsDecision(a.status)).length,
    [assignments],
  );
  const dgTop = useMemo(() => dgResponsiveness(assignments, now).slice(0, 3), [assignments, now]);

  // ---- هم‌گام‌سازی دسته/نما با بازگشت/جلوی مرورگر ----
  useEffect(() => {
    return onRouteChange(() => {
      setCat(readCat());
      setView(readView());
      setDrill({ rf: readRf(), dg: readDg() });
    });
  }, []);

  const selectCat = useCallback((next: AssignmentCat | null, rf?: string) => {
    setCat(next);
    setView(null);
    setDrill({ rf: rf ?? null, dg: null });
    pushUrl(buildUrl("assignments", next, { rf }));
  }, []);

  const selectView = useCallback((next: Pane | null, rf?: string, dg?: string) => {
    setCat(null);
    setView(next);
    setDrill({ rf: rf ?? null, dg: dg ?? null });
    pushUrl(buildUrl("assignments", null, { view: next, rf, dg }));
  }, []);

  const summaryRows = useMemo(
    () =>
      [
        isOffice && {
          key: "decision",
          icon: ClipboardList,
          label: "نیازمند تصمیم شما (تمدید/اختتام)",
          count: summary.needsDecision,
          tone: summary.needsDecision > 0 ? ("warn" as const) : ("muted" as const),
          go: () => selectView("approvals"),
        },
        {
          key: "late",
          icon: Hourglass,
          label: "دارای تأخیر — همهٔ انواع",
          count: summary.lateTotal,
          tone: summary.lateTotal > 0 ? ("danger" as const) : ("muted" as const),
          go: () => selectView("active", "overdue"),
        },
        {
          key: "soon",
          icon: Hourglass,
          label: "نزدیک به مهلت (۷۲ ساعت آینده)",
          count: summary.dueSoon,
          tone: summary.dueSoon > 0 ? ("warn" as const) : ("muted" as const),
          go: () => selectView("active", "soon"),
        },
        {
          key: "corr",
          icon: FileText,
          label: "مکاتبات در انتظار پاسخ",
          count: summary.corrAwaiting,
          tone: summary.corrAwaiting > 0 ? ("warn" as const) : ("muted" as const),
          go: () => selectCat("note", "awaiting"),
        },
        {
          key: "memo",
          icon: Megaphone,
          label: "ابلاغیهٔ نیازمند رؤیت من",
          count: summary.memoNeedsMyAck,
          tone: summary.memoNeedsMyAck > 0 ? ("primary" as const) : ("muted" as const),
          go: () => selectCat("memo", "my-ack"),
        },
      ].filter(Boolean) as {
        key: string;
        icon: typeof FileText;
        label: string;
        count: number;
        tone: "danger" | "warn" | "primary" | "muted";
        go: () => void;
      }[],
    [isOffice, summary, selectView, selectCat],
  );

  return (
    <div className="relative flex h-full flex-col">
      {/* هدر */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-medium">تکالیف</h1>
          <p className="text-[12.5px] text-cmuted">
            {cat
              ? TILES.find((t) => t.key === cat)?.desc
              : activeView
                ? PANES.find((p) => p.key === activeView)?.label
                : "تصویر کلی، پیگیری و گزارش مدیریت"}
          </p>
        </div>
        {isOffice && !cat && (
          <button
            onClick={onNew}
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-cprimary px-3.5 text-[13px] font-bold text-white transition-transform active:scale-95"
          >
            <Plus size={16} aria-hidden />
            ثبت تکلیف
          </button>
        )}
        {isOffice && cat && <button type="button" onClick={() => setImportOpen(true)} className="flex min-h-10 shrink-0 items-center gap-1 rounded-xl border border-cborder px-3 text-sm font-bold text-ctext"><FileSpreadsheet size={16} aria-hidden />ورود اکسل</button>}
      </header>

      {/* سطح ۱ — دسته‌های تکالیف (تب با نشانگر زیرخط) */}
      <div
        className="no-scrollbar flex gap-1 overflow-x-auto border-b border-cborder px-3"
        role="tablist"
        aria-label="دسته‌های تکالیف"
      >
        <button
          role="tab"
          aria-selected={cat === null}
          onClick={() => selectCat(null)}
          className={
            "relative shrink-0 px-3 py-2.5 text-[14.5px] font-bold transition-colors " +
            (cat === null ? "text-cprimary" : "text-cmuted hover:text-ctext")
          }
        >
          هاب مدیریت
          {cat === null && (
            <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-cprimary" aria-hidden />
          )}
        </button>
        {TILES.map((c) => {
          const sel = cat === c.key;
          return (
            <button
              key={c.key}
              role="tab"
              aria-selected={sel}
              onClick={() => selectCat(c.key)}
              className={
                "relative shrink-0 px-3 py-2.5 text-[14.5px] font-bold transition-colors " +
                (sel ? "text-cprimary" : "text-cmuted hover:text-ctext")
              }
            >
              {c.label}
              {sel && (
                <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-cprimary" aria-hidden />
              )}
            </button>
          );
        })}
      </div>

      {/* محتوای اصلی — key شامل drill تا نماها با فیلتر تازه mount شوند */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-3">
        {cat === null && !activeView && (
          <HubView
            tiles={tileMetrics}
            summaryRows={summaryRows}
            dgTop={dgTop}
            onOpenTile={selectCat}
            onOpenDg={(id) => selectView("active", undefined, id)}
            onOpenReport={() => selectView("analytics")}
            onOpenActive={() => selectView("active")}
            onOpenArchive={() => selectView("archive")}
            isOffice={isOffice}
            approvalsCount={approvalsCount}
          />
        )}

        {/* زیرنماهای کارتابل — با چیپ‌های تعویض نما */}
        {cat === null && activeView && (
          <>
            <div
              className="no-scrollbar flex gap-2 overflow-x-auto pb-2.5"
              role="tablist"
              aria-label="زیرنمای کارتابل"
            >
              {PANES.filter((p) => isOffice || p.key !== "approvals").map((p) => {
                const sel = activeView === p.key;
                return (
                  <button
                    key={p.key}
                    role="tab"
                    aria-selected={sel}
                    onClick={() => selectView(p.key)}
                    className={
                      "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-all active:scale-95 " +
                      (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                    }
                  >
                    {p.label}
                    {p.key === "approvals" && approvalsCount > 0 && (
                      <span
                        className={
                          "num flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[11px] font-bold " +
                          (sel ? "bg-cprimary text-white" : "bg-cdanger text-white")
                        }
                      >
                        {toFa(approvalsCount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activeView === "active" && (
              <ActivePane
                key={`active-${drill.rf ?? ""}-${drill.dg ?? ""}`}
                onOpenDetail={onOpenDetail}
                initialFilter={drill.rf}
                initialDg={drill.dg}
              />
            )}
            {activeView === "approvals" && isOffice && <ApprovalsPane />}
            {activeView === "analytics" && <AnalyticsPane />}
            {activeView === "archive" && <ArchivePane />}
          </>
        )}

        {cat === "note" && (
          <CorrespondencePane
            key={`note-${drill.rf ?? ""}-${drill.dg ?? ""}`}
            onOpenDetail={onOpenDetail}
            onNewDoc={onNewDoc}
            initialRf={drill.rf}
            initialDg={drill.dg}
          />
        )}
        {cat === "council" && (
          <CouncilsPane
            key={`council-${drill.rf ?? ""}-${drill.dg ?? ""}`}
            onOpenDetail={onOpenDetail}
            onNewDoc={onNewDoc}
            initialRf={drill.rf}
            initialDg={drill.dg}
          />
        )}
        {cat === "memo" && (
          <CircularsPane
            key={`memo-${drill.rf ?? ""}-${drill.dg ?? ""}`}
            onOpenDetail={onOpenDetail}
            onNewDoc={onNewDoc}
            initialRf={drill.rf}
            initialDg={drill.dg}
          />
        )}
        {cat === "verbal" && (
          <VerbalCommandsPane
            key={`verbal-${drill.rf ?? ""}-${drill.dg ?? ""}`}
            onOpenDetail={onOpenDetail}
            onNewDoc={onNewDoc}
            initialRf={drill.rf}
            initialDg={drill.dg}
          />
        )}
      </div>

      {/* دکمه ثبت دستور جدید (FAB) — فقط در هاب؛ صفحات اختصاصی دکمهٔ برچسب‌دار خودشان را دارند */}
      {isOffice && cat === null && (
        <button
          onClick={onNew}
          className="absolute bottom-20 left-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-transform active:scale-90"
          aria-label="ثبت و ارجاع دستور جدید"
        >
          <Plus size={26} />
        </button>
      )}
      {importOpen && me && <Sheet open onClose={() => setImportOpen(false)} title="ورود تکالیف از اکسل"><AssignmentImportWorkspace initialType={cat ?? undefined} actorId={me.id} onDone={() => void refresh({ silent: true })} /></Sheet>}
    </div>
  );
}

// ==================== هاب مدیریتی ====================

function HubView({
  tiles,
  summaryRows,
  dgTop,
  onOpenTile,
  onOpenDg,
  onOpenReport,
  onOpenActive,
  onOpenArchive,
  isOffice,
  approvalsCount,
}: {
  tiles: { key: AssignmentCat; label: string; icon: typeof FileText; m: { open: number; late: number; completed: number } }[];
  summaryRows: { key: string; icon: typeof FileText; label: string; count: number; tone: "danger" | "warn" | "primary" | "muted"; go: () => void }[];
  dgTop: { id: string; total: number; open: number; late: number; latePct: number | null }[];
  onOpenTile: (cat: AssignmentCat) => void;
  onOpenDg: (id: string) => void;
  onOpenReport: () => void;
  onOpenActive: () => void;
  onOpenArchive: () => void;
  isOffice: boolean;
  approvalsCount: number;
}) {
  const personById = usePersonLookup();
  return (
    <div>
      {/* ۴ کاشی اصلی — هر کاشی: عنوان + دو شاخص واقعی؛ بدون دکمه و فهرست */}
      <div className="grid grid-cols-2 gap-2.5" role="list" aria-label="انواع تکالیف">
        {tiles.map((t) => {
          const Icon = t.icon;
          const hasLate = t.m.late > 0;
          return (
            <button
              key={t.key}
              role="listitem"
              onClick={() => onOpenTile(t.key)}
              className="rounded-2xl border border-cborder bg-ccard2 p-3.5 text-right transition-all active:scale-[0.97] hover:border-cprimary/40"
              aria-label={`${t.label} — باز: ${t.m.open}، تأخیر: ${t.m.late}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " +
                    (hasLate ? "bg-cdanger/10 text-cdanger" : "bg-cprimary-soft text-cprimary")
                  }
                >
                  <Icon size={17} aria-hidden />
                </span>
                <span className="min-w-0 text-[14px] font-extrabold leading-5">{t.label}</span>
              </div>
              <div className="mt-2.5 flex items-baseline gap-3">
                <span className="flex items-baseline gap-1">
                  <span className="num text-[21px] font-extrabold leading-none text-ctext">{toFa(t.m.open)}</span>
                  <span className="text-[11px] font-bold text-cmuted">باز</span>
                </span>
                <span className="flex items-baseline gap-1">
                  <span className={"num text-[21px] font-extrabold leading-none " + (hasLate ? "text-cdanger" : "text-cmuted/60")}>
                    {toFa(t.m.late)}
                  </span>
                  <span className="text-[11px] font-bold text-cmuted">تأخیر</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* خلاصهٔ مدیریتی — نیازمند توجه */}
      <section className="mt-4" aria-labelledby="hub-attention">
        <h2 id="hub-attention" className="px-1 text-[13.5px] font-extrabold text-csoft">
          نیازمند توجه
        </h2>
        <div className="mt-2 overflow-hidden rounded-2xl border border-cborder bg-ccard2">
          {summaryRows.map((r, i) => {
            const Icon = r.icon;
            const zero = r.count === 0;
            return (
              <button
                key={r.key}
                onClick={r.go}
                className={
                  "flex min-h-[48px] w-full items-center gap-2.5 px-3.5 py-2.5 text-right transition-colors hover:bg-ccard " +
                  (i > 0 ? "border-t border-cborder/60" : "")
                }
              >
                <span
                  className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-lg " + (zero ? "bg-cmuted/10 text-cmuted" : chipToneClass(r.tone))}
                >
                  <Icon size={14} aria-hidden />
                </span>
                <span className={"min-w-0 flex-1 truncate text-[13px] font-bold " + (zero ? "text-cmuted" : "text-ctext")}>
                  {r.label}
                </span>
                <span className={"num shrink-0 text-[15px] font-extrabold " + (zero ? "text-cmuted/50" : toneColor(r.tone))}>
                  {toFa(r.count)}
                </span>
                <ChevronLeft size={15} className="shrink-0 text-cmuted" aria-hidden />
              </button>
            );
          })}
        </div>
      </section>

      {/* وضعیت مدیرکل‌ها — خلاصهٔ ۳ ردیف برتر بر اساس تأخیر */}
      <section className="mt-4" aria-labelledby="hub-dg">
        <div className="flex items-center justify-between px-1">
          <h2 id="hub-dg" className="text-[13.5px] font-extrabold text-csoft">
            وضعیت مدیرکل‌ها
          </h2>
          <button
            onClick={onOpenReport}
            className="flex min-h-[32px] items-center gap-1 rounded-full px-2 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary-soft"
          >
            <BarChart3 size={13} aria-hidden />
            گزارش کامل
          </button>
        </div>
        {dgTop.length === 0 ? (
          <p className="mt-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-4 text-center text-[12.5px] text-cmuted">
            هنوز تکلیفی ثبت نشده است
          </p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-2xl border border-cborder bg-ccard2">
            {dgTop.map((d, i) => {
              const p = personById(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => onOpenDg(d.id)}
                  className={
                    "flex min-h-[44px] w-full items-center gap-2 px-3.5 py-2 text-right transition-colors hover:bg-ccard " +
                    (i > 0 ? "border-t border-cborder/60" : "")
                  }
                  aria-label={`تکالیف ${p.name} — باز: ${d.open}، تأخیر: ${d.late}`}
                >
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-ctext">{p.name}</span>
                  <span className="num shrink-0 rounded-full bg-cmuted/10 px-2 py-0.5 text-[11px] font-bold text-cmuted">
                    باز {toFa(d.open)}
                  </span>
                  <span
                    className={
                      "num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold " +
                      (d.late > 0 ? "bg-cdanger/10 text-cdanger" : "bg-csuccess/10 text-csuccess")
                    }
                  >
                    تأخیر {toFa(d.late)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* مسیرهای ثانویه — یک لمس تا هر نما */}
      <section className="mt-4" aria-label="نماهای دیگر">
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={onOpenActive}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <Inbox size={17} aria-hidden />
            کارتابل فعال
          </button>
          <button
            onClick={onOpenReport}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <BarChart3 size={17} aria-hidden />
            گزارش مدیریت
          </button>
          <button
            onClick={onOpenArchive}
            className="flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl border border-cborder bg-ccard2 py-2.5 text-[12px] font-bold text-csoft transition-all active:scale-[0.97] hover:border-cprimary/40"
          >
            <ClipboardList size={17} aria-hidden />
            آرشیو
          </button>
        </div>
        {!isOffice && approvalsCount > 0 && (
          <p className="mt-2 px-1 text-center text-[11.5px] text-cmuted">
            {toFa(approvalsCount)} تکلیف در انتظار تصمیم دفتر است
          </p>
        )}
      </section>
    </div>
  );
}

function toneColor(tone: "danger" | "warn" | "primary" | "muted"): string {
  switch (tone) {
    case "danger":
      return "text-cdanger";
    case "warn":
      return "text-cwarn";
    case "primary":
      return "text-cprimary";
    default:
      return "text-cmuted/50";
  }
}

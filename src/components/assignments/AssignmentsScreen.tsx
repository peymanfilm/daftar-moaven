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
//
// بخش‌های نمایشی به کامپوننت‌های هم‌مسیر جدا شده‌اند (انتقال صرف JSX، بدون
// تغییر منطق): سرصفحه، تب‌های دسته‌ها، چیپ‌های زیرنما و هاب مدیریتی. وضعیت،
// هم‌گام‌سازی URL و هندلرها اینجا می‌مانند.

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, FileText, Hourglass, Megaphone, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { useMe } from "@/hooks/use-people";
import { needsDecision } from "@/lib/deadlines";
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
} from "@/lib/url-route";
import type { DocType } from "@/lib/types";
import { useNow } from "@/hooks/use-now";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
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
import { AssignmentsHeader } from "./AssignmentsHeader";
import { AssignmentsCatTabs } from "./AssignmentsCatTabs";
import { AssignmentsViewChips } from "./AssignmentsViewChips";
import { AssignmentsHub } from "./AssignmentsHub";
import { TILES, type Pane } from "./assignments-screen-meta";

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
      <AssignmentsHeader
        cat={cat}
        activeView={activeView}
        isOffice={isOffice}
        onNew={onNew}
        setImportOpen={setImportOpen}
      />

      {/* سطح ۱ — دسته‌های تکالیف (تب با نشانگر زیرخط) */}
      <AssignmentsCatTabs cat={cat} selectCat={selectCat} />

      {/* محتوای اصلی — key شامل drill تا نماها با فیلتر تازه mount شوند */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-3">
        {cat === null && !activeView && (
          <AssignmentsHub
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
            <AssignmentsViewChips
              activeView={activeView}
              isOffice={isOffice}
              approvalsCount={approvalsCount}
              selectView={selectView}
            />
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

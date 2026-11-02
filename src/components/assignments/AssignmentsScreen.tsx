"use client";

// کارتابل تکالیف و مصوبات — تب «تکالیف» (فاز ۱)
// زیرنماها: فعال (واقعی) / تاییدات / تحلیل / آرشیو (جای‌نگهدار فاز ۲)
// طراحی تخت: بدون گرادیان و بدون سایه — فقط توکن‌های تم

import { useState } from "react";
import { Archive, BarChart3, Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { needsDecision } from "@/lib/deadlines";
import { toFaDigits } from "@/lib/digits";
import { ActivePane } from "./ActivePane";
<<<<<<< HEAD
=======
import { CorrespondencePane } from "./CorrespondencePane";
import { CouncilsPane } from "./CouncilsPane";
import { CircularsPane } from "./CircularsPane";
import { VerbalCommandsPane } from "./VerbalCommandsPane";
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
import { ApprovalsPane } from "./ApprovalsPane";
import { AnalyticsPane } from "./AnalyticsPane";
import { ArchivePane } from "./ArchivePane";

type Pane = "active" | "approvals" | "analytics" | "archive";

const PANES: { key: Pane; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "approvals", label: "تاییدات" },
  { key: "analytics", label: "تحلیل" },
  { key: "archive", label: "آرشیو" },
];

<<<<<<< HEAD
=======
const CATS: {
  key: CatKey; // ایندیکاتور فیلتر — قابل ارجاع به docType استوری
  label: string;
  icon: React.ElementType;
  accent: string; // توکن CSS رنگ تخت
  docType?: DocType; // اگر موجود باشد، ورودی به فیلتر واقعی استور وصل است
}[] = [
  { key: "note", label: "مکاتبات", icon: Mail, accent: "--primary", docType: "note" },
  { key: "council", label: "مصوبات", icon: Gavel, accent: "--violet", docType: "council" },
  { key: "circular", label: "ابلاغیه‌ها", icon: BellRing, accent: "--warn", docType: "circular" },
  { key: "verbal", label: "دستورات شفاهی", icon: Mic, accent: "--success", docType: "verbal" },
];

>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
export function AssignmentsScreen({
  onNew,
  onOpenDetail,
}: {
  onNew: () => void;
  onOpenDetail: (id: string) => void;
}) {
  const [pane, setPane] = useState<Pane>("active");
  // تکالیف نیازمند تصمیم (تمدید/اختتام) — نشان روی چیپ «تاییدات»
<<<<<<< HEAD
  const approvalsCount = useApp((s) => s.assignments.filter((a) => needsDecision(a.status)).length);
=======
  const approvalsCount = useApp(
    (s) =>
      s.assignments.filter(
        (a) => a.status === "awaiting_ext" || a.status === "awaiting_closure",
      ).length,
  );
  // شمارش واقعی هر دسته (بین تکالیف مختومه‌نشده) — برای نشان روی ورودی‌ها
  const liveCounts = useApp((s): Record<DocType, number> => {
    const c: Record<DocType, number> = { note: 0, council: 0, circular: 0, verbal: 0 };
    for (const a of s.assignments) {
      if (a.status === "archived") continue;
      c[a.docType] = (c[a.docType] || 0) + 1;
    }
    return c;
  });

  const selectCat = (c: CatKey) => {
    // انتخاب دسته، نمای «فعال» را باز می‌کند تا چهار دسته همیشه در یک مسیر در دسترس باشند
    setPane("active");
    setCat((prev) => (prev === c ? null : c)); // کلیک دوباره: بازگشت به همه
  };

  const catMeta = cat ? CATS.find((c) => c.key === cat) : undefined;
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)

  return (
    <div className="relative flex h-full flex-col">
      {/* هدر */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-medium">کارتابل مصوبات</h1>
          <p className="text-[10.5px] text-cmuted">پیگیری دستورات، مکاتبات و مصوبات</p>
        </div>
        <button
          onClick={() => setPane("archive")}
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
            (pane === "archive"
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
          }
          aria-label="آرشیو تکالیف"
        >
          <Archive size={19} />
        </button>
        <button
          onClick={() => setPane("analytics")}
          className={
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
            (pane === "analytics"
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
          }
          aria-label="تحلیل تکالیف"
        >
          <BarChart3 size={19} />
        </button>
      </header>

      {/* چیپ‌های زیرنما */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2.5 pt-1" role="tablist" aria-label="زیرنمای کارتابل">
        {PANES.map((p) => {
          const sel = pane === p.key;
          return (
            <button
              key={p.key}
              role="tab"
              aria-selected={sel}
              onClick={() => setPane(p.key)}
              className={
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {p.label}
              {p.key === "approvals" && approvalsCount > 0 && (
                <span
                  className={
                    "num flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold " +
                    (sel ? "bg-white/25 text-white" : "bg-cdanger text-white")
                  }
                >
                  {toFaDigits(approvalsCount)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* محتوای زیرنما */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-1">
<<<<<<< HEAD
        {pane === "active" && <ActivePane onOpenDetail={onOpenDetail} />}
=======
        {pane === "active" &&
          (cat === "verbal" ? (
            /* دستورات شفاهی (مرحله ۸) — صفحهٔ اختصاصی روی زیرساخت مشترک تکالیف */
            <VerbalCommandsPane onOpenDetail={onOpenDetail} />
          ) : cat === "circular" ? (
            /* ابلاغیه‌ها (مرحله ۷) — صفحهٔ اختصاصی روی زیرساخت مشترک تکالیف */
            <CircularsPane onOpenDetail={onOpenDetail} />
          ) : cat === "note" ? (
            /* مکاتبات (مرحله ۵) — صفحهٔ اختصاصی روی زیرساخت مشترک تکالیف */
            <CorrespondencePane onOpenDetail={onOpenDetail} />
          ) : cat === "council" ? (
            /* مصوبات (مرحله ۶) — صفحهٔ اختصاصی روی زیرساخت مشترک تکالیف */
            <CouncilsPane onOpenDetail={onOpenDetail} />
          ) : (
            <ActivePane
              onOpenDetail={onOpenDetail}
              docTypeFilter={catMeta?.docType ?? null}
              docTypeLabel={catMeta?.label}
              onClearDocType={() => setCat(null)}
            />
          ))}
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
        {pane === "approvals" && <ApprovalsPane />}
        {pane === "analytics" && <AnalyticsPane />}
        {pane === "archive" && <ArchivePane />}
      </div>

      {/* دکمه ثبت دستور جدید (FAB) */}
      <button
        onClick={onNew}
        className="absolute bottom-20 left-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-transform active:scale-90"
        aria-label="ثبت و ارجاع دستور جدید"
      >
        <Plus size={26} />
      </button>
    </div>
  );
}

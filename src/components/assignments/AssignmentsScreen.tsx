"use client";

// صفحهٔ اختصاصی «تکالیف» — مسیر: /?page=assignments
//
// ساختار ناوبری (دو سطح، بدون صفحهٔ موازی):
//   سطح ۱ — دسته‌ها: همه | مکاتبات | مصوبات | ابلاغیه‌ها | دستورات شفاهی
//   سطح ۲ — فقط در «همه»: زیرنماهای کارتابل (فعال / تاییدات / تحلیل / آرشیو)
//
// هر دسته به نمای موجود و واقعی خودش وصل است و روی docType واقعی مدل داده
// فیلتر می‌کند؛ هیچ داده یا گزارش ساختگی ساخته نمی‌شود.
//
// دستهٔ فعال در URL هم ثبت می‌شود (`?page=assignments&cat=council`) تا دکمهٔ
// بازگشت مرورگر و لینک مستقیم درست کار کند.
//
// طراحی تخت: بدون گرادیان و سایه — فقط توکن‌های تم.

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  BarChart3,
  ChevronRight,
  Plus,
} from "lucide-react";
import { useApp, isAdminRole } from "@/lib/store";
import { useMe } from "@/hooks/use-people";
import { needsDecision } from "@/lib/deadlines";
import { toFaDigits } from "@/lib/digits";
import {
  buildUrl,
  onRouteChange,
  pushUrl,
  readCat,
  type AssignmentCat,
} from "@/lib/url-route";
import { ActivePane } from "./ActivePane";
import { ApprovalsPane } from "./ApprovalsPane";
import { AnalyticsPane } from "./AnalyticsPane";
import { ArchivePane } from "./ArchivePane";
import { CorrespondencePane } from "./CorrespondencePane";
import { CouncilsPane } from "./CouncilsPane";
import { CircularsPane } from "./CircularsPane";
import { VerbalCommandsPane } from "./VerbalCommandsPane";

type Pane = "active" | "approvals" | "analytics" | "archive";

const PANES: { key: Pane; label: string }[] = [
  { key: "active", label: "فعال" },
  { key: "approvals", label: "تاییدات" },
  { key: "analytics", label: "تحلیل" },
  { key: "archive", label: "آرشیو" },
];

/** دسته‌های تکالیف — هر کدام یک docType واقعی و یک نمای پیاده‌سازی‌شده دارد */
const CATEGORIES: {
  key: AssignmentCat;
  label: string;
  desc: string;
}[] = [
  { key: "note", label: "مکاتبات", desc: "نامه‌های وارده و صادره" },
  { key: "council", label: "مصوبات", desc: "مصوبات رویدادها و شوراها" },
  { key: "memo", label: "ابلاغیه‌ها", desc: "ابلاغیه با ثبت رؤیت" },
  { key: "verbal", label: "دستورات شفاهی", desc: "دستورهای ثبت‌شدهٔ شفاهی" },
];

export function AssignmentsScreen({
  onNew,
  onOpenDetail,
}: {
  onNew: () => void;
  onOpenDetail: (id: string) => void;
}) {
  const [pane, setPane] = useState<Pane>("active");
  // مقدار اولیه از آدرس خوانده می‌شود تا لینک مستقیم (?cat=...) درست باز شود
  const [cat, setCat] = useState<AssignmentCat | null>(() => readCat());

  // نقش کاربر جاری — تب «تاییدات» و ثبت دستور جدید فقط برای دفتر (معاون/مسئول دفتر)
  const me = useMe();
  const isOffice = isAdminRole(me);
  // اگر از طریق URL به «تاییدات» برسیم ولی دفتر نباشیم، به کارتابل فعال برمی‌گردیم
  const activePane: Pane = pane === "approvals" && !isOffice ? "active" : pane;

  // تکالیف نیازمند تصمیم (تمدید/اختتام) — نشان روی چیپ «تاییدات»
  const approvalsCount = useApp((s) => s.assignments.filter((a) => needsDecision(a.status)).length);

  // ---- هم‌گام‌سازی دسته با بازگشت/جلوی مرورگر ----
  useEffect(() => onRouteChange(() => setCat(readCat())), []);

  const selectCat = useCallback((next: AssignmentCat | null) => {
    setCat(next);
    pushUrl(buildUrl("assignments", next));
  }, []);

  const activeCat = cat ? CATEGORIES.find((c) => c.key === cat) : null;

  return (
    <div className="relative flex h-full flex-col">
      {/* هدر */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-medium">تکالیف</h1>
          <p className="text-[12.5px] text-cmuted">
            {activeCat ? activeCat.desc : "پیگیری دستورات، مکاتبات و مصوبات"}
          </p>
        </div>
        {cat === null && (
          <>
            <button
              onClick={() => setPane("archive")}
              className={
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
                (activePane === "archive"
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
              }
              aria-label="آرشیو تکالیف"
              aria-pressed={activePane === "archive"}
            >
              <Archive size={19} />
            </button>
            <button
              onClick={() => setPane("analytics")}
              className={
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors " +
                (activePane === "analytics"
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:text-cprimary")
              }
              aria-label="تحلیل تکالیف"
              aria-pressed={activePane === "analytics"}
            >
              <BarChart3 size={19} />
            </button>
          </>
        )}
      </header>

      {/* سطح ۱ — دسته‌های تکالیف (تب با نشانگر زیرخط، متمایز از چیپ‌های فیلتر) */}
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
          همه
          {cat === null && (
            <span className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-cprimary" aria-hidden />
          )}
        </button>
        {CATEGORIES.map((c) => {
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

      {/* سطح ۲ — زیرنماهای کارتابل؛ فقط در حالت «همه» */}
      {cat === null && (
        <div
          className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2.5 pt-1"
          role="tablist"
          aria-label="زیرنمای کارتابل"
        >
          {PANES.filter((p) => isOffice || p.key !== "approvals").map((p) => {
            const sel = activePane === p.key;
            return (
              <button
                key={p.key}
                role="tab"
                aria-selected={sel}
                onClick={() => setPane(p.key)}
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
                    {toFaDigits(approvalsCount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* بازگشت به کارتابل — فقط وقتی دسته‌ای انتخاب شده */}
      {activeCat && (
        <div className="px-4 pb-1.5">
          <button
            onClick={() => selectCat(null)}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2 text-[13.5px] font-bold text-csoft transition-colors hover:border-cprimary/40 hover:text-cprimary"
          >
            <ChevronRight size={15} aria-hidden />
            بازگشت به کارتابل
          </button>
        </div>
      )}

      {/* محتوای نمای فعال */}
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-32 pt-1">
        {cat === null && activePane === "active" && <ActivePane onOpenDetail={onOpenDetail} />}
        {cat === null && activePane === "approvals" && isOffice && <ApprovalsPane />}
        {cat === null && activePane === "analytics" && <AnalyticsPane />}
        {cat === null && activePane === "archive" && <ArchivePane />}
        {cat === "note" && <CorrespondencePane onOpenDetail={onOpenDetail} />}
        {cat === "council" && <CouncilsPane onOpenDetail={onOpenDetail} />}
        {cat === "memo" && <CircularsPane onOpenDetail={onOpenDetail} />}
        {cat === "verbal" && <VerbalCommandsPane onOpenDetail={onOpenDetail} />}
      </div>

      {/* دکمه ثبت دستور جدید (FAB) — فقط دفتر اجازهٔ ثبت و ارجاع دارد */}
      {isOffice && (
        <button
          onClick={onNew}
          className="absolute bottom-20 left-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-cprimary text-white transition-transform active:scale-90"
          aria-label="ثبت و ارجاع دستور جدید"
        >
          <Plus size={26} />
        </button>
      )}
    </div>
  );
}

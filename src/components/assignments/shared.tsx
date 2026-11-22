"use client";

// اجزای مشترک فهرست تکالیف — الگوی واحد برای چهار صفحهٔ اختصاصی
//
// هدف: کاهش شلوغی و یکدستی. هر ردیف فقط اطلاعات با اولویت بالا را مستقیم نشان
// می‌دهد (موضوع، مسئول، وضعیت، مهلت، آخرین اقدام) و جزئیات با لمس ردیف باز
// می‌شود. در دسکتاپ (md+) جدول فشرده و در موبایل کارت خلاصه.
// طراحی تخت با توکن‌های تم — بدون گرادیان و رنگ hard-code.

import type { ReactNode } from "react";
import { Download, Layers, LayoutList, Search, Table2, X } from "lucide-react";
import { toFa } from "@/lib/format";

// اجزای منتقل‌شده به ماژول‌های هم‌مسیر — مسیر ورود مصرف‌کننده‌ها («./shared») بدون تغییر می‌ماند
export type { ChipTone } from "./shared-chips";
export { chipToneClass, KpiChip, StatusChip } from "./shared-chips";
export type { AssignmentRowSpec } from "./shared-list";
export { AssignmentList } from "./shared-list";

// ---------------- جستجوی فشرده با دکمهٔ پاک‌کردن ----------------

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative">
      <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-cmuted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        className="h-10 w-full rounded-xl border border-cborder bg-ccard2 pr-9 pl-9 text-[13.5px] outline-none placeholder:text-cmuted focus:border-cprimary/60 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="پاک‌کردن جستجو"
          className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cmuted/10 hover:text-ctext"
        >
          <X size={13} aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---------------- نوار ابزار فهرست (نما + خروجی) ----------------

/** نمای فهرست — «plans» فقط در پنل مصوبات (طرح‌ها) فعال می‌شود */
export type ListView = "cards" | "table" | "plans";

export function ListToolbar({
  view,
  onViewChange,
  onExport,
  canExport,
  resultCount,
  showPlans,
  onPlansView,
}: {
  view: ListView;
  onViewChange: (v: Exclude<ListView, "plans">) => void;
  /** فعال‌سازی نمای «طرح‌ها» — فقط پنل مصوبات می‌فرستد */
  onPlansView?: () => void;
  onExport?: () => void;
  canExport?: boolean;
  resultCount: number;
  /** نمایش دکمهٔ نمای «طرح‌ها» — فازبندی تجمیعی طرح‌های مصوبات */
  showPlans?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 pb-1">
      <span className="num text-[12px] font-bold text-cmuted">{toFa(resultCount)} مورد</span>
      <div className="ms-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => onViewChange("cards")}
          aria-pressed={view === "cards"}
          aria-label="نمای کارت"
          className={
            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors " +
            (view === "cards" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <LayoutList size={14} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => onViewChange("table")}
          aria-pressed={view === "table"}
          aria-label="نمای جدولی"
          className={
            "flex h-8 w-8 items-center justify-center rounded-lg border transition-colors " +
            (view === "table" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
          }
        >
          <Table2 size={14} aria-hidden />
        </button>
        {showPlans && onPlansView && (
          <button
            type="button"
            onClick={onPlansView}
            aria-pressed={view === "plans"}
            aria-label="نمای طرح‌ها — فازبندی تجمیعی"
            className={
              "flex h-8 items-center gap-1 rounded-lg border px-2 text-[11.5px] font-bold transition-colors " +
              (view === "plans" ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
            }
          >
            <Layers size={14} aria-hidden />
            طرح‌ها
          </button>
        )}
        {onExport && (
          <button
            type="button"
            onClick={onExport}
            disabled={!canExport}
            aria-label="خروجی CSV"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cprimary disabled:opacity-40"
          >
            <Download size={14} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------- حالت خالی / بی‌نتیجه ----------------

export function ListEmptyState({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ccard2 text-cmuted">{icon}</span>
      <p className="text-[14px] font-bold text-csoft">{title}</p>
      {hint && <p className="max-w-[280px] text-[12.5px] leading-5 text-cmuted">{hint}</p>}
    </div>
  );
}

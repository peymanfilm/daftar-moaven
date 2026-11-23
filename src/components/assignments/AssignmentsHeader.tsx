"use client";

// سرصفحهٔ صفحهٔ «تکالیف» — جدا شده از AssignmentsScreen.tsx (فقط انتقال کد، بدون تغییر منطق)
// وضعیت و هندلرها در کامپوننت اصلی می‌مانند؛ این بخش فقط نمایش است.

import type { Dispatch, SetStateAction } from "react";
import { FileSpreadsheet, Plus } from "lucide-react";
import { PANES, TILES } from "./assignments-screen-meta";
import type { AssignmentCat } from "@/lib/url-route";
import type { Pane } from "./assignments-screen-meta";

export function AssignmentsHeader({
  cat,
  activeView,
  isOffice,
  onNew,
  setImportOpen,
}: {
  cat: AssignmentCat | null;
  activeView: Pane | null;
  isOffice: boolean;
  onNew: () => void;
  setImportOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <header className="flex items-center gap-2 px-4 pb-2 pt-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-[17px] font-medium">تکالیف</h1>
        <p className="text-[12.5px] leading-4 text-cmuted">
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
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cprimary text-white transition-transform active:scale-95"
          aria-label="ثبت تکلیف"
        >
          <Plus size={20} aria-hidden />
        </button>
      )}
      {isOffice && cat && <button type="button" onClick={() => setImportOpen(true)} className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-cborder px-2.5 text-[12.5px] font-bold text-ctext" aria-label="ورود اکسل"><FileSpreadsheet size={16} aria-hidden /><span className="hidden sm:inline">ورود اکسل</span></button>}
    </header>
  );
}

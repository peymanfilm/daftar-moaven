"use client";

import { ChevronRight } from "lucide-react";

export function DetailHeader({ onDone }: { onDone: () => void }) {
  return (
    <>
      {/* هدر */}
      <header className="flex items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          onClick={onDone}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <h1 className="text-[17px] font-extrabold">شناسنامه تکلیف</h1>
      </header>
    </>
  );
}

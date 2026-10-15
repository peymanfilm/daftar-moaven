"use client";

// فیلتر تقویم — چیپ‌های متنی ساده، قابل کشیدن با دست (میزکار)

import { ScrollRow } from "./ScrollRow";

export type Filter = "boss" | "dg" | "me" | "all";

// فیلترها بدون آیکون — خلوت‌تر و خواناتر
const FILTERS: { key: Filter; label: string }[] = [
  { key: "boss", label: "جلسات رئیس" },
  { key: "dg", label: "جلسات مدیرکل" },
  { key: "me", label: "تقویم من" },
  { key: "all", label: "همه جلسات" },
];

export function FilterBar({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return (
    <ScrollRow className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
      {FILTERS.map((f) => {
        const sel = value === f.key;
        return (
          <button
            key={f.key}
            onClick={() => onChange(f.key)}
            className={
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition-all active:scale-95 " +
              (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            {f.label}
          </button>
        );
      })}
    </ScrollRow>
  );
}

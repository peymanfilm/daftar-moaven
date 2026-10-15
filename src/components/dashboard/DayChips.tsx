"use client";

// نوار روزها — دو خطی، قابل کشیدن با دست (میزکار)
// امروز، فردا، پس‌فردا + بقیه روزهای هفته (بدون جمعه)

import { useMemo } from "react";
import { addDaysKey, diffDaysKeys, jalaliDow, keyToDate, parseJKey, J_MONTHS } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { ScrollRow } from "./ScrollRow";

export function DayChips({
  todayKey,
  selectedDate,
  onSelect,
}: {
  todayKey: string;
  selectedDate: string;
  onSelect: (key: string) => void;
}) {
  // نوار دسترسی سریع: امروز، فردا، پس‌فردا + بقیه روزهای هفته (بدون جمعه)
  const weekDays = useMemo(() => {
    const days: { key: string; label: string }[] = [];
    let k = todayKey;
    let guard = 0;
    while (days.length < 7 && guard < 15) {
      guard++;
      const d = keyToDate(k);
      const wd = jalaliDow(d);
      if (wd !== 6) {
        const rel = diffDaysKeys(k, todayKey);
        const name =
          wd === 0
            ? "شنبه"
            : wd === 1
              ? "یکشنبه"
              : wd === 2
                ? "دوشنبه"
                : wd === 3
                  ? "سه‌شنبه"
                  : wd === 4
                    ? "چهارشنبه"
                    : "پنجشنبه";
        days.push({ key: k, label: rel === 0 ? "امروز" : rel === 1 ? "فردا" : rel === 2 ? "پس‌فردا" : name });
      }
      k = addDaysKey(k, 1);
    }
    return days;
  }, [todayKey]);

  return (
    <ScrollRow className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" activeKey={selectedDate}>
      {weekDays.map((d) => {
        const sel = d.key === selectedDate;
        const j = parseJKey(d.key);
        return (
          <button
            key={d.key}
            data-active={sel ? "true" : "false"}
            onClick={() => onSelect(d.key)}
            className={
              "flex min-w-[68px] shrink-0 flex-col items-center gap-0.5 rounded-2xl border px-3 py-2 transition-all active:scale-95 " +
              (sel ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-csoft")
            }
          >
            <span className={"text-[10.5px] font-bold " + (d.label === "امروز" && !sel ? "text-cprimary" : "")}>
              {d.label}
            </span>
            <span className={"num whitespace-nowrap text-[12px] font-extrabold " + (sel ? "" : "text-ctext")}>
              {toFa(j.jd)} <span className="text-[9.5px] font-semibold opacity-75">{J_MONTHS[j.jm - 1]}</span>
            </span>
          </button>
        );
      })}
    </ScrollRow>
  );
}

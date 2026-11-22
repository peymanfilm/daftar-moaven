"use client";

// برگه انتخاب تاریخ شمسی (باتم‌شیت) (بازآرایی P3؛ فقط جابجایی از Pickers.tsx)

import { useMemo, useState } from "react";
import { ChevronRight, ChevronLeft } from "lucide-react";
import {
  J_MONTHS,
  J_WEEKDAYS_SHORT,
  dateToKey,
  jalaliMonthLength,
  jalaliDow,
  keyToDate,
  parseJKey,
  jKey,
} from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { Sheet } from "./Sheet";

export function JalaliDatePicker({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: string; // dateKey
  onChange: (key: string) => void;
}) {
  const todayKey = dateToKey(new Date());
  const init = parseJKey(value);
  const [view, setView] = useState({ jy: init.jy, jm: init.jm });

  const cells = useMemo(() => {
    const len = jalaliMonthLength(view.jy, view.jm);
    const firstDow = jalaliDow(keyToDate(jKey({ jy: view.jy, jm: view.jm, jd: 1 })));
    const arr: (number | null)[] = Array.from({ length: firstDow }, () => null);
    for (let d = 1; d <= len; d++) arr.push(d);
    return arr;
  }, [view]);

  const moveMonth = (delta: number) => {
    let jm = view.jm + delta;
    let jy = view.jy;
    if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    if (jm < 1) {
      jm = 12;
      jy -= 1;
    }
    setView({ jy, jm });
  };

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب تاریخ (تقویم شمسی)">
      <div className="mb-3 flex items-center justify-between rounded-2xl border border-cborder bg-ccard2 px-2 py-2">
        <button
          onClick={() => moveMonth(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه قبل"
        >
          <ChevronRight size={18} />
        </button>
        <div className="text-sm font-bold">
          {J_MONTHS[view.jm - 1]} {toFa(view.jy)}
        </div>
        <button
          onClick={() => moveMonth(1)}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-csoft transition-colors hover:bg-cprimary-soft hover:text-cprimary"
          aria-label="ماه بعد"
        >
          <ChevronLeft size={18} />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[12px] font-semibold text-cmuted">
        {J_WEEKDAYS_SHORT.map((w, i) => (
          <div key={w} className={i === 6 ? "text-cdanger/80" : ""}>
            {w}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, idx) => {
          if (d === null) return <div key={`e${idx}`} />;
          const key = jKey({ jy: view.jy, jm: view.jm, jd: d });
          const isSel = key === value;
          const isToday = key === todayKey;
          const dow = idx % 7;
          return (
            <button
              key={key}
              onClick={() => {
                onChange(key);
                onClose();
              }}
              className={
                "num relative flex h-10 items-center justify-center rounded-xl text-[15px] font-semibold transition-all active:scale-90 " +
                (isSel
                  ? "bg-cprimary text-white"
                  : isToday
                    ? "border border-cprimary/60 text-cprimary"
                    : dow === 6
                      ? "text-cdanger/70 hover:bg-ccard2"
                      : "text-csoft hover:bg-ccard2")
              }
            >
              {toFa(d)}
              {isToday && !isSel && (
                <span className="absolute bottom-1 h-1 w-1 rounded-full bg-cprimary" />
              )}
            </button>
          );
        })}
      </div>

      <button
        onClick={() => {
          onChange(todayKey);
          onClose();
        }}
        className="mt-4 w-full rounded-xl border border-cborder bg-ccard2 py-2.5 text-xs font-semibold text-csoft transition-colors hover:text-cprimary"
      >
        رفتن به امروز
      </button>
    </Sheet>
  );
}

"use client";

// برگه انتخاب تاریخ شمسی (باتم‌شیت) + برگه انتخاب ساعت

import { useMemo, useState } from "react";
import { ChevronRight, ChevronLeft, X, Check } from "lucide-react";
import {
  J_MONTHS,
  J_WEEKDAYS_SHORT,
  dateToKey,
  jalaliMonthLength,
  jalaliDow,
  keyToDate,
  parseJKey,
  toJalali,
  jKey,
} from "@/lib/jalali";
import { toFa, fmtTime } from "@/lib/format";

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className="relative mx-auto w-full max-w-[430px] rounded-t-[1.6rem] border-t border-cborder pb-6 shadow-2xl"
        style={{
          background: "linear-gradient(180deg, color-mix(in srgb, var(--card) 96%, transparent), var(--bg))",
          animation: "screen-in .22s ease-out",
        }}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3">
          <h3 className="text-[15px] font-bold">{title}</h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-ccard2 text-cmuted transition-colors hover:text-ctext"
            aria-label="بستن"
          >
            <X size={16} />
          </button>
        </div>
        <div className="px-5">{children}</div>
      </div>
    </div>
  );
}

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

      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-cmuted">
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
                "num relative flex h-10 items-center justify-center rounded-xl text-[13px] font-semibold transition-all active:scale-90 " +
                (isSel
                  ? "bg-cprimary text-white shadow-lg shadow-cprimary/30"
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

export function TimePickerSheet({
  open,
  onClose,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  value: number; // دقیقه
  onChange: (min: number) => void;
}) {
  const times = useMemo(() => {
    const arr: number[] = [];
    for (let m = 6 * 60; m <= 21 * 60 + 30; m += 15) arr.push(m);
    return arr;
  }, []);
  return (
    <Sheet open={open} onClose={onClose} title="انتخاب ساعت">
      <div className="slim-scroll grid max-h-[46dvh] grid-cols-3 gap-2 overflow-y-auto pb-2">
        {times.map((t) => {
          const sel = t === value;
          return (
            <button
              key={t}
              onClick={() => {
                onChange(t);
                onClose();
              }}
              className={
                "num flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-[13px] font-semibold transition-all active:scale-95 " +
                (sel
                  ? "border-cprimary bg-cprimary text-white shadow-lg shadow-cprimary/30"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
            >
              {sel && <Check size={13} />}
              {fmtTime(t)}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

/** برگه انتخاب تاریخ و ساعت برای «پیشنهاد ساعت جایگزین» */
export function AltTimeSheet({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (dateKey: string, start: number) => void;
}) {
  const todayKey = dateToKey(new Date());
  const [dateKey, setDateKey] = useState(todayKey);
  const [start, setStart] = useState(10 * 60);
  const [pickDate, setPickDate] = useState(false);
  const [pickTime, setPickTime] = useState(false);

  return (
    <>
      <Sheet open={open} onClose={onClose} title="پیشنهاد ساعت جایگزین">
        <div className="space-y-3">
          <button
            onClick={() => setPickDate(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-sm font-semibold"
          >
            <span className="text-cmuted">تاریخ پیشنهادی</span>
            <span className="num text-cprimary">
              {(() => {
                const j = toJalali(keyToDate(dateKey));
                return `${toFa(j.jd)} ${J_MONTHS[j.jm - 1]}`;
              })()}
            </span>
          </button>
          <button
            onClick={() => setPickTime(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-sm font-semibold"
          >
            <span className="text-cmuted">ساعت پیشنهادی</span>
            <span className="num text-cprimary">{fmtTime(start)}</span>
          </button>
          <button
            onClick={() => {
              onSubmit(dateKey, start);
              onClose();
            }}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-sm font-bold text-white shadow-lg shadow-cprimary/30 transition-transform active:scale-[0.98]"
          >
            <Check size={16} />
            ارسال پیشنهاد به فرستنده
          </button>
        </div>
      </Sheet>
      <JalaliDatePicker
        open={pickDate}
        onClose={() => setPickDate(false)}
        value={dateKey}
        onChange={setDateKey}
      />
      <TimePickerSheet
        open={pickTime}
        onClose={() => setPickTime(false)}
        value={start}
        onChange={setStart}
      />
    </>
  );
}

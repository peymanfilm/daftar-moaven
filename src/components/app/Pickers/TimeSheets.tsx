"use client";

// برگه‌های انتخاب ساعت: برگهٔ اصلی چرخ‌دار + برگهٔ «پیشنهاد ساعت جایگزین»
// (بازآرایی P3؛ فقط جابجایی از Pickers.tsx)

import { useMemo, useState } from "react";
import { Check, Clock } from "lucide-react";
import { J_MONTHS, dateToKey, keyToDate, toJalali } from "@/lib/jalali";
import { fmtTime, minToClock, toFa } from "@/lib/format";
import { Sheet } from "./Sheet";
import { JalaliDatePicker } from "./DatePicker";
import { Wheel, snap5 } from "./TimeWheel";

export function TimePickerSheet({
  open,
  onClose,
  value,
  onChange,
  /** ردیف «پریست‌های پرکاربرد» پایین برگه — در فرم رویداد پنهان می‌شود */
  showPresets = true,
}: {
  open: boolean;
  onClose: () => void;
  value: number; // دقیقه از نیمه‌شب
  onChange: (min: number) => void;
  showPresets?: boolean;
}) {
  const [temp, setTemp] = useState(value);
  // مقدار موقت هر بار که شیت باز می‌شود از value تازه می‌شود؛ فقط «تایید ساعت» کامیت می‌کند
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setTemp(snap5(value));
  }

  const hour = Math.min(23, Math.max(0, Math.floor(temp / 60)));
  const minIdx = Math.min(11, Math.max(0, Math.round((temp % 60) / 5)));

  const hourItems = useMemo(
    () => Array.from({ length: 24 }, (_, h) => toFa(String(h).padStart(2, "0"))),
    [],
  );
  const minItems = useMemo(
    () => Array.from({ length: 12 }, (_, i) => toFa(String(i * 5).padStart(2, "0"))),
    [],
  );
  const presets = useMemo(() => [450, 480, 540, 630, 690, 840, 960], []);

  const setHour = (h: number) => setTemp(Math.min(23, Math.max(0, h)) * 60 + (temp % 60));
  const setMinuteIdx = (idx: number) => setTemp(hour * 60 + Math.min(11, Math.max(0, idx)) * 5);

  const confirm = () => {
    onChange(temp);
    onClose();
  };

  // الان، گرد شده به پایین تا مضرب ۵ دقیقه
  const setNow = () => {
    const d = new Date();
    setTemp(snap5(d.getHours() * 60 + d.getMinutes()));
  };

  // کیبورد: بالا/پایین = دقیقه، چپ/راست = ساعت (چیدمان عددی LTR: راست = جلو)، Enter = تایید
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirm();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      setMinuteIdx(minIdx + (e.key === "ArrowDown" ? 1 : -1));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setHour(hour + (e.key === "ArrowRight" ? 1 : -1));
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="انتخاب ساعت">
      {/* پیش‌نمایش زنده */}
      <div className="flex flex-col items-center pb-1">
        <span className="text-[13px] font-semibold text-cmuted">ساعت انتخاب‌شده</span>
        <span className="num text-[34px] font-extrabold leading-tight text-ctext">{fmtTime(temp)}</span>
        <button
          type="button"
          onClick={setNow}
          className="mt-1 flex items-center gap-1 rounded-full bg-cprimary-soft px-3 py-1 text-[13px] font-bold text-cprimary transition-transform active:scale-95"
        >
          <Clock size={12} />
          همین حالا
        </button>
      </div>

      {/* چرخ ساعت و دقیقه — ترتیب فارسی/عددی «HH:MM»: ساعت سمت چپ، دقیقه سمت راست
          (هم‌راستا با پیش‌نمایش بالای شیت؛ dir=ltr ترتیب ستون‌ها را عددی می‌کند) */}
      <div className="mt-2 flex gap-3" dir="ltr" onKeyDown={onKey}>
        <Wheel items={hourItems} index={hour} onIndexChange={setHour} label="ساعت" ariaLabel="ستون ساعت" />
        <Wheel items={minItems} index={minIdx} onIndexChange={setMinuteIdx} label="دقیقه" ariaLabel="ستون دقیقه" />
      </div>

      {/* پریست‌های پرکاربرد — قابل پنهان‌کردن (فرم رویداد بدون این ردیف است) */}
      {showPresets && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {presets.map((p) => {
            const active = p === temp;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setTemp(p)}
                className={
                  "num shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors " +
                  (active
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft")
                }
              >
                {toFa(minToClock(p))}
              </button>
            );
          })}
        </div>
      )}

      {/* تایید — تنها نقطهٔ کامیت مقدار */}
      <button
        type="button"
        onClick={confirm}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-sm font-bold text-white transition-transform active:scale-[0.98]"
      >
        <Check size={16} />
        تایید ساعت
      </button>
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
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-sm font-bold text-white transition-transform active:scale-[0.98]"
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

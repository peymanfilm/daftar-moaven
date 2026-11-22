"use client";

// برگه افزودن برنامه ساعتی مسیر — از TripModeScreen جدا شده (تقسیم مکانیکی)؛ کاملاً خودکفا با وضعیت محلی خودش.

import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { TRIP_STOP_LABEL, type TripStop, type TripStopKind } from "@/lib/types";
import { fmtTime, toFa } from "@/lib/format";
import { Sheet, TimePickerSheet } from "./Pickers";
import { DAY_ORDINAL, KIND_ICON } from "./TripModeMeta";

/** برگه افزودن برنامه ساعتی مسیر — با انتخاب نوع، روز، و ساعت شروع/پایان */
export function AddStopSheet({
  open,
  onClose,
  dayKeys,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  dayKeys: string[];
  onSave: (stop: Omit<TripStop, "id">, registerInCalendar: boolean) => void;
}) {
  const [kind, setKind] = useState<TripStopKind>("meeting");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [dayIdx, setDayIdx] = useState(0);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(10 * 60 + 30);
  const [hasEnd, setHasEnd] = useState(true);
  const [register, setRegister] = useState(true);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);

  const submit = () => {
    if (!title.trim()) {
      toast.error("عنوان برنامه را وارد کنید");
      return;
    }
    if (hasEnd && end <= start) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    onSave(
      {
        kind,
        title: title.trim(),
        location: location.trim() || undefined,
        dateKey: dayKeys[Math.min(dayIdx, dayKeys.length - 1)] ?? dayKeys[0],
        startMin: start,
        endMin: hasEnd ? end : undefined,
      },
      register,
    );
    toast.success("به برنامه سفر اضافه شد");
    setTitle("");
    setLocation("");
    setKind("meeting");
    setDayIdx(0);
    setStart(9 * 60);
    setEnd(10 * 60 + 30);
    setHasEnd(true);
    setRegister(true);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="افزودن برنامه مسیر">
      <div className="space-y-3.5 pb-2">
        {/* نوع برنامه */}
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">نوع برنامه</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(Object.keys(TRIP_STOP_LABEL) as TripStopKind[]).map((k) => {
              const Icon = KIND_ICON[k];
              const sel = kind === k;
              return (
                <button
                  key={k}
                  onClick={() => {
                    setKind(k);
                    if (k === "meeting") setRegister(true);
                  }}
                  className={
                    "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-extrabold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
                  }
                >
                  <Icon size={16} strokeWidth={1.9} />
                  {TRIP_STOP_LABEL[k]}
                </button>
              );
            })}
          </div>
        </div>

        {/* عنوان و مکان */}
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">عنوان</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder={kind === "meeting" ? "مثال: کارسوزی برنامه همکاری" : "مثال: حرکت به فرودگاه"}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">مکان (اختیاری)</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder={kind === "meeting" ? "قطار اردبیل – تهران، واگن کنفرانس" : "مسیر / آدرس"}
          />
        </div>

        {/* روز سفر */}
        {dayKeys.length > 1 && (
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">روز سفر</label>
            <div className="flex flex-wrap gap-1.5">
              {dayKeys.map((dk, i) => (
                <button
                  key={dk}
                  onClick={() => setDayIdx(i)}
                  className={
                    "num rounded-xl border px-3 py-2 text-[12.5px] font-extrabold transition-all active:scale-95 " +
                    (dayIdx === i ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted")
                  }
                >
                  روز {DAY_ORDINAL[i] ?? toFa(i + 1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ساعت‌ها */}
        <div className="flex gap-2">
          <button
            onClick={() => setPickStart(true)}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">شروع</span>
            {fmtTime(start)}
          </button>
          {hasEnd && (
            <button
              onClick={() => setPickEnd(true)}
              className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
            >
              <span className="text-[12px] text-cmuted">پایان</span>
              {fmtTime(end)}
            </button>
          )}
        </div>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-[13px] font-bold text-cmuted">
            <input
              type="checkbox"
              checked={hasEnd}
              onChange={(e) => setHasEnd(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            زمان پایان دارد
          </label>
          {kind === "meeting" && (
            <label className="flex items-center gap-2 text-[13px] font-bold text-cmuted">
              <input
                type="checkbox"
                checked={register}
                onChange={(e) => setRegister(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              ثبت همزمان در تقویم
            </label>
          )}
        </div>

        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Check size={16} />
          افزودن به برنامه سفر
        </button>
      </div>

      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
    </Sheet>
  );
}

"use client";

// برگه ثبت ماموریت جدید — استخراج‌شده به‌صورت مکانیکی از MissionsScreen.
import type { Dispatch, SetStateAction } from "react";
import { CalendarDays, Check, NotebookPen } from "lucide-react";
import { fmtJDate } from "@/lib/jalali";
import { JalaliDatePicker, Sheet } from "./Pickers";

export function MissionCreateSheet({
  createOpen,
  setCreateOpen,
  fTitle,
  setFTitle,
  fDest,
  setFDest,
  fStart,
  setFStart,
  fEnd,
  setFEnd,
  fNote,
  setFNote,
  pickStart,
  setPickStart,
  pickEnd,
  setPickEnd,
  submitMission,
}: {
  createOpen: boolean;
  setCreateOpen: Dispatch<SetStateAction<boolean>>;
  fTitle: string;
  setFTitle: Dispatch<SetStateAction<string>>;
  fDest: string;
  setFDest: Dispatch<SetStateAction<string>>;
  fStart: string;
  setFStart: Dispatch<SetStateAction<string>>;
  fEnd: string;
  setFEnd: Dispatch<SetStateAction<string>>;
  fNote: string;
  setFNote: Dispatch<SetStateAction<string>>;
  pickStart: boolean;
  setPickStart: Dispatch<SetStateAction<boolean>>;
  pickEnd: boolean;
  setPickEnd: Dispatch<SetStateAction<boolean>>;
  submitMission: () => void;
}) {
  return (
    <>
      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="ثبت ماموریت جدید">
        <div className="space-y-3 pb-2">
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">عنوان ماموریت</label>
            <input
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="مثال: سفر استانی اردبیل"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">مقصد (شهر / استان)</label>
            <input
              value={fDest}
              onChange={(e) => setFDest(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="مثال: اردبیل"
            />
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
              <CalendarDays size={13} />
              بازه سفر
            </label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPickStart(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
              >
                <span className="text-[12px] text-cmuted">از</span>
                {fmtJDate(fStart, { withYear: false })}
              </button>
              <button
                onClick={() => setPickEnd(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
              >
                <span className="text-[12px] text-cmuted">تا</span>
                {fmtJDate(fEnd, { withYear: false })}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
              <NotebookPen size={13} />
              یادداشت (اختیاری)
            </label>
            <input
              value={fNote}
              onChange={(e) => setFNote(e.target.value)}
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
              placeholder="هتل، بلیت، نکات هماهنگی..."
            />
          </div>
          <button
            onClick={submitMission}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
          >
            <Check size={16} />
            ثبت ماموریت
          </button>
        </div>
      </Sheet>

      <JalaliDatePicker open={pickStart} onClose={() => setPickStart(false)} value={fStart} onChange={setFStart} />
      <JalaliDatePicker open={pickEnd} onClose={() => setPickEnd(false)} value={fEnd} onChange={setFEnd} />
    </>
  );
}

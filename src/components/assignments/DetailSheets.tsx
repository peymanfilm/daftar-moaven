"use client";

import type { Dispatch, SetStateAction } from "react";
import { JalaliDatePicker, Sheet } from "@/components/app/Pickers";
import { jD } from "@/lib/persian";

export function DetailSheets({
  extOpen,
  setExtOpen,
  extDateKey,
  setExtDateKey,
  pickExtDate,
  setPickExtDate,
  extReason,
  setExtReason,
  submitExtRequest,
  defectOpen,
  setDefectOpen,
  defectNote,
  setDefectNote,
  submitDefect,
}: {
  extOpen: boolean;
  setExtOpen: Dispatch<SetStateAction<boolean>>;
  extDateKey: string;
  setExtDateKey: Dispatch<SetStateAction<string>>;
  pickExtDate: boolean;
  setPickExtDate: Dispatch<SetStateAction<boolean>>;
  extReason: string;
  setExtReason: Dispatch<SetStateAction<string>>;
  submitExtRequest: () => void;
  defectOpen: boolean;
  setDefectOpen: Dispatch<SetStateAction<boolean>>;
  defectNote: string;
  setDefectNote: Dispatch<SetStateAction<string>>;
  submitDefect: () => void;
}) {
  return (
    <>
      {/* ============ برگه‌ها ============ */}

      {/* شیت درخواست تمدید مهلت (نمای مدیرکل) */}
      <Sheet open={extOpen} onClose={() => setExtOpen(false)} title="درخواست تمدید مهلت">
        <button
          onClick={() => setPickExtDate(true)}
          className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-[14.5px] font-semibold"
        >
          <span className="text-cmuted">مهلت جدید:</span>
          <span className="num font-bold text-cprimary">{jD(extDateKey)}</span>
        </button>
        <textarea
          value={extReason}
          onChange={(e) => setExtReason(e.target.value)}
          className="mt-3 min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="دلیل درخواست تمدید مهلت (ضروری)..."
          aria-label="دلیل درخواست تمدید"
        />
        <button
          onClick={submitExtRequest}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          ارسال درخواست به مسئول دفتر
        </button>
      </Sheet>
      <JalaliDatePicker
        open={pickExtDate}
        onClose={() => setPickExtDate(false)}
        value={extDateKey}
        onChange={setExtDateKey}
      />

      {/* شیت ذکر نقص — رد اختتام از سوی دفتر */}
      <Sheet open={defectOpen} onClose={() => setDefectOpen(false)} title="ذکر نقص">
        <textarea
          value={defectNote}
          onChange={(e) => setDefectNote(e.target.value)}
          className="min-h-24 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
          placeholder="نقص یا کمبود گزارش را شرح دهید تا تکلیف به مدیرکل مجری بازگردد..."
        />
        <button
          onClick={submitDefect}
          className="mt-3 w-full rounded-xl bg-cprimary py-3 text-[15px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          ثبت نقص و بازگشت به چرخه اقدام
        </button>
      </Sheet>
    </>
  );
}

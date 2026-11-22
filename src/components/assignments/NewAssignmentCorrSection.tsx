"use client";

// بخش «مشخصات مکاتبه» فرم ثبت دستور — فقط برای docType=note
// (جدا شده از NewAssignmentOverlay.tsx — فقط انتقال کد؛ نام props با شناسه‌های محلی اصلی یکسان است)

import type { Dispatch, SetStateAction } from "react";
import { FileText } from "lucide-react";
import { fmtJDate } from "@/lib/jalali";
import { JalaliDatePicker } from "@/components/app/Pickers";
import type { CorrKind } from "@/lib/types";

export function CorrSection({
  corrSender,
  setCorrSender,
  corrReceiver,
  setCorrReceiver,
  corrKind,
  setCorrKind,
  needsReply,
  setNeedsReply,
  pickReplyDate,
  setPickReplyDate,
  replyDateKey,
  setReplyDateKey,
  replyNote,
  setReplyNote,
  todayKey,
}: {
  corrSender: string;
  setCorrSender: Dispatch<SetStateAction<string>>;
  corrReceiver: string;
  setCorrReceiver: Dispatch<SetStateAction<string>>;
  corrKind: CorrKind;
  setCorrKind: Dispatch<SetStateAction<CorrKind>>;
  needsReply: boolean;
  setNeedsReply: Dispatch<SetStateAction<boolean>>;
  pickReplyDate: boolean;
  setPickReplyDate: Dispatch<SetStateAction<boolean>>;
  replyDateKey: string;
  setReplyDateKey: Dispatch<SetStateAction<string>>;
  replyNote: string;
  setReplyNote: Dispatch<SetStateAction<string>>;
  todayKey: string;
}) {
  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2 flex items-center gap-2 text-[14.5px] font-bold">
        <FileText size={15} className="text-cprimary" aria-hidden />
        مشخصات مکاتبه
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="corr-sender" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            فرستنده
          </label>
          <input
            id="corr-sender"
            value={corrSender}
            onChange={(e) => setCorrSender(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
          />
        </div>
        <div>
          <label htmlFor="corr-receiver" className="mb-1.5 block text-[13.5px] font-bold text-csoft">
            گیرنده
          </label>
          <input
            id="corr-receiver"
            value={corrReceiver}
            onChange={(e) => setCorrReceiver(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] outline-none focus:border-cprimary/60"
          />
        </div>
      </div>

      <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">نوع مکاتبه</label>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="نوع مکاتبه">
        {(["incoming", "outgoing", "internal"] as CorrKind[]).map((k) => {
          const sel = corrKind === k;
          return (
            <button
              key={k}
              role="radio"
              aria-checked={sel}
              onClick={() => setCorrKind(k)}
              className={
                "min-h-[38px] rounded-full border px-3.5 py-2 text-[13.5px] font-bold transition-all active:scale-95 " +
                (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
              }
            >
              {k === "incoming" ? "وارده" : k === "outgoing" ? "صادره" : "داخلی"}
            </button>
          );
        })}
      </div>

      <button
        onClick={() => setNeedsReply((v) => !v)}
        aria-pressed={needsReply}
        className={
          "mt-3 flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-[14px] font-bold transition-colors " +
          (needsReply ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
        }
      >
        نیازمند پاسخ
        <span className="text-[12.5px] font-medium">
          {needsReply ? "بله — تأخیر بر اساس مهلت پاسخ سنجیده می‌شود" : "خیر — هرگز تأخیردار محسوب نمی‌شود"}
        </span>
      </button>

      {needsReply && (
        <>
          <label className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">تاریخ پاسخ (اختیاری)</label>
          <button
            onClick={() => setPickReplyDate(true)}
            className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14.5px]"
          >
            <span className="text-cmuted">تاریخ</span>
            <span className="num font-bold">{replyDateKey ? fmtJDate(replyDateKey) : "ثبت نشده"}</span>
          </button>

          <label htmlFor="corr-reply" className="mb-1.5 mt-3 block text-[13.5px] font-bold text-csoft">
            شرح پاسخ (اختیاری)
          </label>
          <textarea
            id="corr-reply"
            value={replyNote}
            onChange={(e) => setReplyNote(e.target.value)}
            className="min-h-20 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14.5px] leading-6 outline-none focus:border-cprimary/60"
          />
        </>
      )}

      <JalaliDatePicker
        open={pickReplyDate}
        onClose={() => setPickReplyDate(false)}
        value={replyDateKey || todayKey}
        onChange={(k) => {
          setReplyDateKey(k);
          setPickReplyDate(false);
        }}
      />
    </section>
  );
}

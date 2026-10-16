"use client";

// حالت خالی میزکار — روز خالی یا فیلتر بی‌نتیجه

import { CalendarX2, Plus } from "lucide-react";

export function EmptyDay({
  filteredOut,
  dateLabel,
  onCreate,
}: {
  filteredOut: boolean;
  dateLabel: string;
  onCreate: () => void;
}) {
  return (
    <div className="bg-ccard border border-cborder mt-4 flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
        <CalendarX2 size={26} />
      </span>
      <div className="mt-1 text-[14px] font-extrabold">{filteredOut ? "با این فیلتر جلسه‌ای نیست" : "این روز خالی است"}</div>
      <p className="max-w-[260px] text-[11px] leading-5 text-cmuted">
        {filteredOut
          ? "برای این روز جلسه ثبت شده است، اما با فیلتر فعلی چیزی نمایش داده نمی‌شود. فیلتر را تغییر دهید."
          : `هنوز جلسه‌ای برای ${dateLabel} ثبت نشده است. می‌توانید همین حالا برنامه این روز را تنظیم کنید.`}
      </p>
      <button
        onClick={onCreate}
        className="mt-2 flex items-center gap-1.5 rounded-xl bg-cprimary px-4 py-2.5 text-[12px] font-extrabold text-white transition-transform active:scale-95"
      >
        <Plus size={15} strokeWidth={2.6} />
        ثبت جلسه جدید
      </button>
    </div>
  );
}

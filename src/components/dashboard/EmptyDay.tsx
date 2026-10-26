"use client";

// حالت خالی میزکار — Material Design 3 Empty State
//  ۱) گوشه‌های گرد 28px
//  ۲) Surface Container با Surface Tint
//  ۳) M3 Filled Button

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
    <div className="mt-5 flex flex-col items-center justify-center gap-3 rounded-3xl border border-cborder bg-ccard px-6 py-10 text-center">
      {/* آیکون در دایره — M3 Icon Container */}
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cprimary-soft">
        <CalendarX2 size={28} className="text-cprimary" />
      </div>

      {/* متن — M3 Typography */}
      <div className="mt-1 text-[15px] font-medium text-ctext">
        {filteredOut ? "با این فیلتر جلسه‌ای نیست" : "این روز خالی است"}
      </div>
      <p className="max-w-[280px] text-[12px] leading-5 text-cmuted">
        {filteredOut
          ? "برای این روز جلسه ثبت شده است، اما با فیلتر فعلی چیزی نمایش داده نمی‌شود."
          : `هنوز جلسه‌ای برای ${dateLabel} ثبت نشده است. می‌توانید همین حالا برنامه این روز را تنظیم کنید.`}
      </p>

      {/* دکمه — M3 Filled Button */}
      <button
        onClick={onCreate}
        className="mt-2 flex items-center gap-2 rounded-full bg-cprimary px-5 py-3 text-[13px] font-medium text-white transition-all active:scale-95 min-h-[48px]"
      >
        <Plus size={18} strokeWidth={2.5} />
        ثبت جلسه جدید
      </button>
    </div>
  );
}

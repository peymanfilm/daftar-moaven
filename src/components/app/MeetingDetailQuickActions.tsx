"use client";

// ثبت سریع — رویدادهای پرتکرار با تاریخ نامنظم (مثل شورا)
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { Bookmark, Copy } from "lucide-react";
import type { Meeting, MeetingStatus } from "@/lib/types";

export function MeetingDetailQuickActions({
  lifeStatus,
  meeting,
  onDuplicate,
  setTemplateName,
  setSaveTplOpen,
}: {
  lifeStatus: MeetingStatus;
  meeting: Meeting;
  onDuplicate: (id: string) => void;
  setTemplateName: Dispatch<SetStateAction<string>>;
  setSaveTplOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {lifeStatus === "scheduled" && (
        <section className="glass-card px-4 py-3.5">
          <h3 className="mb-2 flex items-center gap-2 text-[14px] font-extrabold">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cprimary-soft text-cprimary">
              <Copy size={13} />
            </span>
            ثبت سریع دوباره
          </h3>
          <p className="mb-2.5 text-[11.5px] leading-5 text-cmuted">
            برای برگزاری مشابه بعدی، دادهٔ قابل استفادهٔ مجدد (اعضا، مکان، تنظیمات) با یک لمس
            به فرم ثبت منتقل می‌شود — فقط تاریخ و ساعت جدید را تعیین می‌کنید.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onDuplicate(meeting.id)}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-all hover:border-cprimary/50 hover:text-cprimary active:scale-[0.98]"
              aria-label="ثبت دوباره از روی این رویداد"
            >
              <Copy size={14} aria-hidden />
              ثبت دوباره
            </button>
            <button
              onClick={() => {
                setTemplateName(meeting.title);
                setSaveTplOpen(true);
              }}
              className="flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-all hover:border-cprimary/50 hover:text-cprimary active:scale-[0.98]"
              aria-label="ذخیره به‌عنوان الگو"
            >
              <Bookmark size={14} aria-hidden />
              ذخیره الگو
            </button>
          </div>
        </section>
      )}
    </>
  );
}

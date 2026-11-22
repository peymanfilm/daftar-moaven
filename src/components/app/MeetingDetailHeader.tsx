"use client";

// هدر صفحهٔ جزئیات رویداد — عنوان، دکمه‌های لغو/ویرایش (فقط مجازِ در جریان) و بازگشت.
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import { ChevronRight, Pencil, XCircle } from "lucide-react";
import type { Meeting, MeetingStatus } from "@/lib/types";

export function MeetingDetailHeader({
  canManage,
  lifeStatus,
  meeting,
  openCancel,
  onEdit,
  onDone,
}: {
  canManage: boolean;
  lifeStatus: MeetingStatus;
  meeting: Meeting;
  openCancel: () => void;
  onEdit: (id: string) => void;
  onDone: () => void;
}) {
  return (
    <header className="relative flex items-center justify-between border-b border-cborder px-4 py-3.5">
      <h1 className="text-[17px] font-extrabold">جزئیات رویداد</h1>
      <div className="flex items-center gap-2">
        {canManage && lifeStatus === "scheduled" && (
          <>
        <button
          onClick={openCancel}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:border-cdanger/50 hover:text-cdanger"
          aria-label="لغو رویداد با ثبت علت اختیاری"
        >
          <XCircle size={16} />
        </button>
        <button
          onClick={() => onEdit(meeting.id)}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cprimary"
          aria-label="ویرایش رویداد"
        >
          <Pencil size={15} />
          </button>
          </>
        )}
        <button
          onClick={onDone}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          {/* RTL: بازگشت به سمت راست */}
          <ChevronRight size={18} />
        </button>
      </div>
    </header>
  );
}

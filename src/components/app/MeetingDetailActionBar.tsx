"use client";

// اقدامات — تمایز اصلی/فرعی: دعوت پیامکی اقدام اصلی، بقیه فرعی
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { AlarmClock, Send, StickyNote, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { RefObject } from "react";
import type { MeetingStatus } from "@/lib/types";

export function MeetingDetailActionBar({
  canManage,
  lifeStatus,
  isOffice,
  noteRef,
  setInviteOpen,
  setRemindersOpen,
  setConfirmPurge,
}: {
  canManage: boolean;
  lifeStatus: MeetingStatus;
  isOffice: boolean;
  noteRef: RefObject<HTMLTextAreaElement | null>;
  setInviteOpen: Dispatch<SetStateAction<boolean>>;
  setRemindersOpen: Dispatch<SetStateAction<boolean>>;
  setConfirmPurge: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {canManage && (
        <div
          className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg px-4 pt-3"
          style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
        >
          {lifeStatus === "scheduled" ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setInviteOpen(true)}
                className="flex min-h-[46px] flex-[1.4] items-center justify-center gap-1.5 rounded-2xl bg-cprimary text-[13.5px] font-extrabold text-white transition-transform active:scale-95"
              >
                <Send size={16} aria-hidden />
                دعوت پیامکی
              </button>
              <button
                onClick={() => setRemindersOpen(true)}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-transform active:scale-95"
              >
                <AlarmClock size={15} aria-hidden />
                یادآوری
              </button>
              <button
                onClick={() => {
                  noteRef.current?.focus();
                  toast.info("یادداشت فوری", { description: "در کادر یادداشت محرمانه بنویسید." });
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 text-[13px] font-extrabold text-csoft transition-transform active:scale-95"
              >
                <StickyNote size={15} aria-hidden />
                یادداشت
              </button>
            </div>
          ) : (
            <>
              {isOffice && (
                <button
                  onClick={() => setConfirmPurge(true)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border border-cdanger/50 bg-cdanger/10 text-[13.5px] font-extrabold text-cdanger transition-transform active:scale-95"
                >
                  <Trash2 size={15} aria-hidden />
                  حذف دائمی رویداد
                </button>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

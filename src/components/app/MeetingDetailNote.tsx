"use client";

// یادداشت محرمانه — فقط دفتر (معاون/مسئول دفتر)؛ سرور هم برای بقیه خالی برمی‌گرداند
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import { Lock, ShieldCheck } from "lucide-react";
import type { RefObject } from "react";
import type { Meeting } from "@/lib/types";

export function MeetingDetailNote({
  isOffice,
  meeting,
  noteRef,
  setNote,
}: {
  isOffice: boolean;
  meeting: Meeting;
  noteRef: RefObject<HTMLTextAreaElement | null>;
  setNote: (meetingId: string, note: string) => Promise<void>;
}) {
  return (
    <>
      {isOffice && (
        <section className="glass-card border-cwarn/30 px-4 py-4" style={{ borderColor: "color-mix(in srgb, var(--warn) 35%, transparent)" }}>
          <h3 className="flex items-start gap-2 text-[14.5px] font-extrabold leading-5" style={{ color: "var(--warn)" }}>
            <Lock size={16} className="mt-0.5 shrink-0" />
            یادداشت اختصاصی و محرمانه مسئول دفتر
            <span className="rounded-full bg-cwarn/15 px-2 py-0.5 text-[11px] font-bold">فقط شما و رئیس</span>
          </h3>
          <textarea
            ref={noteRef}
            value={meeting.note}
            onChange={(e) => setNote(meeting.id, e.target.value)}
            rows={3}
            placeholder="نکاتی که فقط شما و رئیس می‌بینید (سایر مدیران دسترسی ندارند)..."
            className="mt-2.5 w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 text-[14px] leading-6 outline-none transition-colors placeholder:text-cmuted/70 focus:border-cwarn/50"
          />
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-cmuted">
            <ShieldCheck size={13} className="text-csuccess" />
            این یادداشت تنها برای رئیس و مسئول دفتر قابل نمایش است و سایر مدیران به آن دسترسی ندارند.
          </div>
        </section>
      )}
    </>
  );
}

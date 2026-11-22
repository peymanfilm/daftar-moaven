"use client";

// نتیجهٔ رویداد — فقط دفتر/سازنده و فقط پس از فرا رسیدن وقت شروع؛
// سرور هم همان مجوز manage را کنترل می‌کند
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Meeting, MeetingStatus } from "@/lib/types";

export function MeetingDetailOutcome({
  canManage,
  lifeStatus,
  started,
  meeting,
  markMeetingDone,
  setConfirmCancel,
}: {
  canManage: boolean;
  lifeStatus: MeetingStatus;
  started: boolean;
  meeting: Meeting;
  markMeetingDone: (id: string) => Promise<void>;
  setConfirmCancel: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {canManage && lifeStatus === "scheduled" && started && (
        <section className="glass-card px-4 py-4">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-csuccess/15 text-csuccess">
              <CheckCircle2 size={13} />
            </span>
            ثبت نتیجهٔ رویداد
          </h3>
          <p className="mt-1.5 text-[13px] font-bold leading-5 text-cmuted">
            آیا این رویداد برگزار شد؟ نتیجه را ثبت کنید تا مشخص شود چه رویدادهایی با وجود تنظیم وقت، انجام نشده‌اند.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => {
                markMeetingDone(meeting.id);
                toast.success("«انجام شد» ثبت شد", { description: "رویداد برگزار و تمام شده است" });
              }}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-csuccess text-[14px] font-extrabold text-white transition-transform active:scale-95"
            >
              <CheckCircle2 size={15} />
              انجام شد
            </button>
            <button
              onClick={() => setConfirmCancel(true)}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cdanger text-[14px] font-extrabold text-cdanger transition-transform active:scale-95"
            >
              <XCircle size={15} />
              انجام نشد
            </button>
          </div>
        </section>
      )}
    </>
  );
}

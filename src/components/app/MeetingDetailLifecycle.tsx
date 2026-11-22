"use client";

// وضعیت چرخهٔ عمر رویداد — بنر «انجام شد»، بنر «انجام نشد» و شمارشگر فشردهٔ شروع.
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import { CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Meeting, MeetingStatus } from "@/lib/types";
import { fmtCountdownLong } from "@/lib/format";

export function MeetingDetailLifecycle({
  isDone,
  isCancelled,
  lifeStatus,
  canManage,
  meeting,
  restoreMeeting,
  started,
  ended,
  isTodayMeeting,
  remaining,
}: {
  isDone: boolean;
  isCancelled: boolean;
  lifeStatus: MeetingStatus;
  canManage: boolean;
  meeting: Meeting;
  restoreMeeting: (id: string) => Promise<void>;
  started: boolean;
  ended: boolean;
  isTodayMeeting: boolean;
  remaining: number;
}) {
  return (
    <>
      {/* نوار وضعیت چرخهٔ عمر — جمع‌وجور به‌جای بنر بزرگ؛ برای رویداد آینده فقط شمارشگر ظریف */}
      {isDone && (
        <section
          className="glass-card flex flex-wrap items-center gap-2 px-4 py-3"
          style={{ background: "color-mix(in srgb, var(--success) 8%, var(--card))", borderColor: "color-mix(in srgb, var(--success) 30%, transparent)" }}
          role="status"
        >
          <CheckCircle2 size={16} className="shrink-0 text-csuccess" aria-hidden />
          <p className="min-w-0 flex-1 text-[13px] font-extrabold text-csuccess">
            این رویداد برگزار و تمام شده است
          </p>
          {canManage && (
            <button
              onClick={() => {
                restoreMeeting(meeting.id);
                toast.success("به حالت «تنظیم‌شده» بازگشت");
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 text-[12.5px] font-extrabold text-csoft transition-colors active:scale-95"
              aria-label="بازگردانی به تنظیم‌شده"
            >
              <RotateCcw size={13} aria-hidden />
              بازگردانی
            </button>
          )}
        </section>
      )}
      {isCancelled && (
        <section
          className="glass-card flex flex-wrap items-center gap-2 px-4 py-3"
          style={{ background: "color-mix(in srgb, var(--danger) 7%, var(--card))", borderColor: "color-mix(in srgb, var(--danger) 30%, transparent)" }}
          role="status"
        >
          <XCircle size={16} className="shrink-0 text-cdanger" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-extrabold text-cdanger">این رویداد انجام نشد</p>
            {meeting.cancelReason && (
              <p className="mt-0.5 text-[12px] font-bold text-cmuted">دلیل: {meeting.cancelReason}</p>
            )}
          </div>
          {canManage && (
            <button
              onClick={() => {
                restoreMeeting(meeting.id);
                toast.success("رویداد احیا شد");
              }}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-cborder bg-ccard px-3 text-[12.5px] font-extrabold text-csoft transition-colors active:scale-95"
              aria-label="احیای رویداد"
            >
              <RotateCcw size={13} aria-hidden />
              احیا
            </button>
          )}
        </section>
      )}

      {/* شمارشگر فشرده — فقط برای رویداد تنظیم‌شده؛ رنگ فقط برای وضعیت معنایی */}
      {lifeStatus === "scheduled" && (
        <section className="glass-card flex items-center gap-3 px-4 py-3" aria-live="polite">
          <span
            className={"flex h-9 w-9 shrink-0 items-center justify-center rounded-full border " + (!started ? "ring-pulse" : "")}
            style={{
              borderColor: started && !ended ? "var(--success)" : "var(--card-border)",
              background: started && !ended ? "color-mix(in srgb, var(--success) 10%, transparent)" : "var(--card-2)",
            }}
            aria-hidden
          >
            <Clock size={16} className={started && !ended ? "text-csuccess" : "text-cmuted"} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-cmuted">
              {ended
                ? "زمان این رویداد گذشته است — نتیجه ثبت نشده"
                : started
                  ? "رویداد در حال برگزاری است"
                  : isTodayMeeting
                    ? "شروع امروز — زمان باقی‌مانده"
                    : "شروع تا"}
            </p>
            <p
              className="num mt-0.5 text-[15px] font-extrabold leading-5"
              style={{ color: ended ? "var(--warn)" : started && !ended ? "var(--success)" : "var(--text)" }}
            >
              {ended ? "— — : — —" : started ? "در جریان" : fmtCountdownLong(remaining)}
            </p>
          </div>
        </section>
      )}
    </>
  );
}

"use client";

// تایید حضور عضو — هر شرکت‌کننده باید حضورش را اعلام کند (تا پایان رویداد)
// استثنا: معاون پژوهش (نقش boss) نیازی به تأیید ندارد — حضورش همیشه تأیید است
// (سرور هم هنگام ثبت رویداد پاسخش را خودکار «تأیید» می‌کند)
// استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import { CheckCircle2, ShieldCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Meeting, MeetingStatus } from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";

export function MeetingDetailAttendance({
  myParticipation,
  ended,
  lifeStatus,
  meeting,
  me,
  respondToMeeting,
}: {
  myParticipation: Meeting["participants"][number] | undefined;
  ended: boolean;
  lifeStatus: MeetingStatus;
  meeting: Meeting;
  me: ServerUser | null;
  respondToMeeting: (
    meetingId: string,
    status: "accepted" | "pending" | "declined",
  ) => Promise<void>;
}) {
  return (
    <>
      {myParticipation && !ended && lifeStatus === "scheduled" && (
        <section
          className="glass-card border-cprimary/40 px-4 py-4"
          style={{ background: "color-mix(in srgb, var(--primary) 8%, var(--card))" }}
        >
          {myParticipation.status === "pending" && me?.userRole === "boss" ? (
            <div className="flex items-center gap-2">
              <span className="flex min-h-[36px] items-center gap-1.5 rounded-full bg-csuccess/10 px-3 py-1.5 text-[13px] font-extrabold text-csuccess">
                <ShieldCheck size={14} />
                حضور شما همیشه تأیید است — نیازی به ثبت پاسخ نیست
              </span>
            </div>
          ) : myParticipation.status === "pending" ? (
            <>
              <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-cprimary">
                <CheckCircle2 size={17} />
                تایید حضور
              </h3>
              <p className="mt-1.5 text-[13.5px] font-bold text-csoft">
                آیا در این رویداد شرکت می‌کنید؟
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => {
                    respondToMeeting(meeting.id, "accepted");
                    toast.success("حضور شما ثبت شد");
                  }}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-csuccess text-[14px] font-extrabold text-white transition-transform active:scale-95"
                >
                  <CheckCircle2 size={15} />
                  تایید حضور
                </button>
                <button
                  onClick={() => {
                    respondToMeeting(meeting.id, "declined");
                    toast.info("عدم حضور شما ثبت شد", { description: "به مسئول رویداد اطلاع داده شد." });
                  }}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-cdanger text-[14px] font-extrabold text-cdanger transition-transform active:scale-95"
                >
                  <XCircle size={15} />
                  اعلام عدم حضور
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span
                className={
                  "flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-extrabold " +
                  (myParticipation.status === "accepted"
                    ? "bg-csuccess/10 text-csuccess"
                    : "bg-cdanger/10 text-cdanger")
                }
              >
                {myParticipation.status === "accepted" ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                {myParticipation.status === "accepted" ? "حضور شما تایید است" : "عدم حضور شما ثبت شده"}
              </span>
            </div>
          )}
        </section>
      )}
    </>
  );
}

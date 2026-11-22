"use client";

// بج وضعیت رویداد — از MeetingsTab جدا شده (طرح تقسیم، ردیف ۶)؛ export عمومی قبلی حفظ شده است
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { MEETING_STATUS_META, type Meeting, type MeetingStatus } from "@/lib/types";
/** ظاهر بج وضعیت — هماهنگ با موبایل (MeetingCard / MeetingDetailScreen) */
const STATUS_BADGE: Record<MeetingStatus, { cls: string; icon: React.ElementType }> = {
  scheduled: { cls: "border border-cborder bg-ccard2 text-csoft", icon: Clock3 },
  done: { cls: "border border-csuccess/30 bg-csuccess/10 text-csuccess", icon: CheckCircle2 },
  cancelled: { cls: "border border-cdanger/30 bg-cdanger/10 text-cdanger", icon: XCircle },
};

/** بج وضعیت رویداد — سه‌حالته با آیکن + متن (تمایز فقط با رنگ نیست) */
export function MeetingStatusBadge({
  status,
  reason,
}: {
  status: Meeting["status"];
  reason?: string | null;
}) {
  const st: MeetingStatus = status ?? "scheduled";
  const meta = MEETING_STATUS_META[st];
  const { icon: Icon, cls } = STATUS_BADGE[st];
  return (
    <span
      title={st === "cancelled" && reason ? `علت لغو: ${reason}` : meta.hint}
      className={"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold " + cls}
    >
      <Icon size={11.5} aria-hidden />
      {meta.label}
    </span>
  );
}

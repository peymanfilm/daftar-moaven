// محاسبهٔ وضعیت رویداد نسبت به «الان» — استخراج از DashboardScreen/MeetingCard/WeekView/StatusScreen
import { useMemo } from "react";
import { isPrayerMeeting, type Meeting } from "@/lib/types";
import { fmtTime } from "@/lib/format";

export type MeetingStatus = "past" | "ongoing" | "upcoming" | "free";

export interface MeetingStatusInfo {
  status: MeetingStatus;
  label: string;
  isPrayer: boolean;
  ongoing: boolean;
  past: boolean;
}

/**
 * وضعیت یک رویداد در یک تاریخ خاص نسبت به دقیقهٔ فعلی.
 * - past: Sessions that have ended
 * - ongoing: Sessions currently in progress
 * - upcoming: Sessions that haven't started yet
 * - free: No meeting (gap)
 */
export function useMeetingStatus(
  meeting: Meeting | null,
  nowMin: number,
  isToday: boolean,
): MeetingStatusInfo {
  return useMemo(() => {
    if (!meeting) {
      return {
        status: "free",
        label: "بدون رویداد",
        isPrayer: false,
        ongoing: false,
        past: false,
      };
    }

    // «نماز/اذان» (دادهٔ قدیمی) ظاهر مخصوص خودش را دارد؛ بازدید درون‌سازمانی رویداد عادی است
    const isPrayer = isPrayerMeeting(meeting);
    const ongoing = isToday && meeting.start <= nowMin && nowMin < meeting.end;
    const past = isToday && meeting.end <= nowMin;

    let status: MeetingStatus;
    let label: string;

    if (past) {
      status = "past";
      label = "پایان یافته";
    } else if (ongoing) {
      status = "ongoing";
      label = "در جریان";
    } else {
      status = "upcoming";
      label = `شروع ${fmtTime(meeting.start)}`;
    }

    return { status, label, isPrayer, ongoing, past };
  }, [meeting, nowMin, isToday]);
}

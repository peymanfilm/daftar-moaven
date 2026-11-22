"use client";

// فهرست رویدادهای تنظیم‌شده برای مدیرکل انتخاب‌شده — جدا شده از CalendarTab
// به‌صورت مکانیکی (فقط جابجایی کد). state در CalendarTab می‌ماند.

import { CalendarDays, ChevronLeft } from "lucide-react";
import { meetingBadgeLabel, type Meeting } from "@/lib/types";
import { meetingTone } from "@/lib/constants";
import { fmtTime, toFa } from "@/lib/format";
import { fmtJDate } from "@/lib/jalali";
import { EmptyState } from "../ui";

export function CalendarDirectorMeetings({
  directorMeetings,
  openMeeting,
}: {
  directorMeetings: Meeting[];
  openMeeting: (id: string) => void;
}) {
  return (
    <div className="space-y-3 bg-cbg p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold text-ctext">رویدادهای تنظیم‌شده</h3><span className="num text-sm text-cmuted">{toFa(directorMeetings.length)} رویداد</span></div>
      {directorMeetings.length === 0 ? <EmptyState icon={<CalendarDays size={20} />} title="رویداد تنظیم‌شده‌ای برای این مدیر ثبت نشده است" /> : directorMeetings.map((meeting) => {
        const tone = meetingTone(meeting.type);
        return <button key={meeting.id} type="button" onClick={() => openMeeting(meeting.id)} className="flex w-full flex-wrap items-center gap-3 rounded-2xl border border-cborder bg-ccard p-4 text-right transition-colors hover:border-cprimary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cprimary"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cprimary-soft text-cprimary"><CalendarDays size={19} /></span><span className="min-w-0 flex-1"><span className="block break-words text-base font-bold leading-7 text-ctext [overflow-wrap:anywhere]">{meeting.title}</span><span className="num mt-1 block text-xs text-cmuted">{fmtJDate(meeting.dateKey, { withWeekday: true, withYear: true })} · {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}</span></span><span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: tone.soft, color: tone.color }}>{meetingBadgeLabel(meeting.type)}</span><ChevronLeft size={17} className="text-cmuted" /></button>;
      })}
    </div>
  );
}

"use client";

// کارت شناسنامهٔ رویداد — عنوان + وضعیت، شبکهٔ زمان/مکان، شرح/دستور جلسه با گسترش،
// واحدهای سازمانی و پذیرایی. استخراج‌شده به‌صورت مکانیکی از MeetingDetailScreen.

import type { Dispatch, SetStateAction } from "react";
import { CalendarDays, Clock, Coffee, MapPin, Network, ScrollText } from "lucide-react";
import { meetingBadgeLabel, type Meeting, type MeetingStatus } from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import { fmtJFull } from "@/lib/jalali";
import { fmtDuration, fmtTime } from "@/lib/format";
import { LifecycleBadge } from "./meeting-detail/parts";

export function MeetingDetailInfoCard({
  meeting,
  lifeStatus,
  agendaOpen,
  setAgendaOpen,
}: {
  meeting: Meeting;
  lifeStatus: MeetingStatus;
  agendaOpen: boolean;
  setAgendaOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <section className="glass-card px-4 py-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cprimary-soft text-cprimary">
          <CalendarDays size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-extrabold leading-6 text-ctext">{meeting.title}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {/* وضعیت در نگاه اول — کنار عنوان، جمع‌وجور و همیشه با آیکون + متن */}
            <LifecycleBadge status={lifeStatus} />
            <span className="shrink-0 rounded-full bg-ccard2 px-2 py-0.5 text-[11px] font-extrabold text-csoft">
              {meetingBadgeLabel(meeting.type)}
            </span>
          </div>
          {/* شبکهٔ زمان/مکان — فشرده و قابل اسکن */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <CalendarDays size={11} aria-hidden />
                تاریخ
              </p>
              <p className="mt-0.5 text-[12.5px] font-extrabold text-ctext">{fmtJFull(meeting.dateKey)}</p>
            </div>
            <div className="rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
              <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
                <Clock size={11} aria-hidden />
                ساعت
              </p>
              <p className="num mt-0.5 text-[12.5px] font-extrabold text-ctext">
                {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
              </p>
              <p className="num text-[10.5px] font-bold text-cmuted">{fmtDuration(meeting.end - meeting.start)}</p>
            </div>
          </div>
          <div className="mt-2 rounded-xl border border-cborder bg-ccard2 px-2.5 py-2">
            <p className="flex items-center gap-1 text-[10.5px] font-bold text-cmuted">
              <MapPin size={11} aria-hidden />
              مکان
            </p>
            <p className="mt-0.5 text-[13px] font-extrabold text-ctext">{meeting.location}</p>
            {meeting.locationAddress && (
              <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">آدرس: {meeting.locationAddress}</p>
            )}
            {meeting.locationNotes && (
              <p className="mt-0.5 text-[11.5px] font-semibold text-cmuted">{meeting.locationNotes}</p>
            )}
          </div>
        </div>
      </div>

      {/* شرح / دستور جلسه — متن طولانی با گسترش، بدون به‌هم‌ریختگی */}
      {meeting.agenda && (
        <div className="mt-3 rounded-xl border border-cborder bg-ccard px-3 py-2.5">
          <p
            className={
              "flex items-start gap-1.5 text-[13px] font-semibold leading-5 text-csoft " +
              (meeting.agenda.length > 180 && !agendaOpen ? "line-clamp-3" : "")
            }
          >
            <ScrollText size={14} className="mt-0.5 shrink-0 text-cmuted" aria-hidden />
            <span>
              <span className="font-extrabold text-ctext">دستور جلسه: </span>
              {meeting.agenda}
            </span>
          </p>
          {meeting.agenda.length > 180 && (
            <button
              onClick={() => setAgendaOpen((v) => !v)}
              className="mt-1 cursor-pointer text-[12px] font-extrabold text-cprimary"
              aria-expanded={agendaOpen}
            >
              {agendaOpen ? "نمایش کمتر" : "ادامهٔ متن"}
            </button>
          )}
        </div>
      )}

      {/* واحدهای سازمانی */}
      {Boolean(meeting.organizerUnitName || meeting.hostUnitName || (meeting.relatedUnitNames && meeting.relatedUnitNames.length > 0)) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Network size={13} className="text-cmuted" aria-hidden />
          {meeting.organizerUnitName && (
            <span className="rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft">
              برگزارکننده: {meeting.organizerUnitName}
            </span>
          )}
          {meeting.hostUnitName && (
            <span className="rounded-full border border-cborder bg-ccard2 px-2.5 py-1 text-[11px] font-bold text-csoft">
              میزبان: {meeting.hostUnitName}
            </span>
          )}
          {(meeting.relatedUnitNames ?? []).map((n) => (
            <span key={n} className="rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[11px] font-bold text-cprimary">
              {n}
            </span>
          ))}
        </div>
      )}

      {/* پذیرایی */}
      {meeting.mealEnabled && (
        <p className="mt-3 flex items-center gap-1.5 rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-2.5 text-[13px] font-semibold text-cwarn">
          <Coffee size={14} className="shrink-0" aria-hidden />
          همراه با وعدهٔ غذایی: <span className="font-extrabold">{MEAL_TYPE_LABEL[meeting.mealType ?? "other"]}</span>
          {meeting.mealNotes ? ` — ${meeting.mealNotes}` : ""}
        </p>
      )}
    </section>
  );
}

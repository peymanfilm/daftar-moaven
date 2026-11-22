"use client";

// بخش شناسنامه و شمارش معکوس دیالوگ جزئیات رویداد — جداشده از MeetingDetailDialog (حرکت صرف کد؛ بدون تغییر رفتار)

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Clock3,
  Coffee,
  MapPin,
  Network,
  ScrollText,
  Timer,
  XCircle,
} from "lucide-react";
import { MEETING_STATUS_META, type Meeting, type MeetingStatus } from "@/lib/types";
import { MEAL_TYPE_LABEL, toFa } from "@/lib/sms-templates";
import { meetingTone } from "@/lib/constants";
import { fmtJFull } from "@/lib/jalali";
import { fmtCountdownLong, fmtDuration, fmtTime } from "@/lib/format";
import { Badge } from "../ui";

export function MeetingSummarySection({
  meeting,
  tone,
  st,
  isToday,
  cancelled,
  started,
  ended,
  remaining,
  relatedNames,
  isJoint,
}: {
  meeting: Meeting;
  tone: ReturnType<typeof meetingTone>;
  st: MeetingStatus;
  isToday: boolean;
  cancelled: boolean;
  started: boolean;
  ended: boolean;
  remaining: number;
  relatedNames: string[];
  // نوعِ عبارت اصلی در MeetingDetailDialog: relatedNames.length > 0 || (واحدها && واحدها && مقایسه)
  isJoint: string | boolean | null | undefined;
}) {
  return (
    <>
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: tone.soft, color: tone.color }}
          >
            <CalendarDays size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold leading-6">{meeting.title}</h2>
            <p className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] font-bold text-cmuted">
              <span className="flex items-center gap-1">
                <CalendarDays size={13} /> {fmtJFull(meeting.dateKey)}
              </span>
              <span className="flex items-center gap-1">
                <Clock size={13} /> {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
              </span>
              <span className="flex items-center gap-1">
                <Timer size={13} /> {fmtDuration(meeting.end - meeting.start)}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <StatusBadge status={st} reason={meeting.cancelReason} />
            {isToday && st === "scheduled" && <Badge tone="primary">امروز</Badge>}
          </div>
        </div>

        {/* شرح / دستور جلسه */}
        {meeting.agenda && (
          <p className="mt-3 flex items-start gap-1.5 rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[13px] font-semibold leading-5 text-csoft">
            <ScrollText size={14} className="mt-0.5 shrink-0 text-cmuted" aria-hidden />
            <span>
              <span className="font-extrabold text-ctext">دستور جلسه: </span>
              {meeting.agenda}
            </span>
          </p>
        )}

        <div className="mt-3 grid gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-2">
          <p className="flex items-start gap-1.5">
            <MapPin size={13} className="mt-0.5 shrink-0 text-cmuted" />
            <span>
              {meeting.location || "—"}
              {meeting.locationAddress && (
                <span className="block text-[12px] text-cmuted">آدرس: {meeting.locationAddress}</span>
              )}
              {meeting.locationNotes && (
                <span className="block text-[12px] text-cmuted">{meeting.locationNotes}</span>
              )}
            </span>
          </p>
          {meeting.missionId && (
            <p className="flex items-center gap-1.5 sm:col-span-2">
              <MapPin size={13} className="shrink-0 text-cmuted" />
              پیوند ماموریت: {meeting.missionId}
            </p>
          )}
        </div>

        {/* واحدهای سازمانی */}
        {(meeting.organizerUnitName || meeting.hostUnitName || relatedNames.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Network size={13} className="text-cmuted" aria-hidden />
            {meeting.organizerUnitName && (
              <span className="rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11.5px] font-bold text-csoft">
                برگزارکننده: {meeting.organizerUnitName}
              </span>
            )}
            {meeting.hostUnitName && (
              <span className="rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11.5px] font-bold text-csoft">
                میزبان: {meeting.hostUnitName}
              </span>
            )}
            {relatedNames.map((n) => (
              <span key={n} className="rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[11.5px] font-bold text-cprimary">
                {n}
              </span>
            ))}
            {isJoint && <Badge tone="primary">جلسهٔ مشترک</Badge>}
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

        {cancelled && meeting.cancelReason && (
          <p className="mt-2.5 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5 text-[13px] font-semibold leading-5 text-cdanger">
            علت لغو: {meeting.cancelReason}
          </p>
        )}
        {st === "done" && (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-xl border border-csuccess/40 bg-csuccess/10 px-3 py-2.5 text-[13px] font-semibold leading-5 text-csuccess">
            <CheckCircle2 size={15} className="shrink-0" />
            این رویداد برگزار و تمام شده است — در آمار «انجام شد» شمرده می‌شود.
          </p>
        )}

        {/* شمارش معکوس زنده — هماهنگ با موبایل (مبنای تاریخ واقعی رویداد) */}
        {st === "scheduled" && (
          <div
            className="mt-3 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
            style={{
              borderColor:
                started && !ended
                  ? "color-mix(in srgb, var(--success) 40%, transparent)"
                  : "color-mix(in srgb, var(--primary) 40%, transparent)",
              background:
                started && !ended
                  ? "color-mix(in srgb, var(--success) 8%, var(--card))"
                  : "color-mix(in srgb, var(--primary) 8%, var(--card))",
            }}
            role="status"
          >
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[13.5px] font-bold text-csoft">
                {started && !ended && (
                  <span
                    className="pulse-dot h-2 w-2 shrink-0 rounded-full"
                    style={{ background: "var(--success)" }}
                    aria-hidden
                  />
                )}
                {ended
                  ? "این رویداد زمانش گذشته است"
                  : started
                    ? "رویداد در حال برگزاری است"
                    : "زمان مانده تا شروع رویداد"}
              </p>
              <p className="mt-0.5 text-[12px] font-semibold text-cmuted">
                {ended
                  ? "برای ثبت نتیجه از دکمهٔ «انجام شد» استفاده کنید."
                  : started
                    ? "حضار در محل رویداد در حال جمع شدن هستند."
                    : "شمارشگر به‌صورت زنده به‌روزرسانی می‌شود."}
              </p>
            </div>
            <span
              className="num shrink-0 text-[24px] font-extrabold leading-none"
              style={{ color: started && !ended ? "var(--success)" : "var(--primary)" }}
            >
              {ended ? "۰۰:۰۰:۰۰" : started ? "در جریان" : fmtCountdownLong(remaining)}
            </span>
          </div>
        )}
      </section>

      {meeting.type.endsWith("_teaching") && (
        <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
          <h3 className="mb-2 text-[14.5px] font-extrabold">اطلاعات تدریس</h3>
          <div className="grid grid-cols-2 gap-2 text-[13.5px] font-semibold text-csoft sm:grid-cols-4">
            <p>ترم: <span className="num">{meeting.term || "—"}</span></p>
            <p>درس: {meeting.courseName || "—"}</p>
            <p>کلاس: {meeting.className || "—"}</p>
            <p>شماره جلسه: <span className="num">{meeting.sessionNumber ? toFa(meeting.sessionNumber) : "—"}</span></p>
          </div>
        </section>
      )}
    </>
  );
}

/** بج وضعیت — مشترک با MeetingsTab (هماهنگی وب/موبایل الزامی است) */
function StatusBadge({ status, reason }: { status: MeetingStatus; reason?: string | null }) {
  const meta = MEETING_STATUS_META[status];
  const isDone = status === "done";
  const isCancelled = status === "cancelled";
  const cls = isDone
    ? "border border-csuccess/30 bg-csuccess/10 text-csuccess"
    : isCancelled
      ? "border border-cdanger/30 bg-cdanger/10 text-cdanger"
      : "border border-cborder bg-ccard2 text-csoft";
  const Icon = isDone ? CheckCircle2 : isCancelled ? XCircle : Clock3;
  return (
    <span
      title={isCancelled && reason ? `علت لغو: ${reason}` : meta.hint}
      className={"inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold " + cls}
    >
      <Icon size={11.5} aria-hidden />
      {meta.label}
    </span>
  );
}

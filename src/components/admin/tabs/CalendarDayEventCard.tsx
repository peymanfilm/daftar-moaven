"use client";

// کارت رویداد نمای روز — پنج‌ناحیه‌ای (نوار نوع | ساعت | محتوا دوخطی | اشاره‌گر | پیشرفت زنده)؛
// جدا شده از CalendarTab به‌صورت مکانیکی (فقط جابجایی کد). مشتقه‌های هر رویداد (t، Icon،
// ongoing، past، progress، people، guests) عیناً همراه کارت جابجا شده‌اند.

import { CheckCircle2, ChevronLeft, Coffee, MapPin, Timer, UserRound } from "lucide-react";
import { meetingBadgeLabel, type Meeting } from "@/lib/types";
import { MEETING_TYPE_ICONS, meetingTone } from "@/lib/constants";
import { fmtDuration, fmtTime, toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import type { ServerUser } from "@/lib/endpoints";

export function CalendarDayEventCard({
  m,
  isToday,
  nowMin,
  openMeeting,
  users,
}: {
  m: Meeting;
  isToday: boolean;
  nowMin: number;
  openMeeting: (id: string) => void;
  users: ServerUser[];
}) {
  const t = meetingTone(m.type);
  const Icon = MEETING_TYPE_ICONS[m.type];
  const ongoing = isToday && m.start <= nowMin && nowMin < m.end;
  const past = isToday && m.end <= nowMin;
  // درصد گذشتهٔ رویداد در جریان — نوار پیشرفت زنده، هم‌راستا با موبایل
  const progress =
    ongoing && m.end > m.start ? Math.min(100, Math.max(0, ((nowMin - m.start) / (m.end - m.start)) * 100)) : 0;

  const people = m.participants
    .map((p) => users.find((u) => u.id === p.personId))
    .filter((u): u is ServerUser => Boolean(u));
  const guests = m.guests?.length ?? 0;

  return (
    <div>
      <button
        type="button"
        onClick={() => openMeeting(m.id)}
        aria-label={`جزئیات ${m.title} — ${fmtTime(m.start)}`}
        className={
          "group relative flex w-full cursor-pointer items-start gap-3 overflow-hidden rounded-2xl border p-4 text-right transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cprimary " +
          (ongoing ? "" : "hover:border-cprimary/40")
        }
        style={{
          // کارت همیشه زمینهٔ خنثی — رنگ نوع فقط در نوار لبه؛
          // حاشیهٔ رنگی فقط برای رویداد در جریان (هم‌راستا با موبایل)
          borderColor: ongoing ? t.color : "var(--card-border)",
          background: "var(--card-2)",
          opacity: past && !ongoing ? 0.85 : 1,
        }}
      >
        {/* نوار رنگ نوع رویداد */}
        <span
          aria-hidden
          className="absolute inset-y-0 start-0 w-[3px]"
          style={{ background: t.color }}
        />

        {/* ناحیهٔ ساعت — ستون ثابت، وسط‌چین عمودی */}
        <div className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-ccard px-2 py-3">
          <span className="num ltr text-[14.5px] font-extrabold leading-5 text-ctext">
            {fmtTime(m.start)}
          </span>
          <span className="num ltr text-[11.5px] font-semibold leading-4 text-cmuted">
            {fmtTime(m.end)}
          </span>
        </div>

        {/* ناحیهٔ محتوا — دو ردیف منظم و تک‌خطی: عنوان/وضعیت + متادیتا */}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
              style={{ background: t.soft, color: t.color }}
              aria-hidden
            >
              <Icon size={13} />
            </span>
            {/* عنوان تک‌خطی — کوتاه‌شده با «…»؛ متن کامل با title و دیالوگ جزئیات */}
            <span className="min-w-0 flex-1 break-words text-base font-bold leading-7 text-ctext [overflow-wrap:anywhere]" title={m.title}>
              {m.title}
            </span>
            {ongoing && (
              <span
                className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-black"
                style={{
                  background: "color-mix(in srgb, var(--success) 14%, transparent)",
                  color: "var(--success)",
                }}
              >
                <span className="pulse-dot h-1.5 w-1.5 rounded-full" style={{ background: "var(--success)" }} />
                در حال برگزاری
              </span>
            )}
            {m.status === "done" && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-csuccess/12 px-1.5 py-0.5 text-[10.5px] font-black text-csuccess">
                <CheckCircle2 size={10} />
                برگزار شد
              </span>
            )}
            {m.recurring && (
              <span
                className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-bold"
                style={{
                  background: "color-mix(in srgb, var(--indigo) 12%, transparent)",
                  color: "var(--indigo)",
                }}
              >
                تکراری
              </span>
            )}
          </div>

          {/* متادیتا تک‌خطی — هر بخش min-w-0 و کوتاه‌شده؛ شکستن خط نداریم */}
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-cmuted">
            <span
              className="shrink-0 rounded-md px-1.5 py-0.5 font-bold"
              style={{ background: t.soft, color: t.color }}
            >
              {meetingBadgeLabel(m.type)}
            </span>
            {m.location && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin size={11} className="shrink-0" aria-hidden />
                <span className="max-w-[140px] truncate" title={m.location}>
                  {m.location}
                </span>
              </span>
            )}
            <span className="num inline-flex shrink-0 items-center gap-1">
              <Timer size={11} aria-hidden />
              {ongoing ? `${fmtDuration(m.end - nowMin)} تا پایان` : fmtDuration(m.end - m.start)}
            </span>
            {people.length > 0 && (
              <span className="num inline-flex shrink-0 items-center gap-1">
                <span className="flex items-center -space-x-1.5 space-x-reverse" aria-hidden>
                  {people.slice(0, 3).map((u) => (
                    <Avatar
                      key={u.id}
                      name={u.name}
                      color={u.color ?? "var(--primary)"}
                      src={u.photo ?? undefined}
                      size={16}
                      ring="var(--card-2)"
                    />
                  ))}
                </span>
                {toFa(people.length)} نفر
              </span>
            )}
            {guests > 0 && (
              <span className="num inline-flex shrink-0 items-center gap-1">
                <UserRound size={11} aria-hidden />
                {toFa(guests)} مهمان
              </span>
            )}
            {m.mealEnabled && (
              <span className="inline-flex shrink-0 items-center gap-1 text-cwarn">
                <Coffee size={11} aria-hidden />
                پذیرایی
              </span>
            )}
            {m.courseName && (
              <span className="max-w-[120px] truncate" title={m.courseName}>
                {m.courseName}
              </span>
            )}
          </div>
        </div>

        {/* ناحیهٔ اشاره‌گر — نشان ثابت «ورود به جزئیات» */}
        <ChevronLeft
          size={16}
          className="shrink-0 self-center text-cmuted transition-transform group-hover:-translate-x-0.5"
          aria-hidden
        />

        {/* نوار پیشرفت زندهٔ رویداد در جریان — هم‌راستا با موبایل */}
        {ongoing && (
          <div
            className="absolute inset-x-0 bottom-0 h-[3px]"
            style={{ background: t.line }}
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="پیشرفت رویداد"
          >
            <div
              className="h-full transition-[width] duration-1000"
              style={{ width: `${progress}%`, background: t.color }}
            />
          </div>
        )}
      </button>
    </div>
  );
}

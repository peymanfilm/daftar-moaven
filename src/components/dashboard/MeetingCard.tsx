"use client";

// کارت رویداد — ری‌دیزاین با اسکیل UI UX Pro Max (نصب‌شده در .agents/skills):
// اصول به‌کاررفته از جست‌وجوهای اسکیل:
//  - آناتومی کارت با شبکهٔ ثابت: «ستون زمان» (عرض ثابت) + «ستون محتوا» با ردیف‌های
//    تک‌معنا — هر ردیف فقط یک گروه معنایی دارد: هدر نوع/وضعیت، عنوان، زمینه، مخاطبان
//  - نزدیکی (Proximity): همهٔ داده‌های زمانی (شروع/پایان/باقی‌مانده) در ستون زمان
//    جمع شده‌اند؛ مدت رویداد در ردیف زمینه کنار مکان — نه پخش در یک ردیف شلوغ
//  - فاصلهٔ لمسی (Touch Spacing): ≥۳۲px برای دکمه‌های درون‌ردیفی و گپ ≥۸px بین اهداف لمسی
//  - برش متن (Truncation): عنوان تا دو خط با line-clamp + متن کامل در صفحهٔ جزئیات
//  - خوانایی: مقیاس تایپ منظم (۱۵.۵ عنوان / ۱۲ زمینه / ۱۰.۵-۱۱ نشانه‌ها)
// زبان طراحی تخت: بدون گرادیان، بدون سایه | تاچ تارگت ≥۴۴px برای دکمه‌های اصلی

import { useEffect } from "react";
import { CheckCircle2, MapPin, Pencil, Users, X, XCircle } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { meetingTone, MEETING_TYPE_ICONS, TYPE_STYLE, CARD_PARTICIPANT_STATUS as P_STATUS } from "@/lib/constants";
import { meetingBadgeLabel, MEETING_STATUS_META, type MeetingStatus } from "@/lib/types";
import { PrayerMark } from "./PrayerMark";
import { pushBackHandler } from "@/lib/back-handler";
import { useMeetingStatus } from "@/hooks/use-meeting-status";
import { dayKeyInTz } from "@/lib/now";

export function MeetingCard({
  m,
  isToday,
  nowMin,
  onOpen,
  onShowMembers,
  onEdit,
}: {
  m: Meeting;
  isToday: boolean;
  nowMin: number;
  onOpen: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
  onEdit?: (m: Meeting) => void;
}) {
  const personById = usePersonLookup();
  const tone = meetingTone(m.type);
  const TypeIcon = MEETING_TYPE_ICONS[m.type] ?? MEETING_TYPE_ICONS.internal_deputy;
  const { isPrayer, ongoing } = useMeetingStatus(m, nowMin, isToday);
  const ended = m.dateKey < dayKeyInTz(new Date()) || (isToday && m.end <= nowMin);
  // وضعیت چرخهٔ عمر — انجام‌شده کم‌رنگ اما خوانا؛ لغوشده با خط خوردگی عنوان
  const lifeStatus: MeetingStatus = m.status ?? "scheduled";
  const isDone = lifeStatus === "done";
  const isCancelled = lifeStatus === "cancelled";
  const typeLabel = TYPE_STYLE[m.type]?.short ?? meetingBadgeLabel(m.type);

  // درصد گذشتهٔ رویداد در جریان — برای نوار پیشرفت زنده
  const progress =
    ongoing && m.end > m.start ? Math.min(100, Math.max(0, ((nowMin - m.start) / (m.end - m.start)) * 100)) : 0;

  // زمینهٔ کارت: نماز → سبزِ بازهٔ آزاد | بقیه → کارت خنثی؛ رنگ نوع فقط در هدر/ستون زمان
  // حاشیهٔ رنگی فقط برای رویداد «در جریان» (تأکید واقعی)
  const bg = isPrayer && !ongoing ? "var(--free-soft)" : "var(--card)";
  const border = isPrayer && !ongoing ? "var(--free-border)" : ongoing ? tone.color : "var(--card-border)";
  const accent = isCancelled ? "var(--danger)" : isDone ? "var(--success)" : tone.color;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(m.id)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(m.id);
        }
      }}
      className={
        "relative block w-full min-w-0 cursor-pointer overflow-hidden rounded-2xl border text-right transition-colors hover:border-cprimary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cprimary " +
        (ended || isCancelled ? "opacity-70 " : "")
      }
      style={{ background: bg, borderColor: border }}
      aria-label={`${m.title}، ${fmtTime(m.start)} تا ${fmtTime(m.end)}`}
    >
      {/* نوار رنگ معنایی — لبهٔ راست (آغاز در RTL): در جریان = رنگ نوع | لغو = قرمز | انجام = سبز */}
      <span className="absolute inset-y-0 right-0 w-[3px]" style={{ background: accent }} aria-hidden />

      <div className="flex items-stretch">
        {/* ستون زمان — عرض ثابت برای نظم شبکه؛ همهٔ داده‌های زمانی فقط اینجا */}
        <div
          className="flex w-[64px] shrink-0 flex-col items-center justify-start gap-2 border-l border-cborder bg-ccard2 px-1 py-5 sm:w-[88px]"
        >
          <span dir="ltr" className="num text-base font-bold leading-none text-ctext">
            {fmtTime(m.start)}
          </span>
          <span className="num text-[10.5px] font-bold leading-none text-cmuted">
            تا <span dir="ltr">{fmtTime(m.end)}</span>
          </span>
          {ongoing && (
            <span
              className="num mt-0.5 max-w-full truncate rounded-full px-1.5 py-1 text-[10px] font-extrabold leading-none"
              style={{ background: tone.soft, color: tone.color }}
            >
              {fmtDuration(m.end - nowMin)} مانده
            </span>
          )}
        </div>

        {/* جداکنندهٔ ستون‌ها — خط ظریف برای تفکیک دو ناحیه */}

        {/* ستون محتوا — ردیف‌های تک‌معنا با فاصلهٔ یکنواخت */}
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5">
          {/* ردیف ۱ (هدر): نوع رویداد + «با رئیس» — وضعیت در لبهٔ مقابل */}
          <div className="flex min-h-[24px] flex-wrap items-center gap-1.5">
            <span
              className="flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-lg"
              style={{ background: tone.soft, color: tone.color }}
              aria-hidden
            >
              <TypeIcon size={13} strokeWidth={2} />
            </span>
            <span className="min-w-0 truncate text-[12px] font-extrabold" style={{ color: tone.color }}>
              {typeLabel}
            </span>
            {m.owners.includes("boss") && (
              <span className="shrink-0 rounded-full border border-cprimary/20 bg-cprimary-soft px-1.5 py-0.5 text-[10.5px] font-bold leading-none text-cprimary">
                با رئیس
              </span>
            )}
            <span className="min-w-1 flex-1" />
            <StatusChip
              ongoing={ongoing}
              isPrayer={isPrayer}
              color={tone.color}
              soft={tone.soft}
              label={typeLabel}
              lifeStatus={lifeStatus}
            />
          </div>

          {/* ردیف ۲: عنوان — تا دو خط؛ متن کامل در صفحهٔ جزئیات در دسترس است */}
          <h3
            className={
              "min-w-0 break-words text-base font-bold leading-7 text-ctext [overflow-wrap:anywhere] " +
              (isCancelled ? "line-through decoration-cdanger/60" : "")
            }
          >
            {isPrayer && (
              <span className="me-1 inline-flex translate-y-px align-middle" aria-hidden>
                <PrayerMark size={12} />
              </span>
            )}
            {m.title}
          </h3>

          {/* ردیف ۳ (زمینه): مکان + مدت — داده‌های توصیفی کنار هم؛ در جریان، مدت در ستون زمان است */}
          {(m.location || !ongoing) && (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-csoft">
              {m.location && (
                <span className="flex min-w-0 items-center gap-1">
                  <MapPin size={11} className="shrink-0 text-cmuted" aria-hidden />
                  <span className="truncate">{m.location}</span>
                </span>
              )}
              {m.location && !ongoing && <span className="h-2.5 w-px shrink-0 bg-cborder" aria-hidden />}
              {!ongoing && <span className="num shrink-0 text-cmuted">{fmtDuration(m.end - m.start)}</span>}
            </div>
          )}

          {/* ردیف ۴ (مخاطبان): آواتارها + شمارش — ویرایش سریع در لبهٔ مقابل با هدف لمس کامل */}
          <div className="mt-1 flex min-h-11 items-center gap-2 border-t border-cborder pt-2">
            {m.participants.length > 0 ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onShowMembers(m);
                }}
                className="flex min-h-11 shrink-0 cursor-pointer items-center transition-opacity active:opacity-60"
                aria-label={"اعضای رویداد، " + toFa(m.participants.length) + " نفر"}
              >
                <span className="flex items-center">
                  {m.participants.slice(0, 4).map((p, i) => {
                    const person = personById(p.personId);
                    return (
                      <span key={p.personId} className="relative" style={{ marginInlineStart: i === 0 ? 0 : -7, zIndex: 10 - i }}>
                        <Avatar name={person.name} color={person.color} src={person.photo} size={22} ring={bg} />
                      </span>
                    );
                  })}
                  {m.participants.length > 4 && (
                    <span
                      className="num relative flex h-[22px] items-center justify-center rounded-full border-2 px-1 text-[10px] font-extrabold leading-none"
                      style={{ marginInlineStart: -7, borderColor: bg, background: tone.soft, color: tone.color, minWidth: 22, zIndex: 0 }}
                    >
                      +{toFa(m.participants.length - 4)}
                    </span>
                  )}
                </span>
                <span className="num ms-1.5 text-[11.5px] font-bold text-cmuted">
                  {toFa(m.participants.length)} نفر
                </span>
              </button>
            ) : (
              <span className="flex items-center gap-1 text-[11.5px] font-bold text-cmuted">
                <Users size={12} aria-hidden />
                بدون عضو ثبت‌شده
              </span>
            )}
            <span className="flex-1" />
            {onEdit && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(m);
                }}
                className="-me-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-cmuted transition-colors hover:bg-ccard2 hover:text-cprimary active:scale-90"
                aria-label={"ویرایش سریع " + m.title}
              >
                <Pencil size={13} />
              </button>
            )}
          </div>

          {/* نوار پیشرفت زندهٔ رویداد در جریان — همیشه آخرین ردیف محتوا */}
          {ongoing && (
            <div
              className="mt-0.5 h-[4px] overflow-hidden rounded-full"
              style={{ background: tone.line }}
              role="progressbar"
              aria-valuenow={Math.round(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="پیشرفت رویداد"
            >
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${progress}%`, background: tone.color }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------- شیت اعضای رویداد (لمس آواتارها) ----------------

// چیپ وضعیت کارت: «انجام شد» / «لغو شد» / «در جریان» / «نماز» / برچسب نوع — استخراج‌شده برای خوانایی
// همهٔ چیپ‌ها ملایم‌اند (زمینهٔ کم‌رنگ + متن رنگی) تا فهرست اغراق رنگی نداشته باشد؛
// قرمز فقط برای «لغو شد» (هشدار واقعی) به‌کار می‌رود
function StatusChip({
  ongoing,
  isPrayer,
  color,
  soft,
  label,
  lifeStatus,
}: {
  ongoing: boolean;
  isPrayer: boolean;
  color: string;
  soft: string;
  label: string;
  lifeStatus: MeetingStatus;
}) {
  // چیپ در عرض تنگ (۳۶۰px) باید بتواند جمع شود — وگرنه از لبهٔ کارت بیرون می‌زند و بریده می‌شود
  const cls =
    "min-w-0 max-w-full truncate rounded-md px-1.5 py-[2.5px] text-[11px] font-extrabold leading-none";
  // وضعیت چرخهٔ عمر اولویت دارد — نتیجهٔ رویداد مهم‌تر از نوع آن است
  if (lifeStatus === "done") {
    return (
      <span
        className={"flex items-center gap-1 " + cls}
        style={{ background: "color-mix(in srgb, var(--success) 14%, transparent)", color: "var(--success)" }}
      >
        <CheckCircle2 size={11} aria-hidden />
        {MEETING_STATUS_META.done.label}
      </span>
    );
  }
  if (lifeStatus === "cancelled") {
    return (
      <span
        className={"flex items-center gap-1 " + cls}
        style={{ background: "color-mix(in srgb, var(--danger) 14%, transparent)", color: "var(--danger)" }}
      >
        <XCircle size={11} aria-hidden />
        {MEETING_STATUS_META.cancelled.label}
      </span>
    );
  }
  if (ongoing) {
    // رویداد در جریان — تنها چیپ سبز با نقطهٔ چشمک‌زن؛ نشانهٔ زنده بودن روی کارت
    return (
      <span
        className={"flex items-center gap-1 " + cls}
        style={{
          background: "color-mix(in srgb, var(--success) 14%, transparent)",
          color: "var(--success)",
        }}
      >
        <span className="pulse-dot h-1 w-1 rounded-full" style={{ background: "var(--success)" }} />
        در جریان
      </span>
    );
  }
  if (isPrayer) {
    // چیپ اختصاصی نماز با آیکن ماه و ستاره
    return (
      <span className={"flex items-center gap-1 " + cls} style={{ background: soft, color }}>
        <PrayerMark size={10} color="currentColor" />
        {label}
      </span>
    );
  }
  return (
    <span className={cls} style={{ background: soft, color }}>
      {label}
    </span>
  );
}

export function MemberSheet({ meeting, onClose }: { meeting: Meeting | null; onClose: () => void }) {
  const personById = usePersonLookup();
  // دکمه بازگشت اندروید: شیت باز اول بسته می‌شود (الگوی مشترک Sheet)
  useEffect(() => {
    if (!meeting) return;
    return pushBackHandler(() => {
      onClose();
      return true;
    });
  }, [meeting, onClose]);

  if (!meeting) return null;
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="slide-in absolute inset-x-0 bottom-0 mx-auto flex max-h-[72%] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl border border-b-0 border-cborder bg-[var(--bg)]">
        {/* هدر */}
        <div className="flex items-start justify-between gap-2 border-b border-cborder px-4 pb-3 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[15.5px] font-extrabold text-ctext">اعضای رویداد</h3>
              <span className="num rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[12px] font-extrabold text-cprimary">
                {toFa(meeting.participants.length)} نفر
              </span>
            </div>
            <p className="mt-0.5 truncate text-[12.5px] font-bold text-cmuted">
              {meeting.title} · {fmtTime(meeting.start)} تا {fmtTime(meeting.end)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
            aria-label="بستن"
          >
            <X size={15} />
          </button>
        </div>
        {/* فهرست اعضا با عکس */}
        <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-1">
          {meeting.participants.map((p) => {
            const person = personById(p.personId);
            const st = P_STATUS[p.status];
            return (
              <div key={p.personId} className="flex items-center gap-2.5 border-b border-cborder py-2.5 last:border-b-0">
                <Avatar name={person.name} color={person.color} src={person.photo} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px] font-extrabold leading-5 text-ctext">{person.name}</div>
                  <div className="truncate text-[12.5px] font-bold text-cmuted">{person.role}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[11.5px] font-extrabold" style={{ color: st.color }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: st.color }} />
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

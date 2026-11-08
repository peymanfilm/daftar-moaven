"use client";

// کارت رویداد (تخت، کنتراست بالا) + شیت اعضای رویداد — کارساز
//  - tap آرام: باز شدن کارت برای نمایش اطلاعات بیشتر
//  - tap دوم یا timeout: باز شدن صفحه جزئیات

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, MapPin, X, ChevronDown, ChevronUp, Users, Pencil, XCircle } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { TYPE_STYLE, CARD_PARTICIPANT_STATUS as P_STATUS } from "@/lib/constants";
import { meetingBadgeLabel, MEETING_STATUS_META, type MeetingStatus } from "@/lib/types";
import { PrayerMark } from "./PrayerMark";
import { pushBackHandler } from "@/lib/back-handler";
import { useMeetingStatus } from "@/hooks/use-meeting-status";

/** مدت انیمیشن expand (ms) */
const EXPAND_DURATION = 250;
/** زمان قبل از باز شدن خودکار صفحه جزئیات (ms) */
const AUTO_OPEN_DELAY = 2000;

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
  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal_deputy;
  const { isPrayer, ongoing, past } = useMeetingStatus(m, nowMin, isToday);
  // وضعیت چرخهٔ عمر — انجام‌شده کم‌رنگ اما خوانا؛ لغوشده با خط خوردگی عنوان
  const lifeStatus: MeetingStatus = m.status ?? "scheduled";
  const isDone = lifeStatus === "done";
  const isCancelled = lifeStatus === "cancelled";

  const [isExpanded, setIsExpanded] = useState(false);
  const expandTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // پاک کردن timeout وقتی کامپوننت unmount می‌شود
  useEffect(() => {
    return () => {
      if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
    };
  }, []);

  // باز شدن آرام کارت با tap
  const handleTap = () => {
    if (isExpanded) {
      // اگر قبلاً باز است، صفحه جزئیات را باز کن
      if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
      onOpen(m.id);
    } else {
      // اولین tap: آروم باز کن
      setIsExpanded(true);
      // بعد از delay، خودکار صفحه جزئیات را باز کن
      expandTimeoutRef.current = setTimeout(() => {
        onOpen(m.id);
      }, AUTO_OPEN_DELAY);
    }
  };

  // بستن expand با swipe down یا دکمه
  const handleCollapse = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (expandTimeoutRef.current) clearTimeout(expandTimeoutRef.current);
    setIsExpanded(false);
  };

  return (
    <button
      onClick={handleTap}
      className={
        "relative block w-full overflow-hidden rounded-2xl border text-right transition-all duration-300 cursor-pointer " +
        (past || isDone ? "opacity-70 saturate-[.65] " : "") +
        (isCancelled ? "opacity-60 " : "") +
        (ongoing ? "" : isDone ? "border-csuccess/30 " : isCancelled ? "border-cdanger/30 " : "border-cborder ") +
        (isExpanded
          ? "bg-ccard border-cprimary/30 shadow-sm"
          : "bg-ccard2")
      }
      style={
        ongoing && !isExpanded
          ? { borderColor: st.bg }
          : isPrayer && !isExpanded
            ? { borderColor: "var(--free-border)", background: "var(--free-soft)" }
            : undefined
      }
      aria-label={m.title}
    >
      {/* نوار رنگی نوع رویداد — لبهٔ راست (شروع در RTL) */}
      <span className="absolute inset-y-0 right-0 w-1" style={{ background: isExpanded ? "var(--cprimary)" : st.bg }} />

      {/* محتوای کارت */}
      <div className="px-3.5 py-2.5">
        {/* ردیف ساعت + چیپ نوع/وضعیت */}
        <div className="flex items-center justify-between gap-2">
          <span className={"num whitespace-nowrap text-[14px] font-extrabold leading-[18px] text-ctext"}>
            {fmtTime(m.start)} تا {fmtTime(m.end)}
          </span>
          <StatusChip
            ongoing={ongoing}
            isPrayer={isPrayer}
            solid={st.bg}
            label={meetingBadgeLabel(m.type)}
            lifeStatus={lifeStatus}
          />
        </div>

        {/* عنوان */}
        <div className="mt-1 flex items-center gap-1.5">
          {isPrayer && <PrayerMark size={13} />}
          <div className="min-w-0 flex-1 truncate text-[16px] font-bold leading-6 text-ctext">
            <span className={isCancelled ? "line-through decoration-cdanger/60" : ""}>{m.title}</span>
          </div>
          {m.owners.includes("boss") && (
            <span className="text-[11px] font-bold text-cdanger bg-cdanger/10 rounded-full px-2 py-0.5 whitespace-nowrap border border-cdanger/20 flex-shrink-0">
              با رئیس
            </span>
          )}
        </div>

        {/* اطلاعات پایه */}
        <div className="mt-1.5 flex items-center gap-2 text-[12.5px] font-semibold text-cmuted">
          {m.participants.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onShowMembers(m);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onShowMembers(m);
                }
              }}
              className="flex shrink-0 items-center cursor-pointer"
              aria-label={"اعضای رویداد، " + toFa(m.participants.length) + " نفر"}
            >
              {m.participants.slice(0, 4).map((p, i) => {
                const person = personById(p.personId);
                return (
                  <span key={p.personId} className="relative" style={{ marginInlineStart: i === 0 ? 0 : -8, zIndex: 10 - i }}>
                    <Avatar name={person.name} color={person.color} src={person.photo} size={26} ring="var(--card-2)" />
                  </span>
                );
              })}
              {m.participants.length > 4 && (
                <span
                  className="num relative flex h-[26px] items-center justify-center rounded-full border-2 bg-cprimary-soft px-1 text-[12px] font-extrabold leading-none text-cprimary"
                  style={{ marginInlineStart: -8, borderColor: "var(--card-2)", minWidth: 26, zIndex: 0 }}
                >
                  +{toFa(m.participants.length - 4)}
                </span>
              )}
            </span>
          )}
          {m.location ? (
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <MapPin size={11} className="shrink-0" />
              <span className="truncate">{m.location}</span>
            </span>
          ) : (
            <span className="flex-1" />
          )}
          <span className="num flex shrink-0 items-center gap-1">
            <Clock size={11} />
            {fmtDuration(m.end - m.start)}
          </span>
        </div>

        {/* اطلاعات اضافی که با expand نمایش داده می‌شود */}
        <div
          className="overflow-hidden transition-all duration-300 ease-out"
          style={{
            maxHeight: isExpanded ? 200 : 0,
            opacity: isExpanded ? 1 : 0,
          }}
        >
          <div className="mt-3 pt-3 border-t border-cborder/50 space-y-2">
            {/* دکمه‌های اقدام سریع */}
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onShowMembers(m);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-cprimary-soft px-3 py-1.5 text-[13px] font-semibold text-cprimary transition-all duration-200 active:scale-95 cursor-pointer"
              >
                <Users size={12} />
                {toFa(m.participants.length)} شرکت‌کننده
              </button>
              {onEdit && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(m);
                  }}
                  className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-cborder bg-ccard2 px-3 py-1.5 text-[13px] font-semibold text-csoft transition-all duration-200 hover:border-cprimary/50 hover:text-cprimary active:scale-95 cursor-pointer"
                  aria-label={"ویرایش سریع " + m.title}
                >
                  <Pencil size={12} />
                  ویرایش
                </button>
              )}
              {m.location && (
                <span className="flex items-center gap-1 text-[12.5px] text-cmuted">
                  <MapPin size={11} />
                  {m.location}
                </span>
              )}
            </div>

            {/* نشانگر ادامه */}
            <button
              onClick={handleCollapse}
              className="flex w-full items-center justify-center gap-1 py-1 text-[12px] text-cmuted transition-colors duration-200 cursor-pointer hover:text-cprimary"
            >
              <ChevronUp size={14} />
              بستن
            </button>
          </div>
        </div>

        {/* نشانگر expand که در حالت فشرده نشان داده می‌شود */}
        {!isExpanded && (
          <div className="mt-2 flex items-center justify-center gap-1 py-1 border-t border-cborder/30">
            <ChevronDown size={14} className="text-cmuted/50" />
          </div>
        )}
      </div>
    </button>
  );
}

// ---------------- شیت اعضای رویداد (لمس علامت +) ----------------

// چیپ وضعیت کارت: «انجام شد» / «انجام نشد» / «در جریان» / «نماز» / برچسب نوع — استخراج‌شده برای خوانایی
function StatusChip({
  ongoing,
  isPrayer,
  solid,
  label,
  lifeStatus,
}: {
  ongoing: boolean;
  isPrayer: boolean;
  solid: string;
  label: string;
  lifeStatus: MeetingStatus;
}) {
  const cls = "shrink-0 rounded-md px-1.5 py-[3px] text-[11.5px] font-extrabold leading-none text-white";
  // وضعیت چرخهٔ عمر اولویت دارد — نتیجهٔ رویداد مهم‌تر از نوع آن است
  if (lifeStatus === "done") {
    return (
      <span className={"flex items-center gap-1 " + cls} style={{ background: "var(--success)" }}>
        <CheckCircle2 size={11} aria-hidden />
        {MEETING_STATUS_META.done.label}
      </span>
    );
  }
  if (lifeStatus === "cancelled") {
    return (
      <span className={"flex items-center gap-1 " + cls} style={{ background: "var(--danger)" }}>
        <XCircle size={11} aria-hidden />
        {MEETING_STATUS_META.cancelled.label}
      </span>
    );
  }
  if (ongoing) {
    return (
      <span className={"flex items-center gap-1 " + cls} style={{ background: solid }}>
        <span className="pulse-dot h-1 w-1 rounded-full bg-white" />
        در جریان
      </span>
    );
  }
  if (isPrayer) {
    // چیپ اختصاصی نماز با آیکن ماه و ستاره
    return (
      <span className={"flex items-center gap-1 " + cls} style={{ background: solid }}>
        <PrayerMark size={10} color="currentColor" />
        {label}
      </span>
    );
  }
  return (
    <span className={cls} style={{ background: solid }}>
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

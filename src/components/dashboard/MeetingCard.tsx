"use client";

// کارت جلسه (تخت، کنتراست بالا) + شیت اعضای جلسه — میزکار

import { useEffect } from "react";
import { Clock, MapPin, X } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { usePersonLookup } from "@/hooks/use-people";
import { Avatar } from "@/components/app/Avatar";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { TYPE_STYLE, CARD_PARTICIPANT_STATUS as P_STATUS } from "@/lib/constants";
import { PrayerMark } from "./PrayerMark";
import { pushBackHandler } from "@/lib/back-handler";
import { useMeetingStatus } from "@/hooks/use-meeting-status";

export function MeetingCard({
  m,
  isToday,
  nowMin,
  onOpen,
  onShowMembers,
}: {
  m: Meeting;
  isToday: boolean;
  nowMin: number;
  onOpen: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
}) {
  const personById = usePersonLookup();
  const st = TYPE_STYLE[m.type] ?? TYPE_STYLE.internal;
  const { isPrayer, ongoing, past } = useMeetingStatus(m, nowMin, isToday);

  return (
    <button
      onClick={() => onOpen(m.id)}
      className={
        "relative block w-full overflow-hidden rounded-2xl border bg-ccard2 px-3.5 py-2.5 text-right transition-all active:scale-[0.985] " +
        (past ? "opacity-55 saturate-[.5] " : "") +
        (ongoing ? "" : "border-cborder")
      }
      style={
        ongoing
          ? { borderColor: st.solid }
          : isPrayer
            ? // نشانگر خاص نماز: حاشیهٔ خط‌چین سبز + زمینهٔ سبز کم‌رنگ (هم‌زبان با بلوک‌های وقت آزاد)
              { borderColor: "var(--free-border)", background: "var(--free-soft)" }
            : undefined
      }
      aria-label={m.title}
    >
      {/* نوار رنگی نوع جلسه — لبهٔ راست (شروع در RTL) */}
      <span className="absolute inset-y-0 right-0 w-1" style={{ background: st.solid }} />

      {/* ردیف ساعت + چیپ نوع/وضعیت */}
      <div className="flex items-center justify-between gap-2">
        <span className={"num whitespace-nowrap text-[12px] font-extrabold leading-[18px] text-ctext"}>
          {fmtTime(m.start)} تا {fmtTime(m.end)}
        </span>
        <StatusChip ongoing={ongoing} isPrayer={isPrayer} solid={st.solid} short={st.short} />
      </div>

      {/* عنوان — کنتراست بالا روی کارت روشن؛ نماز نشان ماه و ستاره دارد */}
      <div className="mt-1 flex items-center gap-1.5">
        {isPrayer && <PrayerMark size={13} />}
        <div className="min-w-0 truncate text-[14px] font-bold leading-6 text-ctext">{m.title}</div>
        {m.owners.includes("boss") && (
          <span className="text-[9px] font-bold text-cdanger bg-cdanger/10 rounded-full px-2 py-0.5 whitespace-nowrap border border-cdanger/20 flex-shrink-0">
            با رئیس
          </span>
        )}
      </div>

      {/* محل، مدت و آواتار اعضا */}
      <div className="mt-1.5 flex items-center gap-2 text-[10.5px] font-semibold text-cmuted">
        {/* حداکثر ۴ عکس دایره‌ای + علامت + برای بقیه — لمس: فهرست اعضا */}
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
            className="flex shrink-0 items-center"
            aria-label={"اعضای جلسه، " + toFa(m.participants.length) + " نفر"}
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
                className="num relative flex h-[26px] items-center justify-center rounded-full border-2 bg-cprimary-soft px-1 text-[10px] font-extrabold leading-none text-cprimary"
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
    </button>
  );
}

// ---------------- شیت اعضای جلسه (لمس علامت +) ----------------

// چیپ وضعیت کارت: «در جریان» / «نماز» / برچسب نوع جلسه — استخراج‌شده برای خوانایی
function StatusChip({ ongoing, isPrayer, solid, short }: { ongoing: boolean; isPrayer: boolean; solid: string; short: string }) {
  const cls = "shrink-0 rounded-md px-1.5 py-[3px] text-[9.5px] font-extrabold leading-none text-white";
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
        {short}
      </span>
    );
  }
  return (
    <span className={cls} style={{ background: solid }}>
      {short}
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
              <h3 className="text-[13.5px] font-extrabold text-ctext">اعضای جلسه</h3>
              <span className="num rounded-md bg-cprimary-soft px-1.5 py-0.5 text-[10px] font-extrabold text-cprimary">
                {toFa(meeting.participants.length)} نفر
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10.5px] font-bold text-cmuted">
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
                  <div className="truncate text-[12.5px] font-extrabold leading-5 text-ctext">{person.name}</div>
                  <div className="truncate text-[10.5px] font-bold text-cmuted">{person.role}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1 text-[9.5px] font-extrabold" style={{ color: st.color }}>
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

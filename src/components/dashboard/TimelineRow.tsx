"use client";

// خط زمانی (فهرستی) — بازطراحی مدرن صفحهٔ رویدادها (اپ موبایل کارساز)
//  ۱) رنگ معنادار هر نوع رویداد روی نقطهٔ ریل (tone) — هم‌راستا با فهرست وب
//  ۲) ورود پله‌ای کارت‌ها (card-in) با تاخیر کوتاه
//  ۳) تاچ تارگت ≥۴۴px | زبان طراحی تخت: بدون گرادیان و سایه
//  ۴) «الان» هر ثانیه آپدیت می‌شود + بلوک وقت آزاد با حالت فشرده/کامل

import { useMemo } from "react";
import { Coffee, Plus } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { fmtTime, fmtDuration } from "@/lib/format";
import { AXIS_TIME_CLASS, meetingTone } from "@/lib/constants";
import { MeetingCard } from "./MeetingCard";

/** حداقل مدت گپ برای نمایش کامل (دقیقه) */
const MIN_GAP_FOR_FULL = 45;
/** حداقل مدت گپ برای نمایش دکمه (دقیقه) */
const MIN_GAP_FOR_BUTTON = 30;

type TItem =
  | { kind: "meeting"; m: Meeting }
  | { kind: "gap"; start: number; end: number }
  | { kind: "now" };

export function TimelineView({
  meetings,
  isToday,
  nowMin,
  workStart,
  workEnd,
  onOpenMeeting,
  onShowMembers,
  onCreateInSlot,
  onEditMeeting,
}: {
  meetings: Meeting[];
  isToday: boolean;
  nowMin: number;
  workStart: number;
  workEnd: number;
  onOpenMeeting: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
  onCreateInSlot?: (start: number, end: number) => void;
  onEditMeeting?: (m: Meeting) => void;
}) {
  // برچسب انتهای روز
  const endLabel = useMemo(() => {
    let e = workEnd;
    for (const m of meetings) e = Math.max(e, m.end);
    return e;
  }, [meetings, workEnd]);

  // ساخت ردیف‌ها
  const items = useMemo<TItem[]>(() => {
    const sorted = [...meetings].sort((a, b) => a.start - b.start);
    const out: TItem[] = [];

    if (sorted.length && sorted[0].start - workStart >= 20) {
      out.push({ kind: "gap", start: workStart, end: sorted[0].start });
    }

    let nowAfter = -1;
    if (isToday) {
      for (let i = 0; i < sorted.length; i++) if (sorted[i].start <= nowMin) nowAfter = i;
    }

    for (let i = 0; i < sorted.length; i++) {
      out.push({ kind: "meeting", m: sorted[i] });
      if (isToday && i === nowAfter) out.push({ kind: "now" });
      const next = sorted[i + 1];
      if (next && next.start - sorted[i].end >= 20) {
        out.push({ kind: "gap", start: sorted[i].end, end: next.start });
      }
    }

    if (sorted.length) {
      const lastEnd = sorted[sorted.length - 1].end;
      if (workEnd - lastEnd >= 20) out.push({ kind: "gap", start: lastEnd, end: workEnd });
    }

    if (isToday && nowAfter === -1) {
      if (out.length && out[0].kind === "gap") out.splice(1, 0, { kind: "now" });
      else out.unshift({ kind: "now" });
    }
    return out;
  }, [meetings, isToday, nowMin, workStart, workEnd]);

  return (
    <div>
      {items.map((it, idx) => {
        // ورود پله‌ای — تاخیر کوتاه تا ردیف هفتم برای حس نرم بازطراحی
        const delay = { animationDelay: `${Math.min(idx * 35, 240)}ms` };
        if (it.kind === "meeting") {
          const tone = meetingTone(it.m.type);
          return (
            <TimelineRow
              key={it.m.id}
              label={<span className={AXIS_TIME_CLASS + " text-ctext"}>{fmtTime(it.m.start)}</span>}
              dot={<span className="block h-[10px] w-[10px] rounded-full" style={{ background: tone.color }} />}
              railTop={0}
              labelTop={8}
              dotTop={8}
            >
              <div className="card-in" style={delay}>
                <MeetingCard
                  m={it.m}
                  isToday={isToday}
                  nowMin={nowMin}
                  onOpen={onOpenMeeting}
                  onShowMembers={onShowMembers}
                  onEdit={onEditMeeting}
                />
              </div>
            </TimelineRow>
          );
        }
        if (it.kind === "gap") {
          const duration = it.end - it.start;
          const isSmall = duration < MIN_GAP_FOR_FULL;
          const showButton = duration >= MIN_GAP_FOR_BUTTON && !!onCreateInSlot;

          return (
            <TimelineRow
              key={`gap-${it.start}`}
              label={<span className={AXIS_TIME_CLASS + " text-csoft"}>{fmtTime(it.start)}</span>}
              dot={
                <span
                  className="block h-[10px] w-[10px] rounded-full border-2 bg-transparent"
                  style={{ borderColor: "var(--free)" }}
                />
              }
              railTop={0}
              labelTop={8}
              dotTop={8}
            >
              <div className="card-in" style={delay}>
                <FreeGap start={it.start} end={it.end} isCompact={isSmall} showButton={showButton} onCreateSlot={onCreateInSlot} />
              </div>
            </TimelineRow>
          );
        }
        // ردیف «الان» — نقطهٔ تپنده و خط سرخِ ساعت جاری
        return (
          <TimelineRow
            key="now"
            label={<span className={AXIS_TIME_CLASS + " text-cdanger"}>الان</span>}
            dot={<span className="pulse-dot block h-[10px] w-[10px] rounded-full bg-cdanger" />}
            railTop={0}
            labelTop={8}
            dotTop={8}
          >
            <div className="card-in flex h-7 items-center gap-2.5" style={delay}>
              <span className="h-[2px] flex-1 rounded-full bg-cdanger/50" />
              <span className={AXIS_TIME_CLASS + " text-cdanger"}>{fmtTime(nowMin)}</span>
            </div>
          </TimelineRow>
        );
      })}

      {/* انتهای روز */}
      <div className="flex items-stretch">
        <div className="flex w-12 shrink-0 items-start justify-start pt-[8px]">
          <span className={AXIS_TIME_CLASS + " text-ctext"}>{fmtTime(endLabel)}</span>
        </div>
        <div className="relative w-5 shrink-0">
          <span
            className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
            style={{ background: "var(--card-border)" }}
          />
        </div>
        <div className="min-w-0 flex-1 ps-3">
          <div className="flex items-center pt-[7px]">
            <span className="text-[13px] font-medium text-cmuted">پایان برنامهٔ روز</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// یک ردیف خط زمانی: برچسب ساعت + نقطه روی ریل + محتوا
export function TimelineRow({
  label,
  dot,
  children: content,
  railTop,
  labelTop = 8,
  dotTop = 13,
}: {
  label: React.ReactNode;
  dot: React.ReactNode;
  children: React.ReactNode;
  railTop: number;
  labelTop?: number;
  dotTop?: number;
}) {
  return (
    <div className="flex items-stretch">
      {/* برچسب ساعت */}
      <div className="flex w-12 shrink-0 items-start justify-start" style={{ paddingTop: labelTop }}>
        {label}
      </div>
      {/* ریل و نقطه */}
      <div className="relative w-5 shrink-0">
        <span
          className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
          style={{ top: railTop, background: "var(--card-border)" }}
        />
        <span className="absolute right-[3px]" style={{ top: dotTop }}>
          {dot}
        </span>
      </div>
      {/* محتوا */}
      <div className="min-w-0 flex-1 pb-3 ps-3">{content}</div>
    </div>
  );
}

// ---------------- بلوک وقت آزاد (گپ) — با دکمه ثبت رویداد و حالت فشرده ----------
export function FreeGap({
  start,
  end,
  isCompact = false,
  showButton = true,
  onCreateSlot,
}: {
  start: number;
  end: number;
  isCompact?: boolean;
  showButton?: boolean;
  onCreateSlot?: (start: number, end: number) => void;
}) {
  const duration = end - start;

  // حالت فشرده: فقط یک خط نازک با زمان
  if (isCompact) {
    return (
      <div
        className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 transition-all duration-200"
        style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
      >
        <div className="h-2 w-2 rounded-full" style={{ background: "var(--free)" }} />
        <span className={AXIS_TIME_CLASS + " flex-1 text-[12px]"} style={{ color: "var(--free)" }}>
          {fmtTime(start)} - {fmtTime(end)}
        </span>
        {showButton && onCreateSlot && (
          <button
            onClick={() => onCreateSlot(start, end)}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-cprimary text-white transition-all duration-200 active:scale-90 cursor-pointer"
            aria-label="ثبت رویداد در این بازه"
          >
            <Plus size={12} strokeWidth={3} />
          </button>
        )}
      </div>
    );
  }

  // حالت کامل: کارت بزرگ با جزئیات
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl border border-dashed px-4 py-3 transition-all duration-200"
      style={{ background: "var(--free-soft)", borderColor: "var(--free-border)" }}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--free)" }}>
        <Coffee size={16} className="text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <div className={AXIS_TIME_CLASS} style={{ color: "var(--free)" }}>
          {fmtTime(start)} تا {fmtTime(end)}
        </div>
        {/* متن ثانویه روی تینت سبزِ free-soft — csoft در هر دو تم خوانا می‌ماند */}
        <div className="mt-0.5 truncate text-[12.5px] font-medium text-csoft">{fmtDuration(duration)} فرصت آزاد</div>
      </div>
      {showButton && onCreateSlot && (
        <button
          onClick={() => onCreateSlot(start, end)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cprimary text-white transition-all duration-200 active:scale-90 cursor-pointer min-h-[36px] min-w-[36px]"
          aria-label="ثبت رویداد در این بازه"
        >
          <Plus size={18} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

"use client";

// خط زمانی صفحهٔ رویدادها — الگوی «برنامهٔ روز» (Schedule View، الهام از تقویم گوگل)
// ------------------------------------------------------------------------------
//  • ستون محور ساعت و ریل نقطه‌دار حذف شد — زمان هر رویداد فقط یک‌بار، روی خود
//    کارت نمایش داده می‌شود؛ ~۶۸px عرض هر ردیف به محتوا برگشت و ساعت‌های تکراری
//    که فضای صفحه را می‌گرفتند از بین رفتند.
//  • خط «الان» دقیق: همیشه پیش از اولین بلوکی که هنوز شروع نشده قرار می‌گیرد
//    (رویداد یا بازهٔ آزاد) و ساعتش زنده و پین‌شده به تهران است.
//  • بازهٔ آزاد باریک تک‌خطی با سه حالت معنادار: گذشته / در حال گذر («X تا رویداد
//    بعدی») / آینده — به‌جای کارت‌های حجیم قبلی.
//  • زبان طراحی تخت: بدون گرادیان و سایه | ورود پله‌ای کارت‌ها حفظ شده.

import { useMemo } from "react";
import type { CSSProperties } from "react";
import { Coffee, Plus } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { fmtTime, fmtDuration } from "@/lib/format";
import { meetingTone } from "@/lib/constants";
import { MeetingCard } from "./MeetingCard";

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
  // ساخت بلوک‌های روز: گپ آغازین/میانی/پایانی + رویدادها — سپس درج «الان»
  const items = useMemo<TItem[]>(() => {
    const sorted = [...meetings].sort((a, b) => a.start - b.start);
    const blocks: TItem[] = [];

    if (sorted.length && sorted[0].start - workStart >= 20) {
      blocks.push({ kind: "gap", start: workStart, end: sorted[0].start });
    }
    for (let i = 0; i < sorted.length; i++) {
      blocks.push({ kind: "meeting", m: sorted[i] });
      const next = sorted[i + 1];
      if (next && next.start - sorted[i].end >= 20) {
        blocks.push({ kind: "gap", start: sorted[i].end, end: next.start });
      }
    }
    if (sorted.length) {
      const lastEnd = sorted[sorted.length - 1].end;
      if (workEnd - lastEnd >= 20) blocks.push({ kind: "gap", start: lastEnd, end: workEnd });
    }

    if (!isToday) return blocks;

    // «الان» پیش از اولین بلوکی که هنوز شروع نشده — یعنی مرز دقیق گذشته/آینده.
    // شب تا صبح: پیش از همه | میان‌روز: پیش از رویداد بعدی | شب بعد از برنامه: پس از همه.
    const idx = blocks.findIndex((b) => {
      const s = b.kind === "meeting" ? b.m.start : b.kind === "gap" ? b.start : Infinity;
      return s > nowMin;
    });
    const out = [...blocks];
    if (idx === -1) out.push({ kind: "now" });
    else out.splice(idx, 0, { kind: "now" });
    return out;
  }, [meetings, isToday, nowMin, workStart, workEnd]);

  const endLabel = useMemo(() => {
    let e = workEnd;
    for (const m of meetings) e = Math.max(e, m.end);
    return e;
  }, [meetings, workEnd]);

  return (
    <div className="space-y-2">
      {items.map((it, idx) => {
        // ورود پله‌ای — تاخیر کوتاه تا ردیف هفتم برای حس نرم بازطراحی
        const delay: CSSProperties = { animationDelay: `${Math.min(idx * 35, 240)}ms` };
        if (it.kind === "meeting") {
          return (
            <div key={it.m.id} className="card-in" style={delay}>
              <MeetingCard
                m={it.m}
                isToday={isToday}
                nowMin={nowMin}
                onOpen={onOpenMeeting}
                onShowMembers={onShowMembers}
                onEdit={onEditMeeting}
              />
            </div>
          );
        }
        if (it.kind === "gap") {
          return (
            <div key={`gap-${it.start}`} className="card-in" style={delay}>
              <FreeGap
                start={it.start}
                end={it.end}
                isToday={isToday}
                nowMin={nowMin}
                onCreateSlot={onCreateInSlot}
              />
            </div>
          );
        }
        return <NowLine key="now" nowMin={nowMin} delay={delay} />;
      })}

      {/* انتهای برنامهٔ روز — باریک و بی‌حاشیه */}
      <EndRow label={fmtTime(endLabel)} delay={{ animationDelay: `${Math.min(items.length * 35, 240)}ms` }} />
    </div>
  );
}

// ---------------- خط «الان» — قرص زندهٔ ساعت + خط سرخ سراسری ----------------
function NowLine({ nowMin, delay }: { nowMin: number; delay: CSSProperties }) {
  return (
    <div
      className="card-in flex items-center gap-2 py-0.5"
      style={delay}
      role="status"
      aria-label={`الان — ساعت ${fmtTime(nowMin)}`}
    >
      <span className="num flex shrink-0 items-center gap-1.5 rounded-full bg-cdanger px-2.5 py-1 text-[11.5px] font-black leading-none text-white">
        <span className="pulse-dot h-[6px] w-[6px] rounded-full bg-white" aria-hidden />
        الان {fmtTime(nowMin)}
      </span>
      <span className="h-[2px] min-w-4 flex-1 rounded-full bg-cdanger/45" aria-hidden />
    </div>
  );
}

// ---------------- بازهٔ آزاد باریک — گذشته / در حال گذر / آینده ----------------
function FreeGap({
  start,
  end,
  isToday,
  nowMin,
  onCreateSlot,
}: {
  start: number;
  end: number;
  isToday: boolean;
  nowMin: number;
  onCreateSlot?: (start: number, end: number) => void;
}) {
  const duration = end - start;
  const past = isToday && end <= nowMin;
  const containsNow = isToday && start <= nowMin && nowMin < end;
  const upcoming = isToday && start > nowMin;
  const showButton = upcoming && duration >= 30 && !!onCreateSlot;

  // متن ثانویهٔ معنادار: گذشته فقط «گذشته» | در حال گذر: باقی‌مانده تا رویداد بعدی | آینده: مدت کل
  const meta = past
    ? "گذشته"
    : containsNow
      ? `${fmtDuration(end - nowMin)} تا رویداد بعدی`
      : fmtDuration(duration);

  return (
    <div
      className={
        "flex items-center gap-2.5 rounded-xl border border-dashed px-3 py-2 transition-opacity duration-300 " +
        (past ? "opacity-55" : "")
      }
      style={{ borderColor: "var(--free-border)", background: "var(--free-soft)" }}
      aria-label={past ? `وقت آزاد گذشته از ${fmtTime(start)} تا ${fmtTime(end)}` : `وقت آزاد از ${fmtTime(start)} تا ${fmtTime(end)}`}
    >
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
        style={{ background: "color-mix(in srgb, var(--free) 16%, transparent)" }}
        aria-hidden
      >
        <Coffee size={12} style={{ color: "var(--free)" }} />
      </span>
      <span dir="ltr" className="num shrink-0 text-[12.5px] font-extrabold leading-none" style={{ color: "var(--free)" }}>
        {fmtTime(start)}–{fmtTime(end)}
      </span>
      <span className="h-3 w-px shrink-0" style={{ background: "var(--free-border)" }} aria-hidden />
      <span className="num min-w-0 flex-1 truncate text-[12px] font-bold text-csoft">{meta}</span>
      {showButton && onCreateSlot && (
        <button
          onClick={() => onCreateSlot(start, end)}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-cprimary text-white transition-all active:scale-90"
          aria-label={`ثبت رویداد در بازهٔ ${fmtTime(start)} تا ${fmtTime(end)}`}
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---------------- پایان برنامهٔ روز — خط باریک ----------------
function EndRow({ label, delay }: { label: string; delay: CSSProperties }) {
  return (
    <div className="card-in flex items-center gap-2 pt-1" style={delay}>
      <span className="h-[2px] w-5 shrink-0 rounded-full" style={{ background: "var(--card-border)" }} aria-hidden />
      <span className="shrink-0 text-[12px] font-bold text-cmuted">پایان برنامهٔ روز</span>
      <span dir="ltr" className="num shrink-0 text-[12px] font-extrabold text-ctext">
        {label}
      </span>
      <span className="h-[2px] min-w-4 flex-1 rounded-full" style={{ background: "var(--card-border)" }} aria-hidden />
    </div>
  );
}

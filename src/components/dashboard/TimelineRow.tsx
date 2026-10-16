"use client";

// خط زمانی (فهرستیِ تخت) — میزکار: ساخت ردیف‌ها، ردیف ساعت/ریل/نقطه و بلوک وقت آزاد

import { useMemo } from "react";
import { Coffee } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { fmtTime, fmtDuration } from "@/lib/format";
import { AXIS_TIME_CLASS, TYPE_STYLE } from "@/lib/constants";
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
}: {
  meetings: Meeting[];
  isToday: boolean;
  nowMin: number;
  workStart: number;
  workEnd: number;
  onOpenMeeting: (id: string) => void;
  onShowMembers: (m: Meeting) => void;
}) {
  // برچسب انتهای روز: پایان آخرین جلسه یا پایان وقت اداری (هر کدام دیرتر)
  const endLabel = useMemo(() => {
    let e = workEnd;
    for (const m of meetings) e = Math.max(e, m.end);
    return e;
  }, [meetings, workEnd]);

  // ساخت ردیف‌ها: (گپ آغازین) → جلسه → (الان) → گپ → جلسه ... → (گپ پایانی)
  const items = useMemo<TItem[]>(() => {
    const sorted = [...meetings].sort((a, b) => a.start - b.start);
    const out: TItem[] = [];

    // وقت آزاد از شروع ساعت اداری تا اولین جلسه
    if (sorted.length && sorted[0].start - workStart >= 30) {
      out.push({ kind: "gap", start: workStart, end: sorted[0].start });
    }

    // «الان» بعد از آخرین جلسه‌ای که شروعش رسیده درج می‌شود
    let nowAfter = -1;
    if (isToday) {
      for (let i = 0; i < sorted.length; i++) if (sorted[i].start <= nowMin) nowAfter = i;
    }

    for (let i = 0; i < sorted.length; i++) {
      out.push({ kind: "meeting", m: sorted[i] });
      if (isToday && i === nowAfter) out.push({ kind: "now" });
      const next = sorted[i + 1];
      if (next && next.start - sorted[i].end >= 30) {
        out.push({ kind: "gap", start: sorted[i].end, end: next.start });
      }
    }

    // وقت آزاد از پایان آخرین جلسه تا پایان ساعت اداری
    if (sorted.length) {
      const lastEnd = sorted[sorted.length - 1].end;
      if (workEnd - lastEnd >= 30) out.push({ kind: "gap", start: lastEnd, end: workEnd });
    }

    if (isToday && nowAfter === -1) {
      // قبل از اولین جلسه: اگر گپ آغازین داریم، «الان» بعد از آن یعنی داخل وقت آزاد
      if (out.length && out[0].kind === "gap") out.splice(1, 0, { kind: "now" });
      else out.unshift({ kind: "now" });
    }
    return out;
  }, [meetings, isToday, nowMin, workStart, workEnd]);

  return (
    <div>
      {items.map((it, idx) => {
        const first = idx === 0;
        if (it.kind === "meeting") {
          const st = TYPE_STYLE[it.m.type] ?? TYPE_STYLE.internal;
          return (
            <TimelineRow
              key={it.m.id}
              label={<span className={AXIS_TIME_CLASS + " text-ctext"}>{fmtTime(it.m.start)}</span>}
              dot={<span className="block h-[9px] w-[9px] rounded-full" style={{ background: st.solid }} />}
              railTop={0}
              labelTop={10}
              dotTop={10}
            >
              <MeetingCard m={it.m} isToday={isToday} nowMin={nowMin} onOpen={onOpenMeeting} onShowMembers={onShowMembers} />
            </TimelineRow>
          );
        }
        if (it.kind === "gap") {
          return (
            <TimelineRow
              key={`gap-${it.start}`}
              label={<span className={AXIS_TIME_CLASS + " text-csoft"}>{fmtTime(it.start)}</span>}
              dot={
                <span
                  className="block h-[9px] w-[9px] rounded-full border-2 bg-transparent"
                  style={{ borderColor: "var(--free)" }}
                />
              }
              railTop={0}
              labelTop={10}
              dotTop={10}
            >
              <FreeGap start={it.start} end={it.end} />
            </TimelineRow>
          );
        }
        // ردیف «الان» — همان سایز/وزن/ارتفاع خط بقیهٔ برچسب‌ها، فقط به رنگ خطر
        return (
          <TimelineRow
            key="now"
            label={<span className={AXIS_TIME_CLASS + " text-cdanger"}>الان</span>}
            dot={<span className="pulse-dot block h-[9px] w-[9px] rounded-full bg-cdanger" />}
            railTop={0}
            labelTop={10}
            dotTop={10}
          >
            <div className="flex h-6 items-center gap-2">
              <span className="h-[2px] flex-1 rounded-full bg-cdanger/60" />
              <span className={AXIS_TIME_CLASS + " text-cdanger"}>{fmtTime(nowMin)}</span>
            </div>
          </TimelineRow>
        );
      })}

      {/* انتهای روز */}
      <div className="flex items-stretch">
        <div className="flex w-12 shrink-0 items-start justify-start pt-[10px]">
          <span className={AXIS_TIME_CLASS + " text-ctext"}>{fmtTime(endLabel)}</span>
        </div>
        <div className="relative w-4 shrink-0">
          <span
            className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
            style={{ background: "var(--card-border)" }}
          />
        </div>
        <div className="min-w-0 flex-1 ps-2.5">
          <div className="flex items-center pt-[9px]">
            <span className="text-[10.5px] font-bold text-cmuted">پایان برنامهٔ روز</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// یک ردیف خط زمانی: برچسب ساعت (راست) + نقطه روی ریل + محتوا
export function TimelineRow({
  label,
  dot,
  children: content,
  railTop,
  labelTop = 10,
  dotTop = 15,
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
      <div className="relative w-4 shrink-0">
        <span
          className="absolute bottom-0 right-[7px] top-0 w-[2px] rounded-full"
          style={{ top: railTop, background: "var(--card-border)" }}
        />
        <span className="absolute right-[3px]" style={{ top: dotTop }}>
          {dot}
        </span>
      </div>
      {/* محتوا */}
      <div className="min-w-0 flex-1 pb-2.5 ps-2.5">{content}</div>
    </div>
  );
}

// ---------------- بلوک وقت آزاد (گپ) — در یک نگاه ----------------

export function FreeGap({ start, end }: { start: number; end: number }) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl border border-dashed px-3.5 py-2.5"
      style={{ background: "var(--free-soft)", borderColor: "var(--free-border)" }}
    >
      <Coffee size={16} className="shrink-0" style={{ color: "var(--free)" }} />
      <div className="min-w-0">
        <div className={AXIS_TIME_CLASS} style={{ color: "var(--free)" }}>
          {fmtTime(start)} تا {fmtTime(end)}
        </div>
        <div className="mt-0.5 truncate text-[10.5px] font-bold text-cmuted">{fmtDuration(end - start)} فرصت آزاد</div>
      </div>
    </div>
  );
}

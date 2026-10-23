"use client";

// صفحه مدیریت — مدیران کل (فیلتر تفکیک‌شده بر اساس هر مدیرکل با عکس/آواتار)
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import type { Meeting } from "@/lib/types";
import { addDaysKey, dateToKey, fmtJDate, jalaliDow, keyToDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { DayChips } from "@/components/dashboard/DayChips";

export function DirectorsScreen({ onBack }: { onBack: () => void }) {
  const meetings = useApp((s) => s.meetings);
  const people = usePeople();
  const settings = useApp((s) => s.settings);

  const [selectedDate, setSelectedDate] = useState(() => dateToKey(new Date()));
  const [selectedDg, setSelectedDg] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const activeDirectors = useMemo(
    () => people.filter((p) => p.kind === "director" && !p.outOfOffice),
    [people],
  );

  useMemo(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = dateToKey(now);
  const isToday = selectedDate === todayKey;

  const todayWeekStart = useMemo(() => addDaysKey(todayKey, -jalaliDow(keyToDate(todayKey))), [todayKey]);
  const weekStartKey = useMemo(() => addDaysKey(todayWeekStart, 0), [todayWeekStart]);
  const weekDayKeys = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysKey(weekStartKey, i)), [weekStartKey]);

  const weekByDay = useMemo(() => {
    const map: Record<string, Meeting[]> = {};
    for (const k of weekDayKeys) map[k] = [];
    for (const m of meetings) {
      const ok = selectedDg ? m.owners.includes(selectedDg) : true;
      if (map[m.dateKey] && ok) map[m.dateKey].push(m);
    }
    for (const k of weekDayKeys) map[k].sort((a, b) => a.start - b.start);
    return map;
  }, [meetings, weekDayKeys, selectedDg]);

  const dayMeetings = weekByDay[selectedDate] || [];

  return (
    // الگوی اسکرول صفحه‌ها: ارتفاع کامل + اسکرول داخلی — هدر ثابت می‌ماند و لیست پایین اسکرول می‌شود
    <div className="flex h-full flex-col bg-cbg">
      <div className="flex items-center justify-between px-4 pb-1 pt-4">
        <button
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard text-ctext transition-transform active:scale-95"
          aria-label="بازگشت"
        >
          <ArrowLeft size={18} strokeWidth={1.8} />
        </button>
        <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard/50 px-3 py-2">
          <Users size={14} className="shrink-0 text-cmuted" />
          <span className="text-[12.5px] font-extrabold text-ctext">مدیران کل</span>
        </div>
      </div>

      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-3">
      {/* کارت‌های ۴ مدیرکل — هر کدام با عکس و نام */}
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        {activeDirectors.map((dir) => {
          const sel = selectedDg === dir.id;
          const dgMeetings = meetings.filter((m) => m.owners.includes(dir.id));
          return (
            <button
              key={dir.id}
              onClick={() => setSelectedDg(dir.id)}
              className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-3 transition-all active:scale-[0.95] ${
                sel
                  ? `border-[${dir.color}] bg-[color-mix(in_srgb,${dir.color}_12%,transparent)] text-[${dir.color}]`
                  : "border-cborder bg-ccard text-ctext"
              }`}
            >
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full overflow-hidden border border-cborder">
                {dir.photo ? (
                  <img src={dir.photo} alt={dir.name} className="h-10 w-10 object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center rounded-full font-bold text-[10px] text-white" style={{ background: dir.color }}>
                    {dir.name.slice(0, 2)}
                  </span>
                )}
                {sel && (
                  <span className="absolute bottom-0 right-0 flex h-3 w-3 items-center justify-center rounded-full border-2 border-cbg bg-cprimary">
                    <span className="text-[7px] text-white">●</span>
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold text-center leading-4 truncate w-full">{dir.name}</span>
              <span className="text-[9px] font-bold text-cmuted">{toFa(dgMeetings.length)} جلسه</span>
            </button>
          );
        })}
      </div>

      {/* نوار آینده — روزهای coming soon */}
      <DayChips
        todayKey={todayKey}
        selectedDate={selectedDate}
        onSelect={(k) => {
          setSelectedDate(k);
        }}
      />

      {/* تاریخ روز — باریک و زیبا */}
      <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-cborder bg-ccard/50 px-3 py-2">
        <CalendarDays size={14} className="shrink-0 text-cmuted" />
        <span className="text-[12.5px] font-medium text-ctext text-center">
          {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
        </span>
        {isToday && (
          <span className="text-[10px] font-bold text-cprimary bg-cprimary/10 rounded-full px-2 py-0.5">
            امروز
          </span>
        )}
      </div>

      {/* محتوا: sessions مدیر انتخاب شده */}
      <div className="mt-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[13px] font-extrabold text-ctext">
            {selectedDg ? people.find((p) => p.id === selectedDg)?.name ?? "همه مدیران" : "همه جلسات مدیران کل"}
          </h2>
          <span className="num text-[11px] font-bold text-cmuted">{toFa(dayMeetings.length)} جلسه</span>
        </div>

        {dayMeetings.length === 0 ? (
          <div className="rounded-xl border border-cborder bg-ccard/50 p-4 text-center">
            <p className="text-[11px] font-bold text-cmuted">هیچ جلسه‌ای برای این روز ثبت نشده است</p>
          </div>
        ) : (
          <TimelineView
            meetings={dayMeetings}
            isToday={isToday}
            nowMin={nowMin}
            workStart={settings.workStart}
            workEnd={settings.workEnd}
            onOpenMeeting={() => {}}
            onShowMembers={() => {}}
          />
        )}
      </div>
      </div>
    </div>
  );
}

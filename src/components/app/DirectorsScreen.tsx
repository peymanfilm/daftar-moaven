"use client";

// صفحه مدیریت — مدیران کل (فیلتر تفکیک‌شده بر اساس هر مدیرکل با عکس/آواتار)
import { useMemo, useState } from "react";
import { ChevronRight, CalendarDays, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { fmtJDate } from "@/lib/jalali";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { toFa } from "@/lib/format";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import { TimelineView } from "@/components/dashboard/TimelineRow";
import { DayChips } from "@/components/dashboard/DayChips";

export function DirectorsScreen({ onBack, onOpenMeeting }: { onBack: () => void; onOpenMeeting?: (id: string) => void }) {
  const meetings = useApp((s) => s.meetings);
  const people = usePeople();
  const settings = useApp((s) => s.settings);

  const [selectedDate, setSelectedDate] = useState(() => dayKeyInTz(new Date()));
  const [selectedDg, setSelectedDg] = useState<string | null>(null);
  const now = useLiveDate(REFRESH_INTERVAL_NORMAL);

  const activeDirectors = useMemo(
    () => people.filter((p) => p.kind === "director" && !p.outOfOffice),
    [people],
  );

  const nowMin = minutesInDay(now);
  const todayKey = dayKeyInTz(now);
  const isToday = selectedDate === todayKey;

  // رویدادها تاریخ انتخاب‌شده از کل داده‌ها (نه فقط هفتهٔ جاری) تا انتخاب هر روزی
  // — از جمله روزهای هفتهٔ بعد — درست نمایش داده شود.
  const dayMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.dateKey === selectedDate && (selectedDg ? m.owners.includes(selectedDg) : true))
        .sort((a, b) => a.start - b.start),
    [meetings, selectedDate, selectedDg],
  );

  return (
    // الگوی اسکرول صفحه‌ها: ارتفاع کامل + اسکرول داخلی — هدر ثابت می‌ماند و لیست پایین اسکرول می‌شود
    <div className="flex h-full flex-col bg-cbg">
      <div className="flex items-center justify-between px-4 pb-1 pt-4">
        <button
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-cborder bg-ccard text-ctext transition-transform active:scale-95"
          aria-label="بازگشت"
        >
          {/* RTL: بازگشت به سمت راست — هماهنگ با سایر صفحات اپ */}
          <ChevronRight size={18} strokeWidth={1.8} />
        </button>
        <div className="flex items-center gap-2 rounded-xl border border-cborder bg-ccard/50 px-3 py-2">
          <Users size={14} className="shrink-0 text-cmuted" />
          <span className="text-[14.5px] font-extrabold text-ctext">مدیران کل</span>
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
                  <span className="flex h-full w-full items-center justify-center rounded-full font-bold text-[12px] text-white" style={{ background: dir.color }}>
                    {dir.name.slice(0, 2)}
                  </span>
                )}
                {sel && (
                  <span className="absolute bottom-0 right-0 flex h-3 w-3 items-center justify-center rounded-full border-2 border-cbg bg-cprimary">
                    <span className="text-[9px] text-white">●</span>
                  </span>
                )}
              </div>
              <span className="text-[13px] font-bold text-center leading-4 truncate w-full">{dir.name}</span>
              <span className="text-[11px] font-bold text-cmuted">{toFa(dgMeetings.length)} رویداد</span>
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
        <span className="text-[14.5px] font-medium text-ctext text-center">
          {fmtJDate(selectedDate, { withWeekday: true, withYear: true })}
        </span>
        {isToday && (
          <span className="text-[12px] font-bold text-cprimary bg-cprimary/10 rounded-full px-2 py-0.5">
            امروز
          </span>
        )}
      </div>

      {/* محتوا: sessions مدیر انتخاب شده */}
      <div className="mt-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-[15px] font-extrabold text-ctext">
            {selectedDg ? people.find((p) => p.id === selectedDg)?.name ?? "همه مدیران" : "همه رویدادها مدیران کل"}
          </h2>
          <span className="num text-[13px] font-bold text-cmuted">{toFa(dayMeetings.length)} رویداد</span>
        </div>

        {dayMeetings.length === 0 ? (
          <div className="rounded-xl border border-cborder bg-ccard/50 p-4 text-center">
            <p className="text-[13px] font-bold text-cmuted">هیچ رویداد‌ای برای این روز ثبت نشده است</p>
          </div>
        ) : (
          <TimelineView
            meetings={dayMeetings}
            isToday={isToday}
            nowMin={nowMin}
            workStart={settings.workStart}
            workEnd={settings.workEnd}
            onOpenMeeting={(id) => onOpenMeeting?.(id)}
            onShowMembers={() => {}}
          />
        )}
      </div>
      </div>
    </div>
  );
}

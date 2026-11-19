"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronRight, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { usePeople } from "@/hooks/use-people";
import { fmtJDate } from "@/lib/jalali";
import { minutesInDay, dayKeyInTz } from "@/lib/now";
import { toFa } from "@/lib/format";
import { REFRESH_INTERVAL_NORMAL } from "@/lib/constants";
import { useLiveDate } from "@/hooks/use-live-date";
import type { Meeting } from "@/lib/types";
import { MeetingCard, MemberSheet } from "@/components/dashboard/MeetingCard";
import { Avatar } from "./Avatar";

export function DirectorsScreen({ onBack, onOpenMeeting }: { onBack: () => void; onOpenMeeting?: (id: string) => void }) {
  const meetings = useApp((state) => state.meetings);
  const people = usePeople();
  const [selectedDg, setSelectedDg] = useState<string | null>(null);
  const [membersOf, setMembersOf] = useState<Meeting | null>(null);
  const now = useLiveDate(REFRESH_INTERVAL_NORMAL);
  const todayKey = dayKeyInTz(now);
  const directors = useMemo(() => people.filter((person) => person.kind === "director" && !person.outOfOffice), [people]);
  const scheduled = useMemo(() => meetings.filter((meeting) => (meeting.status ?? "scheduled") === "scheduled"), [meetings]);
  const groups = useMemo(() => {
    const rows = scheduled.filter((meeting) => selectedDg ? meeting.owners.includes(selectedDg) : directors.some((director) => meeting.owners.includes(director.id))).sort((first, second) => first.dateKey.localeCompare(second.dateKey) || first.start - second.start);
    const result: { date: string; meetings: Meeting[] }[] = [];
    for (const meeting of rows) {
      const last = result[result.length - 1];
      if (last?.date === meeting.dateKey) last.meetings.push(meeting);
      else result.push({ date: meeting.dateKey, meetings: [meeting] });
    }
    return result;
  }, [scheduled, selectedDg, directors]);
  const count = groups.reduce((total, group) => total + group.meetings.length, 0);

  return (
    <div className="flex h-full flex-col bg-cbg">
      <header className="flex items-center gap-3 px-4 pb-3 pt-4">
        <button type="button" onClick={onBack} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard text-ctext" aria-label="بازگشت"><ChevronRight size={19} /></button>
        <div><h1 className="text-lg font-bold text-ctext">برنامهٔ مدیران کل</h1><p className="mt-1 text-xs text-cmuted">برای دیدن رویدادها، مدیر موردنظر را انتخاب کنید.</p></div>
      </header>
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-8">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {directors.map((director) => {
            const selected = selectedDg === director.id;
            const directorCount = scheduled.filter((meeting) => meeting.owners.includes(director.id)).length;
            return <button key={director.id} type="button" onClick={() => setSelectedDg(selected ? null : director.id)} aria-pressed={selected} className={"flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-cprimary " + (selected ? "border-cprimary bg-cprimary-soft" : "border-cborder bg-ccard hover:border-cprimary/40")}><Avatar name={director.name} color={director.color} src={director.photo} size={48} /><span className="w-full break-words text-sm font-bold leading-6 text-ctext">{director.name}</span><span className="num text-xs text-cmuted">{toFa(directorCount)} رویداد تنظیم‌شده</span></button>;
          })}
        </div>
        <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-base font-bold text-ctext">{selectedDg ? `رویدادهای ${directors.find((director) => director.id === selectedDg)?.name ?? "مدیر انتخاب‌شده"}` : "رویدادهای همهٔ مدیران"}</h2><p className="num mt-1 text-xs text-cmuted">{toFa(count)} رویداد تنظیم‌شده</p></div>
          {selectedDg && <button type="button" onClick={() => setSelectedDg(null)} className="flex min-h-11 items-center gap-1 rounded-xl border border-cborder bg-ccard px-3 text-xs font-bold text-cprimary"><Users size={15} /> همهٔ مدیران</button>}
        </div>
        {groups.length === 0 ? <div className="rounded-2xl border border-cborder bg-ccard p-6 text-center"><CalendarDays className="mx-auto text-cmuted" size={22} /><p className="mt-2 text-sm text-cmuted">رویداد تنظیم‌شده‌ای یافت نشد.</p></div> : <div className="space-y-5">{groups.map((group) => <section key={group.date}><h3 className="num mb-2 flex items-center gap-2 text-sm font-bold text-csoft"><CalendarDays size={15} className="text-cprimary" />{fmtJDate(group.date, { withWeekday: true, withYear: true })}<span className="text-xs font-normal text-cmuted">{toFa(group.meetings.length)} رویداد</span></h3><div className="space-y-3">{group.meetings.map((meeting) => <MeetingCard key={meeting.id} m={meeting} isToday={group.date === todayKey} nowMin={minutesInDay(now)} onOpen={(id) => onOpenMeeting?.(id)} onShowMembers={setMembersOf} />)}</div></section>)}</div>}
      </div>
      <MemberSheet meeting={membersOf} onClose={() => setMembersOf(null)} />
    </div>
  );
}

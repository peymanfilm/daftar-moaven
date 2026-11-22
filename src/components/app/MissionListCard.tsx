"use client";

// کارت ماموریت در فهرست — استخراج‌شده به‌صورت مکانیکی از MissionsScreen.
import type { Dispatch, SetStateAction } from "react";
import { CalendarDays, ChevronLeft, ClipboardList, MapPin, Plane } from "lucide-react";
import { MISSION_STATUS, type Assignment, type Meeting, type Mission } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { missionDayCount, toFa } from "@/lib/format";
import { countdownLabel, missionStatus, STATUS_TONE } from "./missions-meta";

export function MissionListCard({
  m,
  todayKey,
  meetings,
  assignments,
  setSelectedId,
}: {
  m: Mission;
  todayKey: string;
  meetings: Meeting[];
  assignments: Assignment[];
  setSelectedId: Dispatch<SetStateAction<string | null>>;
}) {
              const st = missionStatus(m, todayKey);
              const tone = STATUS_TONE[st];
              const cd = countdownLabel(m, todayKey);
              const mc = meetings.filter((x) => x.missionId === m.id).length;
              const ac = assignments.filter((x) => x.missionId === m.id && x.status !== "archived").length;
              return (
                <button
                  key={m.id}
                  onClick={() => setSelectedId(m.id)}
                  className="w-full rounded-2xl border border-cborder bg-ccard px-4 py-3.5 text-right transition-transform active:scale-[0.98]"
                  aria-label={`مشاهده جزئیات ${m.title}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-[15.5px] font-extrabold text-ctext">{m.title}</h2>
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-bold text-cmuted">
                        <MapPin size={12} className="shrink-0" style={{ color: "var(--indigo)" }} />
                        {m.destination}
                        <span className="num">· {fmtJDate(m.startDateKey, { withYear: false })} تا {fmtJDate(m.endDateKey, { withYear: false })}</span>
                      </p>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-extrabold"
                      style={{ background: tone.bg, color: tone.fg }}
                    >
                      {MISSION_STATUS[st]}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <CalendarDays size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(missionDayCount(m.startDateKey, m.endDateKey))} روز
                    </span>
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <Plane size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(mc)} رویداد
                    </span>
                    <span className="num flex items-center gap-1 rounded-full border border-cborder bg-ccard2 px-2 py-0.5 text-[11.5px] font-bold text-csoft">
                      <ClipboardList size={10} style={{ color: "var(--indigo)" }} />
                      {toFa(ac)} تکلیف
                    </span>
                    {cd && (
                      <span className="mr-auto text-[11.5px] font-extrabold" style={{ color: tone.fg }}>
                        {cd}
                      </span>
                    )}
                    <ChevronLeft size={14} className="shrink-0 text-cmuted/60" aria-hidden />
                  </div>
                </button>
              );
}

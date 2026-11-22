"use client";

// بخش «شناسنامهٔ ماموریت» — از MissionDetailDialog جدا شده (بخش شناسنامه)
import type { Dispatch, SetStateAction } from "react";
import { CalendarPlus, MapPin, Plane } from "lucide-react";
import { MISSION_STATUS, type Mission } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { toFa } from "@/lib/format";
import { AdminButton, Badge } from "../../../ui";

export function MissionIdentitySection({
  mission,
  statusKey,
  isOngoing,
  dayNo,
  totalDays,
  setMeetingOpen,
}: {
  mission: Mission;
  statusKey: "closed" | "past" | "ongoing" | "upcoming";
  isOngoing: boolean;
  dayNo: number;
  totalDays: number;
  setMeetingOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* شناسنامه */}
      <section className="rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: "color-mix(in srgb, var(--indigo) 14%, transparent)", color: "var(--indigo)" }}
          >
            <Plane size={24} strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold leading-6">{mission.title}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-bold text-cmuted">
              <MapPin size={13} className="shrink-0" style={{ color: "var(--indigo)" }} />
              {mission.destination}
              <span className="num">
                · {fmtJDate(mission.startDateKey, { withYear: false })} تا {fmtJDate(mission.endDateKey, { withYear: false })}
              </span>
            </p>
          </div>
          <Badge tone={mission.closed ? "neutral" : "primary"}>{MISSION_STATUS[statusKey]}</Badge>
        </div>
        {mission.note && (
          <p className="mt-2.5 rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[13px] font-medium leading-5 text-csoft">
            {mission.note}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <AdminButton onClick={() => setMeetingOpen(true)} tone="primary">
            <CalendarPlus size={14} />
            ثبت رویداد در ماموریت
          </AdminButton>
          <span className="num text-[13px] text-cmuted">
            {isOngoing
              ? `روز ${toFa(Math.min(Math.max(dayNo, 1), totalDays))} از ${toFa(totalDays)}`
              : ""}
          </span>
        </div>
      </section>
    </>
  );
}

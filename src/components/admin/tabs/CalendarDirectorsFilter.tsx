"use client";

// فیلتر مدیران کل — چیپ‌های انتخاب مدیرکل با شمار رویدادهای هرکدام؛ جدا شده از
// CalendarTab به‌صورت مکانیکی (فقط جابجایی کد). state در CalendarTab می‌ماند.

import { Users } from "lucide-react";
import { type Meeting, type Person } from "@/lib/types";
import { toFa } from "@/lib/format";
import { Avatar } from "@/components/app/Avatar";
import { type Dispatch, type SetStateAction } from "react";

export function CalendarDirectorsFilter({
  selectedDg,
  setSelectedDg,
  directors,
  meetings,
}: {
  selectedDg: string;
  setSelectedDg: Dispatch<SetStateAction<string>>;
  directors: Person[];
  meetings: Meeting[];
}) {
  return (
    <div className="border-b border-cborder px-4 py-4 sm:px-5">
      <div className="mb-2 flex items-center gap-1.5 text-[12.5px] font-bold text-cmuted">
        <Users size={13} />
        مدیران کل
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedDg("")}
          aria-pressed={selectedDg === ""}
          className={
            "flex min-h-[34px] shrink-0 items-center gap-2 rounded-full border px-3 text-[12.5px] font-bold transition-colors " +
            (selectedDg === ""
              ? "border-cprimary bg-cprimary-soft text-cprimary"
              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
          }
        >
          همهٔ مدیران
          <span className="num rounded-full bg-ccard px-1.5 py-0.5 text-[11px] font-black text-cmuted">
            {toFa(meetings.filter((meeting) => (meeting.status ?? "scheduled") === "scheduled").length)}
          </span>
        </button>
        {directors.map((d) => {
          const sel = selectedDg === d.id;
          const list = meetings.filter((meeting) => meeting.owners.includes(d.id) && (meeting.status ?? "scheduled") === "scheduled").length;
          return (
            <button
              key={d.id}
              type="button"
            onClick={() => setSelectedDg(sel ? "" : d.id)}
            aria-pressed={sel}
              className={
                "flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-[12.5px] font-bold transition-colors " +
                (sel
                  ? "border-cprimary bg-cprimary-soft text-cprimary"
                  : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
              }
              title={d.role}
            >
              <Avatar name={d.name} color={d.color} src={d.photo} size={20} />
              {d.name}
              <span className="num rounded-full bg-ccard px-1.5 py-0.5 text-[11px] font-black text-cmuted">
                {toFa(list)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

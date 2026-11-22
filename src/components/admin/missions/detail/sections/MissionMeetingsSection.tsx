"use client";

// بخش «رویدادهای ماموریت» — از MissionDetailDialog جدا شده (بخش رویدادها)
import { Plane } from "lucide-react";
import type { Meeting } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";

export function MissionMeetingsSection({
  missionMeetings,
  onOpenMeeting,
}: {
  missionMeetings: Meeting[];
  onOpenMeeting?: (id: string) => void;
}) {
  return (
    <>
      {/* رویدادها ماموریت */}
      <section className="mt-4">
        <h3 className="mb-2 flex items-center gap-2 text-[15px] font-extrabold">
          <Plane size={15} style={{ color: "var(--indigo)" }} />
          برنامهٔ رویدادها سفر
          <span className="num mr-auto text-[12.5px] font-bold text-cmuted">{toFa(missionMeetings.length)} رویداد</span>
        </h3>
        {missionMeetings.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-4 text-center text-[13.5px] font-bold text-cmuted">
            هنوز رویداد‌ای برای این سفر ثبت نشده است
          </p>
        ) : (
          <div className="space-y-2">
            {missionMeetings.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenMeeting?.(m.id)}
                className="flex w-full items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-right transition-colors hover:border-cprimary/40"
              >
                <span className="num flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--indigo) 13%, transparent)", color: "var(--indigo)" }}>
                  <span className="text-[10.5px] font-bold leading-3">{fmtJDate(m.dateKey, { withYear: false })}</span>
                  <span className="text-[12px] font-extrabold leading-4">{fmtTime(m.start)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-extrabold">{m.title}</span>
                  <span className="num mt-0.5 block truncate text-[12px] font-bold text-cmuted">
                    {fmtTime(m.start)} تا {fmtTime(m.end)} — {m.location}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

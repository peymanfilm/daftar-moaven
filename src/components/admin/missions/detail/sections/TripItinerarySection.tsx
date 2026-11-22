"use client";

// بخش «برنامهٔ ساعتی سفر» — از MissionDetailDialog جدا شده (بخش برنامهٔ سفر)
import type { Dispatch, SetStateAction } from "react";
import { Briefcase, MapPin, Plus, Trash2 } from "lucide-react";
import { TRIP_STOP_LABEL, type TripStop } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { fmtTime } from "@/lib/format";
import { AdminButton, EmptyState } from "../../../ui";
import { KIND_ICON, KIND_TONE } from "../meta";

export function TripItinerarySection({
  stops,
  byDay,
  delStop,
  setAddOpen,
}: {
  stops: TripStop[];
  byDay: { dateKey: string; items: TripStop[] }[];
  delStop: (stop: TripStop) => Promise<void>;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* برنامهٔ ساعتی سفر */}
      <section className="mt-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold">برنامهٔ ساعتی سفر</h3>
          <AdminButton onClick={() => setAddOpen(true)}>
            <Plus size={13} />
            افزودن برنامهٔ مسیر
          </AdminButton>
        </div>
        {stops.length === 0 ? (
          <EmptyState icon={<Briefcase size={20} />} title="برنامهٔ مسیری ثبت نشده است" hint="با «افزودن برنامهٔ مسیر» پرواز، رویداد در مسیر و ... را بچینید" />
        ) : (
          <div className="space-y-3">
            {byDay.map((day) =>
              day.items.length === 0 ? null : (
                <div key={day.dateKey}>
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="num text-[13px] font-extrabold">{fmtJDate(day.dateKey, { withYear: false })}</span>
                    <span className="h-px flex-1 bg-cborder" />
                  </div>
                  <div className="space-y-2">
                    {day.items.map((stop) => {
                      const Icon = KIND_ICON[stop.kind];
                      const tone = KIND_TONE[stop.kind];
                      return (
                        <div key={stop.id} className="flex items-start gap-3 rounded-2xl border border-cborder bg-ccard2 p-3">
                          <span className="num flex w-16 shrink-0 flex-col items-center rounded-xl px-1 py-1.5" style={{ background: tone.bg, color: tone.fg }}>
                            <span className="text-[12.5px] font-extrabold leading-4">{fmtTime(stop.startMin)}</span>
                            {stop.endMin != null && <span className="text-[11px] leading-3">تا {fmtTime(stop.endMin)}</span>}
                          </span>
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: tone.bg, color: tone.fg }}>
                            <Icon size={16} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="min-w-0 truncate text-[14.5px] font-extrabold">{stop.title}</span>
                              <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold" style={{ background: tone.bg, color: tone.fg }}>
                                {TRIP_STOP_LABEL[stop.kind]}
                              </span>
                            </div>
                            {stop.location && (
                              <span className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-cmuted">
                                <MapPin size={10} className="shrink-0" />
                                {stop.location}
                              </span>
                            )}
                            {stop.note && <span className="mt-1 block text-[12px] font-medium leading-4 text-cmuted">{stop.note}</span>}
                          </div>
                          <button
                            type="button"
                            onClick={() => void delStop(stop)}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard text-cmuted transition-colors hover:text-cdanger"
                            aria-label={`حذف ${stop.title}`}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </section>
    </>
  );
}

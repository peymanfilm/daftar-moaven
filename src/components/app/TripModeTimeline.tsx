"use client";

// تایم‌لاین برنامه ساعتی ماموریت — از TripModeScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت و رویدادها در TripModeScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { BellRing, Check, Info, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { TRIP_STOP_LABEL, type Mission, type TripStop } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { DAY_ORDINAL, KIND_ICON, KIND_TONE } from "./TripModeMeta";

export function TripModeTimeline({
  stops,
  byDay,
  mission,
  canManageMission,
  isInCalendar,
  registerToCalendar,
  removeTripStop,
  setAddOpen,
}: {
  stops: TripStop[];
  byDay: { dateKey: string; items: TripStop[] }[];
  mission: Mission;
  canManageMission: boolean;
  isInCalendar: (stop: TripStop) => boolean;
  registerToCalendar: (stop: TripStop) => void;
  removeTripStop: (missionId: string, stopId: string) => void;
  setAddOpen: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* ---------- تایم‌لاین برنامه ساعتی ---------- */}
      <div className="mb-2 mt-5 flex items-center justify-between px-0.5">
        <h3 className="text-[15px] font-extrabold text-ctext">برنامه ساعتی ماموریت</h3>
        <span className="num text-[12.5px] font-bold text-cmuted">{toFa(stops.length)} آیتم</span>
      </div>

      <p className="mb-3 flex items-start gap-1.5 rounded-xl border border-cborder bg-ccard2/60 px-3 py-2.5 text-[12px] font-bold leading-4.5 text-cmuted">
        <Info size={13} className="mt-0.5 shrink-0 text-cprimary" />
        رویدادها ماشین و قطار هم مثل بقیه با ساعت دقیق ثبت می‌شوند و با یک لمس به تقویم و یادآورها می‌روند.
      </p>

      {stops.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-6 text-center">
          <p className="text-[14px] font-bold text-cmuted">برنامه ساعتی این ماموریت خالی است</p>
          <p className="mt-1 text-[12.5px] text-cmuted">پرواز، اسکان، بازدید و حتی رویداد در قطار را اضافه کنید</p>
        </div>
      ) : (
        <div className="space-y-4">
          {byDay
            .filter((d) => d.items.length > 0)
            .map((day, di) => (
              <div key={day.dateKey}>
                <h4 className="mb-2 flex items-center gap-2 px-0.5 text-[13.5px] font-extrabold text-csoft">
                  <span className="rounded-lg px-2 py-0.5" style={{ background: "color-mix(in srgb, var(--indigo) 12%, transparent)", color: "var(--indigo)" }}>
                    روز {DAY_ORDINAL[di] ?? toFa(di + 1)}
                  </span>
                  <span className="num text-cmuted">{fmtJDate(day.dateKey, { withYear: false, withWeekday: true })}</span>
                </h4>
                <div className="space-y-2">
                  {day.items.map((stop) => {
                    const Icon = KIND_ICON[stop.kind];
                    const tone = KIND_TONE[stop.kind];
                    const registered = stop.kind === "meeting" && isInCalendar(stop);
                    return (
                      <div
                        key={stop.id}
                        className={
                          "rounded-2xl border bg-ccard px-3.5 py-3 " +
                          (stop.kind === "meeting" ? "border-cprimary/45" : "border-cborder")
                        }
                      >
                        <div className="flex items-start gap-3">
                          {/* ستون ساعت */}
                          <span className="num flex w-[52px] shrink-0 flex-col items-start pt-0.5">
                            <span className="text-[15px] font-extrabold text-ctext">{fmtTime(stop.startMin)}</span>
                            {stop.endMin !== undefined && (
                              <span className="text-[12px] font-bold text-cmuted">تا {fmtTime(stop.endMin)}</span>
                            )}
                          </span>
                          {/* آیکن نوع */}
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                            style={{ background: tone.bg, color: tone.fg }}
                          >
                            <Icon size={18} strokeWidth={1.9} />
                          </span>
                          {/* متن */}
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="min-w-0 truncate text-[14.5px] font-extrabold text-ctext">{stop.title}</span>
                              <span
                                className="shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold"
                                style={{ background: tone.bg, color: tone.fg }}
                              >
                                {TRIP_STOP_LABEL[stop.kind]}
                              </span>
                            </span>
                            {stop.location && (
                              <span className="mt-0.5 flex items-center gap-1 text-[12px] font-bold text-cmuted">
                                <MapPin size={10} className="shrink-0" />
                                {stop.location}
                              </span>
                            )}
                            {stop.note && (
                              <span className="mt-1 block text-[12px] font-medium leading-4 text-cmuted">{stop.note}</span>
                            )}
                            {stop.kind === "meeting" && (
                              registered ? (
                                <span className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-csuccess/10 px-2 py-1 text-[11.5px] font-extrabold text-csuccess">
                                  <Check size={11} />
                                  در تقویم رویدادها ثبت شد
                                </span>
                              ) : canManageMission ? (
                                <button
                                  onClick={() => registerToCalendar(stop)}
                                  className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-cprimary px-2.5 py-1.5 text-[11.5px] font-extrabold text-white transition-transform active:scale-95"
                                >
                                  <BellRing size={11} />
                                  ثبت در تقویم رویدادها
                                </button>
                              ) : null
                            )}
                          </span>
                          {/* حذف — فقط برای دفتر/همسفر */}
                          {canManageMission && (
                            <button
                              onClick={() => {
                                removeTripStop(mission.id, stop.id);
                                toast.info("آیتم از برنامه ماموریت حذف شد");
                              }}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard2 text-cmuted transition-colors hover:text-cdanger"
                              aria-label={`حذف ${stop.title}`}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      )}

      {/* افزودن آیتم — فقط برای دفتر/همسفر */}
      {canManageMission && (
        <button
          onClick={() => setAddOpen(true)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-cprimary/50 bg-cprimary-soft/40 py-3.5 text-[15px] font-extrabold text-cprimary transition-transform active:scale-[0.98]"
        >
          <Plus size={17} />
          افزودن برنامه مسیر
        </button>
      )}
    </>
  );
}

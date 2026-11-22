"use client";

// کارت ماموریت فعال، پنجره دسترس‌پذیری و همسفران — از TripModeScreen جدا شده (تقسیم مکانیکی)
// JSX عیناً از فایل اصلی منتقل شده؛ وضعیت و رویدادها در TripModeScreen باقی است.

import type { Dispatch, SetStateAction } from "react";
import { MapPin, PhoneCall, Plane, Users } from "lucide-react";
import type { Mission, Person } from "@/lib/types";
import { fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { Avatar } from "./Avatar";

export function TripModeTripCard({
  mission,
  isOngoing,
  dayNo,
  totalDays,
  contactFrom,
  contactTo,
  canManageMission,
  setPickFrom,
  setPickTo,
  personById,
}: {
  mission: Mission;
  isOngoing: boolean;
  dayNo: number;
  totalDays: number;
  contactFrom: number;
  contactTo: number;
  canManageMission: boolean;
  setPickFrom: Dispatch<SetStateAction<boolean>>;
  setPickTo: Dispatch<SetStateAction<boolean>>;
  personById: (id: string) => Person;
}) {
  return (
    <>
      {/* ---------- شناسنامه ماموریت ---------- */}
      <section className="glass-card px-4 py-4">
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: "color-mix(in srgb, var(--indigo) 14%, transparent)", color: "var(--indigo)" }}
          >
            <Plane size={24} strokeWidth={1.8} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold leading-6 text-ctext">{mission.title}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-[13.5px] font-bold text-cmuted">
              <MapPin size={13} className="shrink-0" style={{ color: "var(--indigo)" }} />
              {mission.destination}
              <span className="num">· {fmtJDate(mission.startDateKey, { withYear: false })} تا {fmtJDate(mission.endDateKey, { withYear: false })}</span>
            </p>
          </div>
          {isOngoing ? (
            <span
              className="num shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold"
              style={{ background: "color-mix(in srgb, var(--success) 14%, transparent)", color: "var(--success)" }}
            >
              روز {toFa(Math.min(Math.max(dayNo, 1), totalDays))} از {toFa(totalDays)}
            </span>
          ) : (
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-extrabold"
              style={{ background: "color-mix(in srgb, var(--primary) 12%, transparent)", color: "var(--primary)" }}
            >
              ماموریت پیش‌رو
            </span>
          )}
        </div>
        {mission.note && (
          <p className="mt-2.5 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13px] font-medium leading-5 text-csoft">
            {mission.note}
          </p>
        )}
      </section>

      {/* ---------- پنجره دسترس‌پذیری ---------- */}
      <section className="glass-card mt-3 px-4 py-4">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-csuccess text-white">
            <PhoneCall size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15.5px] font-extrabold">پنجره دسترس‌پذیری</h3>
            <p className="mt-1 text-[13px] leading-5 text-cmuted">
              تماس‌های دفتر فقط در این بازه وصل می‌شود؛ بقیه زمان‌ها پیام بگیرند.
            </p>
          </div>
        </div>
        {/* پنجره دسترس‌پذیری — ویرایش فقط برای دفتر/همسفر، برای بقیه فقط نمایش */}
        <div className="mt-3 flex gap-2">
          {canManageMission ? (
            <>
              <button
                onClick={() => setPickFrom(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
              >
                <span className="text-[13px] text-cmuted">از ساعت</span>
                <span className="text-[15.5px] font-extrabold">{fmtTime(contactFrom)}</span>
              </button>
              <button
                onClick={() => setPickTo(true)}
                className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3 transition-colors hover:border-cprimary/50"
              >
                <span className="text-[13px] text-cmuted">تا ساعت</span>
                <span className="text-[15.5px] font-extrabold">{fmtTime(contactTo)}</span>
              </button>
            </>
          ) : (
            <>
              <span className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
                <span className="text-[13px] text-cmuted">از ساعت</span>
                <span className="text-[15.5px] font-extrabold">{fmtTime(contactFrom)}</span>
              </span>
              <span className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3.5 py-3">
                <span className="text-[13px] text-cmuted">تا ساعت</span>
                <span className="text-[15.5px] font-extrabold">{fmtTime(contactTo)}</span>
              </span>
            </>
          )}
        </div>
      </section>

      {/* ---------- همسفران ---------- */}
      {(mission.companions?.length ?? 0) > 0 && (
        <section className="glass-card mt-3 px-4 py-4">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold text-ctext">
            <Users size={15} style={{ color: "var(--indigo)" }} />
            همسفران
          </h3>
          <div className="mt-3 flex flex-wrap gap-3">
            {mission.companions!.map((pid) => {
              const p = personById(pid);
              return (
                <div key={pid} className="flex w-[72px] flex-col items-center gap-1.5">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={40} />
                  <span className="w-full truncate text-center text-[11.5px] font-bold text-cmuted">{p.name}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

"use client";

// حالت سفر (Trip Mode) — برنامه ساعتی سفر از نگاه مدیر دفتر
// نکته کلیدی: رویداد در مسیر (ماشین/قطار/پرواز) هم مثل بقیه برنامه با ساعت دقیق
// ثبت می‌شود و با یک لمس به تقویم رویدادها (و یادآورها) هم می‌رود.
//
// تقسیم مکانیکی: بخش‌های نمایشی به همسایه‌های همین پوشه منتقل شده‌اند —
//   TripModeTripCard (شناسنامه ماموریت / پنجره دسترس‌پذیری / همسفران)،
//   TripModeTimeline (تایم‌لاین برنامه ساعتی)،
//   TripModeAddStopSheet (برگه افزودن آیتم)،
//   TripModeMeta (ثابت‌های KIND_ICON / KIND_TONE / DAY_ORDINAL).
// وضعیت، مجوزها و شنونده‌های فروشگاه اینجا باقی است.

import { useMemo, useState } from "react";
import { ChevronRight, Plane } from "lucide-react";
import { toast } from "sonner";
import { useApp, newId } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import { type Meeting, type Mission, type TripStop } from "@/lib/types";
import { addDaysKey, dateToKey, diffDaysKeys } from "@/lib/jalali";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import { TimePickerSheet } from "./Pickers";
import { TripModeTripCard } from "./TripModeTripCard";
import { TripModeTimeline } from "./TripModeTimeline";
import { AddStopSheet } from "./TripModeAddStopSheet";

export function TripModeScreen({ missionId, onDone }: { missionId?: string; onDone: () => void }) {
  const missions = useApp((s) => s.missions);
  const banner = useMissionBanner(missions);
  const mission = (missionId ? missions.find((m) => m.id === missionId) : undefined) ?? banner;

  return (
    <div className="screen-in flex h-full flex-col" dir="rtl">
      <header className="flex items-center gap-2 border-b border-cborder px-4 py-3.5">
        <button
          onClick={onDone}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-ctext">حالت ماموریت</h1>
      </header>

      {mission ? (
        <TripContent key={mission.id} mission={mission} />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-2xl"
            style={{ background: "color-mix(in srgb, var(--indigo) 13%, transparent)", color: "var(--indigo)" }}
          >
            <Plane size={26} strokeWidth={1.8} />
          </span>
          <p className="text-[15px] font-extrabold text-ctext">ماموریتی فعال یا پیش‌رو وجود ندارد</p>
          <p className="text-[13px] font-bold leading-5 text-cmuted">
            از تب «ماموریت‌ها» ماموریت ثبت کنید تا حالت سفر با برنامه ساعتی فعال شود.
          </p>
        </div>
      )}
    </div>
  );
}

function TripContent({ mission }: { mission: Mission }) {
  const meetings = useApp((s) => s.meetings);
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMission = useApp((s) => s.updateMission);
  const removeTripStop = useApp((s) => s.removeTripStop);
  const addTripStop = useApp((s) => s.addTripStop);
  const personById = usePersonLookup();
  // نوشتن ماموریت: مجوز missions.write + قاعدهٔ دامنهٔ رکورد (دفتر یا همسفرِ همان ماموریت — آینهٔ scope.ts)
  const me = useMe();
  const canManageMission =
    hasAnyPerm(me?.permissions, ["missions.write"]) &&
    (["boss", "secretary"].includes(me?.userRole ?? "") || (mission.companions ?? []).includes(me?.id ?? ""));

  const todayKey = dateToKey(new Date());
  const isOngoing = !mission.closed && mission.startDateKey <= todayKey;
  const dayNo = diffDaysKeys(todayKey, mission.startDateKey) + 1;
  const totalDays = diffDaysKeys(mission.endDateKey, mission.startDateKey) + 1;

  // روزهای سفر
  const dayKeys = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < totalDays; i += 1) list.push(addDaysKey(mission.startDateKey, i));
    return list;
  }, [mission.startDateKey, totalDays]);

  // پنجره دسترس‌پذیری (ذخیره خودکار با هر تغییر)
  const contactFrom = mission.contactFrom ?? 18 * 60;
  const contactTo = mission.contactTo ?? 21 * 60;
  const [pickFrom, setPickFrom] = useState(false);
  const [pickTo, setPickTo] = useState(false);

  const [addOpen, setAddOpen] = useState(false);

  const stops = useMemo(
    () => [...(mission.stops ?? [])].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startMin - b.startMin),
    [mission.stops],
  );

  const isInCalendar = (stop: TripStop): boolean =>
    meetings.some(
      (x: Meeting) => x.missionId === mission.id && x.title === stop.title && x.dateKey === stop.dateKey && x.start === stop.startMin,
    );

  const registerToCalendar = (stop: TripStop) => {
    const meeting: Meeting = {
      id: newId("mtg"),
      title: stop.title,
      dateKey: stop.dateKey,
      start: stop.startMin,
      end: stop.endMin ?? stop.startMin + 60,
      type: "internal_deputy",
      // مالک تقویم توسط سرور برابر با سازندهٔ رویداد تعیین می‌شود
      owners: [],
      missionId: mission.id,
      location: stop.location ?? "در مسیر سفر",
      // ثبت جدید — عضو باید حضورش را تایید کند (وضعیت اولیه «در انتظار پاسخ»)
      participants: (mission.companions ?? []).map((pid) => ({ personId: pid, status: "pending" as const })),
      note: stop.note ?? "",
      createdAt: Date.now(),
    };
    addMeeting(meeting);
    toast.success("رویداد به تقویم اضافه شد", { description: "یادآور سیستمی هم برایش زمان‌بندی می‌شود." });
  };

  // گروه‌بندی آیتم‌ها بر اساس روز
  const byDay = dayKeys.map((dk) => ({ dateKey: dk, items: stops.filter((s) => s.dateKey === dk) }));

  return (
    <>
      <div className="slim-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-28 pt-3">
        <TripModeTripCard
          mission={mission}
          isOngoing={isOngoing}
          dayNo={dayNo}
          totalDays={totalDays}
          contactFrom={contactFrom}
          contactTo={contactTo}
          canManageMission={canManageMission}
          setPickFrom={setPickFrom}
          setPickTo={setPickTo}
          personById={personById}
        />

        <TripModeTimeline
          stops={stops}
          byDay={byDay}
          mission={mission}
          canManageMission={canManageMission}
          isInCalendar={isInCalendar}
          registerToCalendar={registerToCalendar}
          removeTripStop={removeTripStop}
          setAddOpen={setAddOpen}
        />
      </div>

      {/* برگه ساعت‌ها */}
      <TimePickerSheet
        open={pickFrom}
        onClose={() => setPickFrom(false)}
        value={contactFrom}
        onChange={(min) => {
          updateMission(mission.id, { contactFrom: min });
          toast.success("پنجره دسترس‌پذیری به‌روزرسانی شد");
        }}
      />
      <TimePickerSheet
        open={pickTo}
        onClose={() => setPickTo(false)}
        value={contactTo}
        onChange={(min) => {
          updateMission(mission.id, { contactTo: min });
          toast.success("پنجره دسترس‌پذیری به‌روزرسانی شد");
        }}
      />

      <AddStopSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        dayKeys={dayKeys}
        onSave={(stop, register) => {
          addTripStop(mission.id, stop);
          if (stop.kind === "meeting" && register) {
            registerToCalendar({ ...stop, id: "pending" });
          }
        }}
      />
    </>
  );
}

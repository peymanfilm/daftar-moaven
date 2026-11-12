"use client";

// حالت سفر (Trip Mode) — برنامه ساعتی سفر از نگاه مدیر دفتر
// نکته کلیدی: رویداد در مسیر (ماشین/قطار/پرواز) هم مثل بقیه برنامه با ساعت دقیق
// ثبت می‌شود و با یک لمس به تقویم رویدادها (و یادآورها) هم می‌رود.

import { useMemo, useState } from "react";
import {
  BedDouble,
  BellRing,
  Briefcase,
  CarFront,
  Check,
  ChevronRight,
  Coffee,
  Info,
  Landmark,
  MapPin,
  PhoneCall,
  Plane,
  Plus,
  Trash2,
  TrainFront,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, newId } from "@/lib/store";
import { hasAnyPerm } from "@/lib/menu-registry";
import {
  TRIP_STOP_LABEL,
  type Meeting,
  type Mission,
  type TripStop,
  type TripStopKind,
} from "@/lib/types";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "@/lib/jalali";
import { fmtTime, toFa } from "@/lib/format";
import { useMe, usePersonLookup } from "@/hooks/use-people";
import { useMissionBanner } from "@/hooks/use-mission-banner";
import { Avatar } from "./Avatar";
import { Sheet, TimePickerSheet } from "./Pickers";

const KIND_ICON: Record<TripStopKind, React.ElementType> = {
  flight: Plane,
  train: TrainFront,
  car: CarFront,
  meeting: Briefcase,
  visit: Landmark,
  rest: Coffee,
  checkin: BedDouble,
};

/** رنگ تخت هر نوع آیتم — هم‌تراز با توکن‌های globals.css */
const KIND_TONE: Record<TripStopKind, { bg: string; fg: string }> = {
  flight: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  train: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  car: { bg: "color-mix(in srgb, var(--indigo) 14%, transparent)", fg: "var(--indigo)" },
  meeting: { bg: "color-mix(in srgb, var(--primary) 14%, transparent)", fg: "var(--primary)" },
  visit: { bg: "color-mix(in srgb, var(--success) 14%, transparent)", fg: "var(--success)" },
  rest: { bg: "var(--ccard2)", fg: "var(--muted)" },
  checkin: { bg: "var(--ccard2)", fg: "var(--muted)" },
};

const DAY_ORDINAL = ["اول", "دوم", "سوم", "چهارم", "پنجم", "ششم", "هفتم"];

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

/** برگه افزودن برنامه ساعتی مسیر — با انتخاب نوع، روز، و ساعت شروع/پایان */
function AddStopSheet({
  open,
  onClose,
  dayKeys,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  dayKeys: string[];
  onSave: (stop: Omit<TripStop, "id">, registerInCalendar: boolean) => void;
}) {
  const [kind, setKind] = useState<TripStopKind>("meeting");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [dayIdx, setDayIdx] = useState(0);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(10 * 60 + 30);
  const [hasEnd, setHasEnd] = useState(true);
  const [register, setRegister] = useState(true);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);

  const submit = () => {
    if (!title.trim()) {
      toast.error("عنوان برنامه را وارد کنید");
      return;
    }
    if (hasEnd && end <= start) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    onSave(
      {
        kind,
        title: title.trim(),
        location: location.trim() || undefined,
        dateKey: dayKeys[Math.min(dayIdx, dayKeys.length - 1)] ?? dayKeys[0],
        startMin: start,
        endMin: hasEnd ? end : undefined,
      },
      register,
    );
    toast.success("به برنامه سفر اضافه شد");
    setTitle("");
    setLocation("");
    setKind("meeting");
    setDayIdx(0);
    setStart(9 * 60);
    setEnd(10 * 60 + 30);
    setHasEnd(true);
    setRegister(true);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="افزودن برنامه مسیر">
      <div className="space-y-3.5 pb-2">
        {/* نوع برنامه */}
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">نوع برنامه</label>
          <div className="grid grid-cols-4 gap-1.5">
            {(Object.keys(TRIP_STOP_LABEL) as TripStopKind[]).map((k) => {
              const Icon = KIND_ICON[k];
              const sel = kind === k;
              return (
                <button
                  key={k}
                  onClick={() => {
                    setKind(k);
                    if (k === "meeting") setRegister(true);
                  }}
                  className={
                    "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-extrabold transition-all active:scale-95 " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted")
                  }
                >
                  <Icon size={16} strokeWidth={1.9} />
                  {TRIP_STOP_LABEL[k]}
                </button>
              );
            })}
          </div>
        </div>

        {/* عنوان و مکان */}
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">عنوان</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder={kind === "meeting" ? "مثال: کارسوزی برنامه همکاری" : "مثال: حرکت به فرودگاه"}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">مکان (اختیاری)</label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[15px] font-semibold outline-none transition-colors placeholder:text-cmuted focus:border-cprimary/60"
            placeholder={kind === "meeting" ? "قطار اردبیل – تهران، واگن کنفرانس" : "مسیر / آدرس"}
          />
        </div>

        {/* روز سفر */}
        {dayKeys.length > 1 && (
          <div>
            <label className="mb-1.5 block text-[13.5px] font-bold text-csoft">روز سفر</label>
            <div className="flex flex-wrap gap-1.5">
              {dayKeys.map((dk, i) => (
                <button
                  key={dk}
                  onClick={() => setDayIdx(i)}
                  className={
                    "num rounded-xl border px-3 py-2 text-[12.5px] font-extrabold transition-all active:scale-95 " +
                    (dayIdx === i ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted")
                  }
                >
                  روز {DAY_ORDINAL[i] ?? toFa(i + 1)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ساعت‌ها */}
        <div className="flex gap-2">
          <button
            onClick={() => setPickStart(true)}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">شروع</span>
            {fmtTime(start)}
          </button>
          {hasEnd && (
            <button
              onClick={() => setPickEnd(true)}
              className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
            >
              <span className="text-[12px] text-cmuted">پایان</span>
              {fmtTime(end)}
            </button>
          )}
        </div>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-[13px] font-bold text-cmuted">
            <input
              type="checkbox"
              checked={hasEnd}
              onChange={(e) => setHasEnd(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            زمان پایان دارد
          </label>
          {kind === "meeting" && (
            <label className="flex items-center gap-2 text-[13px] font-bold text-cmuted">
              <input
                type="checkbox"
                checked={register}
                onChange={(e) => setRegister(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              ثبت همزمان در تقویم
            </label>
          )}
        </div>

        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cprimary py-3 text-[15.5px] font-extrabold text-white transition-transform active:scale-[0.98]"
        >
          <Check size={16} />
          افزودن به برنامه سفر
        </button>
      </div>

      <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
    </Sheet>
  );
}

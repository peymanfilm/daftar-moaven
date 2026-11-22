"use client";

// دیالوگ جزئیات ماموریت — معادل وب «صفحه ماموریت‌ها»ی اپ موبایل:
// شناسنامهٔ سفر، پنجرهٔ دسترس‌پذیری، برنامهٔ ساعتی (حالت سفر)، رویدادها و
// تکالیف پیوندخورده، پیوند دوبارهٔ تکلیف و ثبت رویداد در ماموریت.

import { useMemo, useState } from "react";
import {
  Briefcase,
  CalendarPlus,
  Check,
  ClipboardList,
  Link2,
  MapPin,
  PhoneCall,
  Plane,
  Plus,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { addTripStop, linkAssignmentMission, removeTripStop } from "@/lib/endpoints";
import { createMeeting, updateMission } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  ASSIGNMENT_STATUS_LABEL,
  MISSION_STATUS,
  TRIP_STOP_LABEL,
  type Assignment,
  type Meeting,
  type Mission,
  type TripStop,
  type TripStopKind,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate, fmtJDateLong } from "@/lib/jalali";
import { clockToMin, fmtTime, minToClock, toFa } from "@/lib/format";
import { AdminButton, AdminDialog, AdminInput, AdminSelect, AdminTextarea, Badge, EmptyState, Field, inputClass } from "../ui";
import { TimeField } from "../TimeField";
import {
  DURATIONS,
  durationChipLabel,
} from "@/components/app/create-meeting/config";
import { DAY_ORDINAL, KIND_ICON, KIND_TONE } from "./detail/meta";
import { AddStopDialog, ContactTimeDialog, LinkAssignmentDialog, MissionMeetingDialog } from "./detail/dialogs";


export function MissionDetailDialog({
  mission,
  users,
  meetings,
  assignments,
  onClose,
  onChanged,
  onOpenMeeting,
}: {
  mission: Mission;
  users: ServerUser[];
  meetings: Meeting[];
  assignments: Assignment[];
  onClose: () => void;
  onChanged: () => void;
  onOpenMeeting?: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [pickContact, setPickContact] = useState<"from" | "to" | null>(null);

  const todayKey = dateToKey(new Date());
  const totalDays = diffDaysKeys(mission.endDateKey, mission.startDateKey) + 1;
  const dayKeys = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < totalDays; i += 1) list.push(addDaysKey(mission.startDateKey, i));
    return list;
  }, [mission.startDateKey, totalDays]);

  const stops = useMemo(
    () => [...(mission.stops ?? [])].sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.startMin - b.startMin),
    [mission.stops],
  );
  const byDay = dayKeys.map((dk) => ({ dateKey: dk, items: stops.filter((s) => s.dateKey === dk) }));

  const missionMeetings = useMemo(
    () =>
      meetings
        .filter((m) => m.missionId === mission.id && m.status !== "cancelled")
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.start - b.start),
    [meetings, mission.id],
  );
  const missionAssignments = useMemo(
    () => assignments.filter((a) => a.missionId === mission.id),
    [assignments, mission.id],
  );
  const unlinked = useMemo(() => assignments.filter((a) => !a.missionId), [assignments]);

  const contactFrom = mission.contactFrom ?? 18 * 60;
  const contactTo = mission.contactTo ?? 21 * 60;

  const setContact = async (min: number) => {
    setBusy(true);
    try {
      if (pickContact === "from") await updateMission(mission.id, { contactFrom: min });
      else await updateMission(mission.id, { contactTo: min });
      toast.success("پنجرهٔ دسترس‌پذیری به‌روزرسانی شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
      setPickContact(null);
    }
  };

  const delStop = async (stop: TripStop) => {
    try {
      await removeTripStop(mission.id, stop.id);
      toast.info("آیتم از برنامهٔ سفر حذف شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const unlink = async (a: Assignment) => {
    try {
      await linkAssignmentMission(a.id, null);
      toast.success("پیوند تکلیف باز شد");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const isOngoing = !mission.closed && mission.startDateKey <= todayKey;
  const dayNo = diffDaysKeys(todayKey, mission.startDateKey) + 1;
  const statusKey = mission.closed ? "closed" : mission.endDateKey < todayKey ? "past" : mission.startDateKey <= todayKey ? "ongoing" : "upcoming";

  return (
    <AdminDialog open wide onClose={onClose} title={mission.title} subtitle={`${mission.destination} — ماموریت`}>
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

      {/* پنجرهٔ دسترس‌پذیری */}
      <section className="mt-3 rounded-2xl border border-cborder bg-ccard2 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-csuccess text-white">
            <PhoneCall size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15px] font-extrabold">پنجرهٔ دسترس‌پذیری</h3>
            <p className="mt-0.5 text-[12.5px] leading-5 text-cmuted">
              تماس‌های دفتر فقط در این بازه وصل می‌شود؛ بقیهٔ زمان‌ها پیام بگیرند.
            </p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setPickContact("from")}
            disabled={busy}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">از ساعت</span>
            {fmtTime(contactFrom)}
          </button>
          <button
            type="button"
            onClick={() => setPickContact("to")}
            disabled={busy}
            className="num flex flex-1 items-center justify-between rounded-xl border border-cborder bg-ccard px-3 py-2.5 text-[14px] font-bold transition-colors hover:border-cprimary/50"
          >
            <span className="text-[12px] text-cmuted">تا ساعت</span>
            {fmtTime(contactTo)}
          </button>
        </div>
      </section>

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

      {/* تکالیف ماموریت */}
      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[15px] font-extrabold">
            <ClipboardList size={15} style={{ color: "var(--indigo)" }} />
            تکالیف و کارهای سفر
            <span className="num text-[12.5px] font-bold text-cmuted">{toFa(missionAssignments.length)} مورد</span>
          </h3>
          <AdminButton onClick={() => setLinkOpen(true)}>
            <Link2 size={13} />
            پیوند تکلیف
          </AdminButton>
        </div>
        {missionAssignments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-cborder bg-ccard2/50 px-4 py-4 text-center text-[13.5px] font-bold text-cmuted">
            تکلیفی به این ماموریت پیوند نخورده است
          </p>
        ) : (
          <div className="space-y-2">
            {missionAssignments.map((a) => (
              <div key={a.id} className="flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-2.5">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-extrabold">{a.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[12px] font-bold text-cmuted">
                    <Badge tone={a.status === "archived" ? "neutral" : a.status === "active" ? "primary" : "warn"}>
                      {ASSIGNMENT_STATUS_LABEL[a.status]}
                    </Badge>
                    <span className="num">مهلت: {fmtJDate(a.deadlineDateKey, { withYear: false })}</span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void unlink(a)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cborder bg-ccard text-cmuted transition-colors hover:text-cdanger"
                  aria-label="بازکردن پیوند"
                >
                  <Unlink size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {addOpen && (
        <AddStopDialog
          dayKeys={dayKeys}
          onClose={() => setAddOpen(false)}
          onSave={async (stop) => {
            try {
              await addTripStop(mission.id, stop);
              toast.success("به برنامهٔ سفر افزوده شد");
              setAddOpen(false);
              onChanged();
            } catch (error) {
              toast.error(errorMessage(error));
            }
          }}
        />
      )}

      {linkOpen && (
        <LinkAssignmentDialog
          candidates={unlinked}
          onClose={() => setLinkOpen(false)}
          onPick={async (a) => {
            try {
              await linkAssignmentMission(a.id, mission.id);
              toast.success("تکلیف به ماموریت پیوند خورد");
              setLinkOpen(false);
              onChanged();
            } catch (error) {
              toast.error(errorMessage(error));
            }
          }}
        />
      )}

      {meetingOpen && (
        <MissionMeetingDialog
          mission={mission}
          users={users}
          dayKeys={dayKeys}
          onClose={() => setMeetingOpen(false)}
          onDone={() => {
            setMeetingOpen(false);
            onChanged();
          }}
        />
      )}

      {pickContact && (
        <ContactTimeDialog
          value={pickContact === "from" ? contactFrom : contactTo}
          title={pickContact === "from" ? "ساعت شروع دسترس‌پذیری" : "ساعت پایان دسترس‌پذیری"}
          onClose={() => setPickContact(null)}
          onSave={(min) => void setContact(min)}
        />
      )}
    </AdminDialog>
  );
}


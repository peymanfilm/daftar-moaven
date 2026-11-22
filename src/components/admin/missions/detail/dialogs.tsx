"use client";

// زیردیالوگ‌های جزئیات ماموریت — از MissionDetailDialog جدا شده (طرح تقسیم، ردیف ۱۹)
import { useMemo, useState } from "react";
import {
  BedDouble,
  Briefcase,
  CalendarPlus,
  CarFront,
  Check,
  ClipboardList,
  Coffee,
  Landmark,
  Link2,
  MapPin,
  PhoneCall,
  Plane,
  Plus,
  TrainFront,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { DAY_ORDINAL, KIND_ICON, KIND_TONE } from "./meta";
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
import { AdminButton, AdminDialog, AdminInput, AdminSelect, AdminTextarea, Badge, EmptyState, Field, inputClass } from "../../ui";
import { TimeField } from "../../TimeField";
import {
  DURATIONS,
  durationChipLabel,
} from "@/components/app/create-meeting/config";

export function AddStopDialog({
  dayKeys,
  onClose,
  onSave,
}: {
  dayKeys: string[];
  onClose: () => void;
  onSave: (stop: Omit<TripStop, "id">) => void;
}) {
  const [kind, setKind] = useState<TripStopKind>("flight");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [dayIdx, setDayIdx] = useState(0);
  const [start, setStart] = useState("09:00");
  const [hasEnd, setHasEnd] = useState(false);
  const [end, setEnd] = useState("10:00");
  const [note, setNote] = useState("");

  const submit = () => {
    if (title.trim().length < 2) {
      toast.error("عنوان را وارد کنید");
      return;
    }
    if (hasEnd && clockToMin(end) <= clockToMin(start)) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    onSave({
      kind,
      title: title.trim(),
      location: location.trim() || undefined,
      dateKey: dayKeys[dayIdx],
      startMin: clockToMin(start),
      endMin: hasEnd ? clockToMin(end) : undefined,
      note: note.trim() || undefined,
    });
  };

  return (
    <AdminDialog open onClose={onClose} title="افزودن برنامهٔ مسیر" subtitle="پرواز، قطار، خودرو، رویداد در مسیر، بازدید و ...">
      <div className="space-y-3">
        <Field label="نوع">
          <div className="grid grid-cols-4 gap-1.5">
            {(Object.keys(TRIP_STOP_LABEL) as TripStopKind[]).map((k) => {
              const Icon = KIND_ICON[k];
              const sel = kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={
                    "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] font-extrabold transition-colors " +
                    (sel ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-cmuted hover:border-cprimary/40")
                  }
                >
                  <Icon size={16} strokeWidth={1.9} />
                  {TRIP_STOP_LABEL[k]}
                </button>
              );
            })}
          </div>
        </Field>
        <Field label="عنوان">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: حرکت به فرودگاه" />
        </Field>
        <Field label="مکان (اختیاری)">
          <AdminInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="مسیر / آدرس" />
        </Field>
        {dayKeys.length > 1 && (
          <Field label="روز سفر">
            <div className="flex flex-wrap gap-1.5">
              {dayKeys.map((dk, i) => (
                <button
                  key={dk}
                  type="button"
                  onClick={() => setDayIdx(i)}
                  className={
                    "num rounded-xl border px-3 py-2 text-[12.5px] font-extrabold transition-colors " +
                    (dayIdx === i ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted")
                  }
                >
                  روز {DAY_ORDINAL[i] ?? toFa(i + 1)}
                </button>
              ))}
            </div>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="ساعت شروع">
            <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" />
          </Field>
          {hasEnd && (
            <Field label="ساعت پایان">
              <TimeField value={end} onChange={setEnd} ariaLabel="ساعت پایان" />
            </Field>
          )}
        </div>
        <label className="flex items-center gap-2 text-[13px] font-bold text-muted">
          <input type="checkbox" checked={hasEnd} onChange={(e) => setHasEnd(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
          زمان پایان دارد
        </label>
        <Field label="یادداشت (اختیاری)">
          <AdminTextarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="جزئیات هماهنگی..." />
        </Field>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" onClick={submit}>
          <Check size={14} />
          افزودن به برنامه
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

export function LinkAssignmentDialog({
  candidates,
  onClose,
  onPick,
}: {
  candidates: Assignment[];
  onClose: () => void;
  onPick: (a: Assignment) => void;
}) {
  return (
    <AdminDialog open onClose={onClose} title="پیوند تکلیف به ماموریت" subtitle="تکالیف بدون ماموریت">
      {candidates.length === 0 ? (
        <EmptyState icon={<ClipboardList size={20} />} title="تکلیف بی‌ماموریتی وجود ندارد" />
      ) : (
        <div className="space-y-2">
          {candidates.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onPick(a)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-right transition-colors hover:border-cprimary/50"
            >
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-bold">{a.title}</span>
                <span className="num mt-0.5 block text-[12px] text-cmuted">
                  مهلت: {fmtJDate(a.deadlineDateKey, { withYear: false })} — {ASSIGNMENT_STATUS_LABEL[a.status]}
                </span>
              </span>
              <Link2 size={14} className="shrink-0 text-cprimary" />
            </button>
          ))}
        </div>
      )}
    </AdminDialog>
  );
}

export function MissionMeetingDialog({
  mission,
  users,
  dayKeys,
  onClose,
  onDone,
}: {
  mission: Mission;
  users: ServerUser[];
  dayKeys: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(dayKeys[0]);
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("11:00");
  const [location, setLocation] = useState(mission.destination);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان رویداد را وارد کنید");
      return;
    }
    setBusy(true);
    try {
      await createMeeting({
        title: title.trim(),
        date,
        start: clockToMin(start),
        end: clockToMin(end),
        type: "internal_deputy",
        location: location.trim() || mission.destination,
        note: "",
        owners: [],
        participants: [],
        required: [],
        missionId: mission.id,
      });
      toast.success("رویدادٔ ماموریت ثبت شد");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog open onClose={onClose} title="ثبت رویداد در ماموریت" subtitle={mission.title}>
      <div className="space-y-3">
        <Field label="عنوان رویداد">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="روز">
            <AdminSelect value={date} onChange={(e) => setDate(e.target.value)}>
              {dayKeys.map((dk) => (
                <option key={dk} value={dk}>
                  {fmtJDateLong(dk)}
                </option>
              ))}
            </AdminSelect>
          </Field>
          <Field label="مکان">
            <AdminInput value={location} onChange={(e) => setLocation(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="شروع">
            <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" />
          </Field>
          <Field label="مدت رویداد">
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              {DURATIONS.map((d) => {
                const selected = clockToMin(end) - clockToMin(start) === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setEnd(minToClock(Math.min(24 * 60, clockToMin(start) + d)))}
                    aria-pressed={selected}
                    className={
                      "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors " +
                      (selected
                        ? "border-cprimary bg-cprimary text-white"
                        : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext")
                    }
                  >
                    {durationChipLabel(d)}
                  </button>
                );
              })}
            </div>
            <p className="num mt-1 text-[11.5px] font-bold text-cmuted">
              پایان: {fmtTime(clockToMin(end))}
            </p>
          </Field>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          ثبت رویداد
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

export function ContactTimeDialog({
  value,
  title,
  onClose,
  onSave,
}: {
  value: number;
  title: string;
  onClose: () => void;
  onSave: (min: number) => void;
}) {
  const [clock, setClock] = useState(minToClock(value));
  return (
    <AdminDialog open onClose={onClose} title={title}>
      <Field label="ساعت">
        <TimeField value={clock} onChange={setClock} ariaLabel="ساعت" />
      </Field>
      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" onClick={() => onSave(clockToMin(clock))}>
          ذخیره
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

"use client";

// دیالوگ ثبت/ویرایش جلسه — هم‌راستا با «فرم ثبت رویداد» اپ موبایل:
// نوع و دامنهٔ جلسه، فیلدهای تدریس، شرکت‌کنندگان و حضور اجباری، تکرار،
// پیوند ماموریت و یادداشت محرمانه.

import { useMemo, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { toast } from "sonner";
import { createMeeting, updateMeeting, type AdminLocation } from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  MEETING_GROUPS,
  MEETING_TYPE_LABEL,
  type Meeting,
  type MeetingScope,
  type MeetingType,
  type Mission,
} from "@/lib/types";
import type { ServerUser } from "@/lib/endpoints";
import { J_WEEKDAYS, dateToKey, fmtJDate, jalaliDow, keyToDate } from "@/lib/jalali";
import { clockToMin, fmtTime, minToClock, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  AdminButton,
  AdminDialog,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Field,
  inputClass,
} from "../ui";
import { TimeField } from "../TimeField";

export function MeetingFormDialog({
  meeting,
  users,
  locations,
  missions,
  meetings,
  defaultMissionId,
  onClose,
  onDone,
}: {
  meeting?: Meeting | null;
  users: ServerUser[];
  locations: AdminLocation[];
  missions: Mission[];
  meetings?: Meeting[];
  defaultMissionId?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const isEdit = Boolean(meeting);
  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);

  const initialType = meeting?.type ?? "internal_deputy";
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external_") ? "external" : "internal");
  const [type, setType] = useState<MeetingType>(initialType);
  const [title, setTitle] = useState(meeting?.title ?? "");
  const [date, setDate] = useState(meeting?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(minToClock(meeting?.start ?? 10 * 60));
  const [end, setEnd] = useState(minToClock(meeting?.end ?? 11 * 60));
  const [location, setLocation] = useState(meeting?.location ?? locations[0]?.name ?? "");
  const [owners, setOwners] = useState<string[]>(meeting?.owners?.length ? meeting.owners : [users[0]?.id ?? ""]);
  const [participants, setParticipants] = useState<string[]>(
    meeting?.participants.map((p) => p.personId) ?? [],
  );
  const [required, setRequired] = useState<string[]>(meeting?.requiredParticipants ?? []);
  const [missionId, setMissionId] = useState(meeting?.missionId ?? defaultMissionId ?? "");
  const [term, setTerm] = useState(meeting?.term ?? "");
  const [courseName, setCourseName] = useState(meeting?.courseName ?? "");
  const [className, setClassName] = useState(meeting?.className ?? "");
  const [sessionNumber, setSessionNumber] = useState(
    meeting?.sessionNumber != null ? String(meeting.sessionNumber) : "",
  );
  const [recurring, setRecurring] = useState(Boolean(meeting?.recurring));
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(
    meeting?.recurring?.pattern ?? "weekly",
  );
  const [recurDays, setRecurDays] = useState<number[]>(meeting?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState(meeting?.recurring?.dayOfMonth ?? 1);
  const [recurEnd, setRecurEnd] = useState(meeting?.recurring?.endDateKey ?? "");
  const [note, setNote] = useState(meeting?.note ?? "");

  const [pickDate, setPickDate] = useState(false);
  const [pickRecurEnd, setPickRecurEnd] = useState(false);
  const [busy, setBusy] = useState(false);

  const isTeaching = type.endsWith("_teaching");

  // تشخیص تداخل با جلسات موجود (شرکت‌کنندگان و مالکان تقویم)
  const conflicts = useMemo(() => {
    const s = clockToMin(start);
    const e = clockToMin(end);
    const watch = new Set([...owners.filter(Boolean), ...participants]);
    return (meetings ?? []).filter(
      (m) =>
        m.id !== meeting?.id &&
        m.status !== "cancelled" &&
        m.dateKey === date &&
        m.start < e &&
        m.end > s &&
        (m.owners.some((o) => watch.has(o)) || m.participants.some((p) => watch.has(p.personId))),
    );
  }, [meetings, meeting?.id, date, start, end, owners, participants]);

  const suggestion = useMemo(() => {
    if (conflicts.length === 0) return null;
    const s = clockToMin(start);
    const e = clockToMin(end);
    const dur = Math.max(30, e - s);
    const after = Math.max(...conflicts.map((c) => c.end));
    return { start: after, end: after + dur };
  }, [conflicts, start, end]);

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const changeScope = (s: MeetingScope) => {
    setScope(s);
    const first = MEETING_GROUPS[s][0];
    if (!MEETING_GROUPS[s].includes(type)) setType(first);
  };

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان جلسه را وارد کنید");
      return;
    }
    if (clockToMin(end) <= clockToMin(start)) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    if (owners.filter(Boolean).length === 0) {
      toast.error("حداقل یک مالک تقویم انتخاب کنید");
      return;
    }
    if (!location.trim()) {
      toast.error("مکان جلسه را وارد کنید");
      return;
    }

    const payload = {
      title: title.trim(),
      date,
      start: clockToMin(start),
      end: clockToMin(end),
      type,
      location: location.trim(),
      owners: owners.filter(Boolean),
      participants: participants.map((id) => ({ userId: id, status: "pending" as const })),
      required,
      missionId: missionId || null,
      note,
      ...(isTeaching
        ? {
            term: term.trim() || null,
            courseName: courseName.trim() || null,
            className: className.trim() || null,
            sessionNumber: sessionNumber ? Number(sessionNumber) : null,
          }
        : {}),
      ...(recurring
        ? {
            recurrence: {
              ...(recurPattern === "weekly"
                ? { pattern: "weekly" as const, daysOfWeek: recurDays }
                : { pattern: "monthly" as const, dayOfMonth: recurDayOfMonth }),
              endDate: recurEnd || undefined,
            },
          }
        : { recurrence: null }),
    };

    setBusy(true);
    try {
      if (isEdit && meeting) {
        await updateMeeting(meeting.id, payload);
        toast.success("جلسه ویرایش شد");
      } else {
        await createMeeting(payload);
        toast.success("جلسه ثبت شد");
      }
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminDialog
      open
      wide
      onClose={onClose}
      title={isEdit ? "ویرایش جلسه" : "جلسهٔ جدید"}
      subtitle={isEdit ? meeting?.title : "ثبت رویداد در تقویم معاونت"}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="دامنه">
            <AdminSelect value={scope} onChange={(e) => changeScope(e.target.value as MeetingScope)}>
              <option value="internal">درون سازمانی</option>
              <option value="external">برون سازمانی</option>
            </AdminSelect>
          </Field>
          <Field label="نوع جلسه">
            <AdminSelect value={type} onChange={(e) => setType(e.target.value as MeetingType)}>
              {MEETING_GROUPS[scope].map((t) => (
                <option key={t} value={t}>
                  {MEETING_TYPE_LABEL[t]}
                </option>
              ))}
            </AdminSelect>
          </Field>
        </div>

        <Field label="عنوان جلسه">
          <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>

        <div className="grid grid-cols-3 gap-3">
          <Field label="تاریخ">
            <button type="button" className={inputClass} onClick={() => setPickDate(true)}>
              <span className="num">{fmtJDate(date)}</span>
            </button>
          </Field>
          <Field label="شروع">
            <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" />
          </Field>
          <Field label="پایان">
            <TimeField value={end} onChange={setEnd} ariaLabel="ساعت پایان" />
          </Field>
        </div>

        {conflicts.length > 0 && (
          <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-3">
            <p className="flex items-center gap-2 text-[11.5px] font-extrabold text-cwarn">
              <AlertTriangle size={14} />
              تداخل زمانی با {toFa(conflicts.length)} جلسهٔ دیگر
            </p>
            <ul className="mt-1.5 space-y-1">
              {conflicts.slice(0, 4).map((c) => (
                <li key={c.id} className="num text-[10.5px] text-csoft">
                  {fmtJDate(c.dateKey, { withYear: false })} · {fmtTime(c.start)}–{fmtTime(c.end)} · {c.title}
                </li>
              ))}
            </ul>
            {suggestion && (
              <button
                type="button"
                onClick={() => {
                  setStart(minToClock(suggestion.start));
                  setEnd(minToClock(suggestion.end));
                }}
                className="mt-2 rounded-xl bg-cwarn px-3 py-1.5 text-[11px] font-bold text-white transition-transform active:scale-95"
              >
                پیشنهاد زمان بدون تداخل: {fmtTime(suggestion.start)} تا {fmtTime(suggestion.end)}
              </button>
            )}
          </div>
        )}

        <Field label="مکان">
          <div className="flex gap-2">
            <AdminSelect
              value={locations.some((l) => l.name === location) ? location : ""}
              onChange={(e) => setLocation(e.target.value)}
              className="max-w-[240px]"
            >
              <option value="">— انتخاب از مکان‌ها —</option>
              {locations.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </AdminSelect>
            <AdminInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="یا مکان دلخواه..." />
          </div>
        </Field>

        {isTeaching && (
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-cborder bg-ccard2 p-3">
            <Field label="ترم">
              <AdminInput value={term} onChange={(e) => setTerm(e.target.value)} placeholder="مثال: ۱۴۰۴-۲" />
            </Field>
            <Field label="نام درس">
              <AdminInput value={courseName} onChange={(e) => setCourseName(e.target.value)} />
            </Field>
            <Field label="کلاس/رشته">
              <AdminInput value={className} onChange={(e) => setClassName(e.target.value)} placeholder="مثال: دهم ریاضی" />
            </Field>
            <Field label="شماره جلسه">
              <AdminInput
                dir="ltr"
                className="num text-left"
                value={sessionNumber}
                onChange={(e) => setSessionNumber(e.target.value)}
                placeholder="1"
              />
            </Field>
          </div>
        )}

        <Field label="مالک تقویم (چه کسی این جلسه را در تقویم ببیند)">
          <div className="flex flex-wrap gap-2">
            {activeUsers.map((u) => {
              const on = owners.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setOwners((prev) => toggle(prev, u.id))}
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                    on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                  }`}
                >
                  {u.name}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="شرکت‌کنندگان">
          <div className="flex flex-wrap gap-2">
            {activeUsers.map((u) => {
              const on = participants.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                    on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40"
                  }`}
                >
                  {u.name}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="حضور اجباری" hint="از میان شرکت‌کنندگان انتخاب‌شده">
          {participants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-4 py-3 text-center text-[11px] font-bold text-cmuted">
              ابتدا شرکت‌کننده انتخاب کنید
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {activeUsers
                .filter((u) => participants.includes(u.id))
                .map((u) => {
                  const on = required.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setRequired((prev) => toggle(prev, u.id))}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                        on ? "border-cwarn bg-cwarn/12 text-cwarn" : "border-cborder bg-ccard2 text-csoft hover:border-cwarn/40"
                      }`}
                    >
                      {u.name}
                    </button>
                  );
                })}
            </div>
          )}
        </Field>

        <Field label="پیوند ماموریت (اختیاری)">
          <AdminSelect value={missionId} onChange={(e) => setMissionId(e.target.value)}>
            <option value="">—</option>
            {missions.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </AdminSelect>
        </Field>

        <div className="rounded-xl border border-cborder bg-ccard2 p-3">
          <label className="flex items-center gap-2 text-[12px] font-bold">
            <input
              type="checkbox"
              checked={recurring}
              onChange={(e) => {
                const v = e.target.checked;
                setRecurring(v);
                if (v && recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(date))]);
              }}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            تکرار جلسه
          </label>
          {recurring && (
            <div className="mt-3 space-y-3">
              <div className="flex rounded-xl border border-cborder bg-ccard p-1">
                {(
                  [
                    { key: "weekly", label: "هفتگی" },
                    { key: "monthly", label: "ماهانه" },
                  ] as { key: "weekly" | "monthly"; label: string }[]
                ).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setRecurPattern(p.key)}
                    className={`flex-1 rounded-lg py-1.5 text-[11.5px] font-bold transition-colors ${
                      recurPattern === p.key ? "bg-cprimary text-white" : "text-cmuted"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {recurPattern === "weekly" ? (
                <div className="flex flex-wrap gap-2">
                  {J_WEEKDAYS.map((d, i) => {
                    const on = recurDays.includes(i);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          setRecurDays((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]))
                        }
                        className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-colors ${
                          on ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard text-cmuted"
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <Field label="روز ماه">
                  <AdminInput
                    dir="ltr"
                    className="num text-left"
                    type="number"
                    min={1}
                    max={31}
                    value={recurDayOfMonth}
                    onChange={(e) => setRecurDayOfMonth(Math.min(31, Math.max(1, Number(e.target.value) || 1)))}
                  />
                </Field>
              )}
              <Field label="تاریخ پایان تکرار (اختیاری)">
                <button type="button" className={inputClass} onClick={() => setPickRecurEnd(true)}>
                  <span className="num">{recurEnd ? fmtJDate(recurEnd) : "—"}</span>
                </button>
              </Field>
            </div>
          )}
        </div>

        <Field label="یادداشت محرمانه (فقط رئیس و مسئول دفتر)">
          <AdminTextarea value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={date} onChange={setDate} />
      <JalaliDatePicker open={pickRecurEnd} onClose={() => setPickRecurEnd(false)} value={recurEnd || date} onChange={setRecurEnd} />

      <div className="mt-5 flex justify-end gap-2">
        <AdminButton onClick={onClose}>انصراف</AdminButton>
        <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
          <Check size={14} />
          {isEdit ? "ذخیرهٔ تغییرات" : "ثبت جلسه"}
        </AdminButton>
      </div>
    </AdminDialog>
  );
}

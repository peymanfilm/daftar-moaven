"use client";

// دیالوگ ثبت/ویرایش رویداد — هم‌راستا با «فرم ثبت رویداد» اپ موبایل:
// نوع و دامنه، شرح/دستور جلسه، زمان و مکان تفصیلی (نام آزاد + آدرس + توضیح)،
// واحدهای سازمانی (برگزارکننده/میزبان/مرتبط + ثبت واحد جدید)، شرکت‌کنندگان
// داخلی با نقش، مهمانان بیرونی (دفترچه/گوشی/دستی)، پذیرایی، تدریس، تکرار
// و یادداشت محرمانه.

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  Check,
  Coffee,
  Globe,
  GraduationCap,
  Network,
  Plus,
  Repeat,
  ScrollText,
  Settings2,
  Tag,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  createMeeting,
  createOrgUnit,
  fetchOrgUnits,
  updateMeeting,
  type AdminLocation,
  type OrgUnit,
} from "@/lib/admin-api";
import { errorMessage } from "@/lib/api";
import {
  meetingBadgeLabel,
  type Meeting,
  type MeetingScope,
  type MeetingType,
  type MealType,
  type Mission,
  type ParticipantRole,
} from "@/lib/types";
import { MEAL_TYPE_LABEL, PARTICIPANT_ROLE_LABEL } from "@/lib/sms-templates";
import type { ServerUser } from "@/lib/endpoints";
import { J_WEEKDAYS, dateToKey, fmtJDate, fmtJDateLong, jalaliDow, keyToDate } from "@/lib/jalali";
import { clockToMin, fmtTime, minToClock, toFa } from "@/lib/format";
import { JalaliDatePicker } from "@/components/app/Pickers";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  SUBTYPE_SHORT,
  TYPE_FOR,
  categoryOf,
  durationChipLabel,
  type TopCategory,
} from "@/components/app/create-meeting/config";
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
import { GuestsEditor, type GuestRow } from "./GuestsEditor";

type AccentTone = "primary" | "info" | "success" | "warn" | "neutral";

const ACCENTS: Record<AccentTone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 12%, transparent)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 12%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 12%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 10%, transparent)" },
};

const CATEGORY_TONES: Record<TopCategory, AccentTone> = {
  jalaseh: "primary",
  malalez: "info",
  bazdid: "warn",
  amoozesh: "success",
};

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "other"];
const ROLES: ParticipantRole[] = ["member", "chair", "secretary", "guest"];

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
  /** پس از ذخیرهٔ موفق — رویداد ساخته‌شده (برای اطلاع فیلتر) */
  onDone: (created?: Meeting) => void;
}) {
  const isEdit = Boolean(meeting);
  const activeUsers = useMemo(() => users.filter((u) => u.isActive !== false), [users]);

  const initialType = meeting?.type ?? "internal_deputy";
  const [topCategory, setTopCategory] = useState<TopCategory>(() => categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external_") ? "external" : "internal");
  const [type, setType] = useState<MeetingType>(initialType);
  const [title, setTitle] = useState(meeting?.title ?? "");
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "");
  const [date, setDate] = useState(meeting?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(minToClock(meeting?.start ?? 10 * 60));
  const [end, setEnd] = useState(minToClock(meeting?.end ?? 11 * 60));
  const [location, setLocation] = useState(meeting?.location ?? locations[0]?.name ?? "");
  const [locationAddress, setLocationAddress] = useState(meeting?.locationAddress ?? "");
  const [locationNotes, setLocationNotes] = useState(meeting?.locationNotes ?? "");
  const [participants, setParticipants] = useState<string[]>(
    meeting?.participants.map((p) => p.personId) ?? [],
  );
  const [roles, setRoles] = useState<Record<string, ParticipantRole>>(() => {
    const map: Record<string, ParticipantRole> = {};
    for (const p of meeting?.participants ?? []) if (p.role) map[p.personId] = p.role;
    return map;
  });
  const [guests, setGuests] = useState<GuestRow[]>(() =>
    (meeting?.guests ?? []).map((g) => ({
      name: g.name,
      position: g.position ?? "",
      org: g.org ?? "",
      mobile: g.mobile ?? "",
      role: g.role ?? "member",
      contactId: g.contactId ?? null,
    })),
  );
  // واحدهای سازمانی
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [organizerUnitId, setOrganizerUnitId] = useState(meeting?.organizerUnitId ?? "");
  const [hostUnitId, setHostUnitId] = useState(meeting?.hostUnitId ?? "");
  const [relatedUnitIds, setRelatedUnitIds] = useState<string[]>(meeting?.relatedUnitIds ?? []);
  const [newUnitName, setNewUnitName] = useState("");
  const [creatingUnit, setCreatingUnit] = useState(false);

  // پذیرایی
  const [mealEnabled, setMealEnabled] = useState(Boolean(meeting?.mealEnabled));
  const [mealType, setMealType] = useState<MealType>(meeting?.mealType ?? "lunch");
  const [mealNotes, setMealNotes] = useState(meeting?.mealNotes ?? "");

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

  // فهرست واحدهای سازمانی
  useEffect(() => {
    void (async () => {
      try {
        setUnits(await fetchOrgUnits());
      } catch {
        /* فهرست واحدها بحرانی نیست */
      }
    })();
  }, []);

  // وضعیت پاسخ قبلی شرکت‌کنندگان هنگام ویرایش حفظ می‌شود؛ اعضای تازه pending می‌مانند تا حضورشان را تایید کنند.
  const priorStatus = useMemo(
    () => new Map((meeting?.participants ?? []).map((p) => [p.personId, p.status])),
    [meeting],
  );

  const isTeaching = type.endsWith("_teaching");
  const activeCategory = CATEGORIES.find((c) => c.key === topCategory) ?? CATEGORIES[0];
  const ActiveCategoryIcon = activeCategory.icon;
  const activeTone = ACCENTS[CATEGORY_TONES[topCategory]];

  // تشخیص تداخل با جلسات موجود (شرکت‌کنندگان و مالکان تقویم)
  const conflicts = useMemo(() => {
    const s = clockToMin(start);
    const e = clockToMin(end);
    const watch = new Set([...participants, ...(meeting?.owners ?? [])]);
    return (meetings ?? []).filter(
      (m) =>
        m.id !== meeting?.id &&
        m.status !== "cancelled" &&
        m.dateKey === date &&
        m.start < e &&
        m.end > s &&
        (m.owners.some((o) => watch.has(o)) || m.participants.some((p) => watch.has(p.personId))),
    );
  }, [meetings, meeting?.id, date, start, end, meeting?.owners, participants]);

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

  const applyCategory = (cat: TopCategory) => {
    setTopCategory(cat);
    if (cat === "jalaseh" && scope === "internal") {
      if (!JALASEH_SUBTYPES.includes(type)) setType("internal_deputy");
    } else {
      setType(TYPE_FOR[cat][scope]);
    }
  };

  const applyScope = (s: MeetingScope) => {
    setScope(s);
    if (topCategory === "jalaseh" && s === "internal") {
      if (!JALASEH_SUBTYPES.includes(type)) setType("internal_deputy");
    } else {
      setType(TYPE_FOR[topCategory][s]);
    }
  };

  const addUnit = async () => {
    const name = newUnitName.trim();
    if (name.length < 2) {
      toast.error("نام واحد را وارد کنید");
      return;
    }
    setCreatingUnit(true);
    try {
      const unit = await createOrgUnit(name);
      setUnits((prev) => (prev.some((u) => u.id === unit.id) ? prev : [...prev, unit]));
      setNewUnitName("");
      toast.success(`واحد «${unit.name}» ثبت شد`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setCreatingUnit(false);
    }
  };

  // اعتبارسنجی مهمان‌ها — نام الزامی؛ شماره فقط برای پیامک
  const guestsInvalid = guests.some((g) => g.name.trim().length === 0);
  const guestsDuplicate = (() => {
    const seen = new Set<string>();
    for (const g of guests) {
      const key = `${g.name.trim()}::${g.mobile.replace(/[^\d]/g, "")}`;
      if (seen.has(key)) return true;
      if (g.name.trim()) seen.add(key);
    }
    return false;
  })();

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error("عنوان جلسه را وارد کنید");
      return;
    }
    if (clockToMin(end) <= clockToMin(start)) {
      toast.error("ساعت پایان باید بعد از شروع باشد");
      return;
    }
    if (!location.trim()) {
      toast.error("مکان جلسه را وارد کنید");
      return;
    }
    if (guestsInvalid) {
      toast.error("نام همهٔ مهمانان الزامی است — ردیف‌های خالی را حذف کنید");
      return;
    }
    if (guestsDuplicate) {
      toast.error("مهمان تکراری — هر فرد فقط یک‌بار در جلسه اضافه می‌شود");
      return;
    }
    if (recurring && recurPattern === "weekly" && recurDays.length === 0) {
      toast.error("برای تکرار هفتگی حداقل یک روز هفته را انتخاب کنید");
      return;
    }

    const payload = {
      title: title.trim(),
      date,
      start: clockToMin(start),
      end: clockToMin(end),
      type,
      location: location.trim(),
      owners: meeting?.owners ?? [],
      participants: participants.map((id) => ({
        userId: id,
        // وضعیت پاسخ قبلی حفظ می‌شود؛ اعضای تازه pending می‌مانند
        status: priorStatus.get(id) ?? ("pending" as const),
        role: roles[id],
      })),
      required: participants,
      guests: guests
        .filter((g) => g.name.trim())
        .map((g) => ({
          name: g.name.trim(),
          position: g.position.trim() || null,
          org: g.org.trim() || null,
          mobile: g.mobile.trim() || null,
          role: g.role,
          contactId: g.contactId ?? null,
        })),
      agenda: agenda.trim() || null,
      locationAddress: locationAddress.trim() || null,
      locationNotes: locationNotes.trim() || null,
      organizerUnitId: organizerUnitId || null,
      hostUnitId: hostUnitId || null,
      relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
      mealEnabled,
      mealType: mealEnabled ? mealType : null,
      mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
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
        const updated = await updateMeeting(meeting.id, payload);
        toast.success("رویداد ویرایش شد");
        onDone(updated);
      } else {
        const created = await createMeeting(payload);
        toast.success("رویداد ثبت شد", { description: "فهرست بدون رفرش به‌روز می‌شود" });
        onDone(created);
      }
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
      title={isEdit ? "ویرایش رویداد" : "رویداد جدید"}
      subtitle={isEdit ? meeting?.title : "ثبت رویداد در تقویم معاونت"}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: activeTone.soft, color: activeTone.color }}
            aria-hidden
          >
            <ActiveCategoryIcon size={19} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-cmuted">در حال ثبت</p>
            <h3 className="truncate text-[15px] font-black text-ctext">
              {activeCategory.label} · {scope === "internal" ? "درون سازمانی" : "برون سازمانی"}
            </h3>
          </div>
          <span className="hidden shrink-0 rounded-full border border-cborder bg-ccard px-2.5 py-1 text-[11px] font-bold text-csoft sm:inline-flex">
            {meetingBadgeLabel(type)}
          </span>
        </div>

        <FormSection tone="primary" icon={<Tag size={16} />} title="نوع و دامنه" hint="دسته‌بندی و سطح برگزاری">
          <Field label="نوع رویداد">
            <div className="grid grid-cols-4 gap-2">
              {CATEGORIES.map((c) => {
                const selected = c.key === topCategory;
                const tone = ACCENTS[CATEGORY_TONES[c.key]];
                const Icon = c.icon;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => applyCategory(c.key)}
                    aria-pressed={selected}
                    style={selected ? { borderColor: tone.color, background: tone.soft, color: tone.color } : undefined}
                    className={`flex min-h-[66px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-[12.5px] font-bold transition-colors ${
                      selected ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40 hover:text-ctext"
                    }`}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg"
                      style={{ background: tone.soft, color: tone.color }}
                      aria-hidden
                    >
                      <Icon size={15} />
                    </span>
                    {c.label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="دامنه">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyScope("internal")}
                aria-pressed={scope === "internal"}
                style={
                  scope === "internal"
                    ? { borderColor: ACCENTS.primary.color, background: ACCENTS.primary.soft, color: ACCENTS.primary.color }
                    : undefined
                }
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-[13.5px] font-bold transition-colors ${
                  scope === "internal" ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                }`}
              >
                <Building2 size={16} aria-hidden />
                درون سازمانی
              </button>
              <button
                type="button"
                onClick={() => applyScope("external")}
                aria-pressed={scope === "external"}
                style={
                  scope === "external"
                    ? { borderColor: ACCENTS.info.color, background: ACCENTS.info.soft, color: ACCENTS.info.color }
                    : undefined
                }
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-[13.5px] font-bold transition-colors ${
                  scope === "external" ? "" : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                }`}
              >
                <Globe size={16} aria-hidden />
                برون سازمانی
              </button>
            </div>
          </Field>

          {topCategory === "jalaseh" && scope === "internal" && (
            <Field label="سطح برگزاری">
              <div className="flex flex-wrap gap-2">
                {JALASEH_SUBTYPES.map((t) => {
                  const selected = type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setType(t)}
                      aria-pressed={selected}
                      className={`rounded-xl border px-3 py-2 text-[13px] font-bold transition-colors ${
                        selected
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                      }`}
                    >
                      {SUBTYPE_SHORT[t]}
                    </button>
                  );
                })}
              </div>
            </Field>
          )}
        </FormSection>

        <FormSection tone="info" icon={<CalendarClock size={16} />} title="زمان، مکان و شرح" hint="عنوان، تاریخ، ساعت، محل و دستور جلسه">
          <Field label="عنوان جلسه">
            <AdminInput value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <Field label="شرح جلسه / دستور جلسه (اختیاری)">
            <AdminTextarea
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              placeholder="مثال: بررسی پیشنهادهای همکاری و تعیین مسئول پیگیری"
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="تاریخ">
              <button type="button" className={inputClass} onClick={() => setPickDate(true)}>
                <span className="num">{fmtJDateLong(date)}</span>
              </button>
            </Field>
            <Field label="ساعت شروع">
              <TimeField value={start} onChange={setStart} ariaLabel="ساعت شروع" />
            </Field>
            <Field label="ساعت پایان">
              <TimeField value={end} onChange={setEnd} ariaLabel="ساعت پایان" />
            </Field>
          </div>

          {/* مدت رویداد — ساعت پایان در فیلد بالا به‌صورت دستی هم قابل ویرایش است؛
              چیپ‌های زیر میان‌بر انتخاب سریع مدت‌اند و همان فیلد پایان را به‌روز می‌کنند. */}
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
                      "shrink-0 rounded-full border px-3.5 py-1.5 text-[13.5px] font-bold transition-colors " +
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
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-cmuted">
              <CalendarClock size={12} aria-hidden />
              زمان پایان:
              <span className="num font-extrabold text-ctext">{fmtTime(clockToMin(end))}</span>
            </p>
          </Field>

          {conflicts.length > 0 && (
            <div className="rounded-xl border border-cwarn/40 bg-cwarn/10 px-3 py-3">
              <p className="flex items-center gap-2 text-[13.5px] font-extrabold text-cwarn">
                <AlertTriangle size={14} />
                تداخل زمانی با {toFa(conflicts.length)} جلسهٔ دیگر
              </p>
              <ul className="mt-1.5 space-y-1">
                {conflicts.slice(0, 4).map((c) => (
                  <li key={c.id} className="num text-[12.5px] text-csoft">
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
                  className="mt-2 rounded-xl bg-cwarn px-3 py-1.5 text-[13px] font-bold text-white transition-transform active:scale-95"
                >
                  پیشنهاد زمان بدون تداخل: {fmtTime(suggestion.start)} تا {fmtTime(suggestion.end)}
                </button>
              )}
            </div>
          )}

          <Field label="مکان رویداد">
            <AdminInput
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              list="meeting-locations-list"
              placeholder="نام مکان — آزاد (مثلاً سالن فرمانداری)"
              aria-label="نام مکان رویداد"
            />
            <datalist id="meeting-locations-list">
              {locations.map((l) => (
                <option key={l.id} value={l.name} />
              ))}
            </datalist>
            <p className="mt-1 text-[11.5px] text-cmuted">
              مکان می‌تواند در معاونت یا سازمان دیگری باشد؛ از فهرست پیشنهادی انتخاب کنید یا نام جدید بنویسید.
            </p>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="آدرس مکان (اختیاری)">
              <AdminInput
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="مثال: ساختمان مرکزی، طبقهٔ دوم"
              />
            </Field>
            <Field label="توضیحات مکان (اختیاری)">
              <AdminInput
                value={locationNotes}
                onChange={(e) => setLocationNotes(e.target.value)}
                placeholder="مثال: از در ورودی شمالی وارد شوید"
              />
            </Field>
          </div>
        </FormSection>

        <FormSection tone="neutral" icon={<Network size={16} />} title="واحدهای سازمانی" hint="برگزارکننده، میزبان و واحدهای مرتبط (جلسهٔ مشترک)">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="واحد برگزارکننده (اختیاری)">
              <AdminSelect value={organizerUnitId} onChange={(e) => setOrganizerUnitId(e.target.value)}>
                <option value="">—</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </AdminSelect>
            </Field>
            <Field label="واحد میزبان (اختیاری)">
              <AdminSelect value={hostUnitId} onChange={(e) => setHostUnitId(e.target.value)}>
                <option value="">—</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </AdminSelect>
            </Field>
          </div>

          <Field label="سایر واحدهای مرتبط (جلسهٔ مشترک چند معاونت/واحد)">
            <div className="flex flex-wrap gap-2">
              {units
                .filter((u) => u.id !== organizerUnitId && u.id !== hostUnitId)
                .map((u) => {
                  const on = relatedUnitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setRelatedUnitIds((prev) => toggle(prev, u.id))}
                      aria-pressed={on}
                      className={`rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors ${
                        on
                          ? "border-cprimary bg-cprimary-soft text-cprimary"
                          : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                      }`}
                    >
                      {on && <Check size={11} className="ml-1 inline" aria-hidden />}
                      {u.name}
                    </button>
                  );
                })}
              {units.length === 0 && (
                <p className="text-[12px] font-semibold text-cmuted">هنوز واحدی ثبت نشده است — اولین واحد را اضافه کنید</p>
              )}
            </div>
          </Field>

          <Field label="ثبت واحد جدید">
            <div className="flex gap-2">
              <AdminInput
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="مثال: معاونت برنامه‌ریزی و توسعه"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addUnit();
                  }
                }}
              />
              <AdminButton tone="primary" busy={creatingUnit} onClick={() => void addUnit()}>
                <Plus size={13} />
                ثبت
              </AdminButton>
            </div>
          </Field>
        </FormSection>

        <FormSection
          tone="success"
          icon={<Users size={16} />}
          title="شرکت‌کنندگان داخلی"
          hint={
            participants.length
              ? `${toFa(participants.length)} نفر انتخاب شده — نقش هر فرد قابل تعیین است`
              : "مدیران سامانه — نقش (رئیس/دبیر/عضو) در صورت نیاز"
          }
        >
          {/* انتخاب همه / لغو انتخاب همه — با یک کلیک */}
          <div className="flex items-center justify-between gap-2">
            <span className="num text-[12.5px] font-bold text-cmuted">
              {toFa(participants.length)} از {toFa(activeUsers.length)} نفر
            </span>
            <button
              type="button"
              onClick={() => {
                const allOn = activeUsers.length > 0 && participants.length === activeUsers.length;
                setParticipants(allOn ? [] : activeUsers.map((u) => u.id));
              }}
              aria-pressed={activeUsers.length > 0 && participants.length === activeUsers.length}
              className={
                "flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition-colors " +
                (activeUsers.length > 0 && participants.length === activeUsers.length
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard text-csoft hover:border-cprimary/50 hover:text-cprimary")
              }
            >
              <Check size={13} aria-hidden />
              {activeUsers.length > 0 && participants.length === activeUsers.length
                ? "لغو انتخاب همه"
                : "انتخاب همه"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {activeUsers.map((u) => {
              const on = participants.includes(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setParticipants((prev) => toggle(prev, u.id))}
                  aria-pressed={on}
                  className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-bold transition-colors ${
                    on
                      ? "border-csuccess bg-csuccess/10 text-csuccess"
                      : "border-cborder bg-ccard text-csoft hover:border-csuccess/40"
                  }`}
                >
                  {on && <Check size={12} aria-hidden />}
                  {u.name}
                </button>
              );
            })}
          </div>

          {participants.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11.5px] font-bold text-cmuted">نقش در جلسه (اختیاری):</p>
              {participants.map((pid) => (
                <div key={pid} className="flex items-center justify-between gap-2 rounded-lg border border-cborder bg-ccard px-3 py-1.5">
                  <span className="truncate text-[13px] font-bold text-csoft">
                    {activeUsers.find((u) => u.id === pid)?.name ?? pid}
                  </span>
                  <AdminSelect
                    value={roles[pid] ?? "member"}
                    onChange={(e) => setRoles((prev) => ({ ...prev, [pid]: e.target.value as ParticipantRole }))}
                    aria-label={`نقش ${activeUsers.find((u) => u.id === pid)?.name ?? ""}`}
                    className="w-36"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {PARTICIPANT_ROLE_LABEL[r]}
                      </option>
                    ))}
                  </AdminSelect>
                </div>
              ))}
            </div>
          )}
        </FormSection>

        <FormSection
          tone="warn"
          icon={<Users size={16} />}
          title="مهمانان بیرونی"
          hint="بدون حساب کاربری — نام الزامی؛ شماره فقط برای پیامک"
        >
          <GuestsEditor guests={guests} onChange={setGuests} />
        </FormSection>

        <FormSection tone="primary" icon={<Coffee size={16} />} title="پذیرایی و وعدهٔ غذایی" hint="اختیاری — فقط رویدادهای همراه وعده">
          <label className="flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard p-3 text-[13.5px] font-bold">
            <span className="flex items-center gap-2">
              <Coffee size={15} className="text-cprimary" aria-hidden />
              این رویداد همراه با وعدهٔ غذایی است
            </span>
            <input
              type="checkbox"
              checked={mealEnabled}
              onChange={(e) => setMealEnabled(e.target.checked)}
              className="h-4 w-4 accent-[var(--primary)]"
            />
          </label>

          {mealEnabled && (
            <div className="space-y-3">
              <Field label="نوع وعده">
                <div className="flex flex-wrap gap-2">
                  {MEAL_TYPES.map((mt) => (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => setMealType(mt)}
                      aria-pressed={mealType === mt}
                      className={`rounded-xl border px-3.5 py-2 text-[13px] font-bold transition-colors ${
                        mealType === mt
                          ? "border-cprimary bg-cprimary text-white"
                          : "border-cborder bg-ccard text-csoft hover:border-cprimary/40"
                      }`}
                    >
                      {MEAL_TYPE_LABEL[mt]}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label="توضیحات پذیرایی (اختیاری)">
                <AdminInput
                  value={mealNotes}
                  onChange={(e) => setMealNotes(e.target.value)}
                  placeholder="مثال: پذیرایی صبحانه برای مهمانان — رستوران طبقهٔ همکف"
                />
              </Field>
            </div>
          )}
        </FormSection>

        {isTeaching && (
          <FormSection tone="warn" icon={<GraduationCap size={16} />} title="مشخصات آموزشی" hint="فقط برای رویدادهای تدریس">
            <div className="grid grid-cols-2 gap-3">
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
          </FormSection>
        )}

        <FormSection tone="neutral" icon={<Settings2 size={16} />} title="تنظیمات پیشرفته" hint="ماموریت، تکرار و یادداشت محرمانه">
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

          <div className="rounded-xl border border-cborder bg-ccard p-3">
            <label className="flex items-center justify-between gap-2 text-[13.5px] font-bold">
              <span className="flex items-center gap-2">
                <Repeat size={15} className="text-cprimary" aria-hidden />
                تکرار رویداد
              </span>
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
            </label>
            {recurring && (
              <div className="mt-3 space-y-3">
                <div className="flex rounded-xl border border-cborder bg-ccard2 p-1">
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
                      className={`flex-1 rounded-lg py-1.5 text-[13.5px] font-bold transition-colors ${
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
                          className={`rounded-xl border px-3 py-1.5 text-[13px] font-bold transition-colors ${
                            on ? "border-cprimary bg-cprimary text-white" : "border-cborder bg-ccard2 text-cmuted"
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
                    <span className="num">{recurEnd ? fmtJDateLong(recurEnd) : "—"}</span>
                  </button>
                </Field>
              </div>
            )}
          </div>

          <Field label="یادداشت محرمانه (فقط رئیس و مسئول دفتر)">
            <AdminTextarea value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </FormSection>
      </div>

      <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={date} onChange={setDate} />
      <JalaliDatePicker open={pickRecurEnd} onClose={() => setPickRecurEnd(false)} value={recurEnd || date} onChange={setRecurEnd} />

      <div className="mt-4 flex flex-col gap-2 rounded-2xl border border-cborder bg-ccard2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-[11.5px] text-cmuted">
          <ScrollText size={12} aria-hidden />
          پس از ثبت، رویداد بلافاصله در فهرست و تقویم معاونت نمایش داده می‌شود.
        </p>
        <div className="flex justify-end gap-2">
          <AdminButton onClick={onClose}>انصراف</AdminButton>
          <AdminButton tone="primary" busy={busy} onClick={() => void submit()}>
            <Check size={14} />
            {isEdit ? "ذخیرهٔ تغییرات" : "ثبت رویداد"}
          </AdminButton>
        </div>
      </div>
    </AdminDialog>
  );
}

function FormSection({
  icon,
  title,
  hint,
  tone,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  tone: AccentTone;
  children: ReactNode;
}) {
  const accent = ACCENTS[tone];
  return (
    <section className="rounded-2xl border border-cborder bg-ccard2/50 p-3.5">
      <header className="mb-3 flex items-center gap-2.5">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          style={{ background: accent.soft, color: accent.color }}
          aria-hidden
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-extrabold text-ctext">{title}</h3>
          {hint && <p className="mt-0.5 truncate text-[11px] text-cmuted">{hint}</p>}
        </div>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

"use client";

// صفحه ۳: ثبت و تنظیم رویدادٔ جدید — لایهٔ «نما» (Flat، توکن‌محور)
//
// این صفحه دیگر منطق ندارد؛ همهٔ وضعیت و محاسبات در هوک useCreateMeeting،
// اجزای کوچک در create-meeting/ui و برگه‌ها در create-meeting/sheets هستند.
//
//   ۱) افشای تدریجی گزینه‌های وابسته
//   ۲) خطای درون‌خطی + دلیل غیرفعال بودن دکمهٔ ثبت
//   ۳) بدون سایه/گرادیان — عمق فقط با border و رنگ نرم
//   ۴) اهداف لمسی ≥ ۴۴px، اعداد فارسی با کلاس num، RTL کامل، تم روشن/تیره

import {
  AlertTriangle,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Coffee,
  Globe,
  GraduationCap,
  MapPin,
  Network,
  PenLine,
  Plus,
  Repeat,
  ScrollText,
  Tag,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { usePersonLookup } from "@/hooks/use-people";
import { meetingBadgeLabel } from "@/lib/types";
import { MEAL_TYPE_LABEL } from "@/lib/sms-templates";
import type { MealType } from "@/lib/types";
import { J_WEEKDAYS, J_WEEKDAYS_SHORT, addDaysKey, fmtJDate, fmtJDateLong } from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/shared/Switch";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  SUBTYPE_SHORT,
  durationChipLabel,
} from "./create-meeting/config";
import { Section } from "./create-meeting/ui/Section";
import { Choice } from "./create-meeting/ui/Choice";
import { PickerRow } from "./create-meeting/ui/PickerRow";
import { ErrorLine } from "./create-meeting/ui/ErrorLine";
import { LocationSheet } from "./create-meeting/sheets/LocationSheet";
import { MissionSheet } from "./create-meeting/sheets/MissionSheet";
import { PeopleSheet } from "./create-meeting/sheets/PeopleSheet";
import { GuestsSheet } from "./create-meeting/sheets/GuestsSheet";
import { useCreateMeeting } from "./create-meeting/useCreateMeeting";
import { createOrgUnit } from "@/lib/endpoints";

export function CreateMeetingScreen({
  onDone,
  editId,
  initialMissionId,
}: {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
}) {
  const personById = usePersonLookup();
  const missions = useApp((s) => s.missions);
  const refreshOrgUnits = useApp((s) => s.syncNow);

  const {
    title,
    setTitle,
    dateKey,
    setDateKey,
    start,
    setStart,
    end,
    setEnd,
    participants,
    setParticipants,
    location,
    setLocation,
    missionId,
    setMissionId,
    topCategory,
    scope,
    meetingType,
    setMeetingType,
    term,
    setTerm,
    courseName,
    setCourseName,
    requiredParticipants,
    setRequiredParticipants,
    isRecurring,
    setIsRecurring,
    recurPattern,
    setRecurPattern,
    recurDays,
    setRecurDays,
    recurDayOfMonth,
    setRecurDayOfMonth,
    recurEndDateKey,
    setRecurEndDateKey,
    pickDate,
    setPickDate,
    pickStart,
    setPickStart,
    pickEnd,
    setPickEnd,
    pickLoc,
    setPickLoc,
    pickPeople,
    setPickPeople,
    pickMission,
    setPickMission,
    pickRecurEnd,
    setPickRecurEnd,
    agenda,
    setAgenda,
    locationAddress,
    setLocationAddress,
    locationNotes,
    setLocationNotes,
    mealEnabled,
    setMealEnabled,
    mealType,
    setMealType,
    mealNotes,
    setMealNotes,
    guests,
    setGuests,
    units,
    organizerUnitId,
    setOrganizerUnitId,
    hostUnitId,
    setHostUnitId,
    relatedUnitIds,
    setRelatedUnitIds,
    pickGuests,
    setPickGuests,
    editing,
    selectedMission,
    conflicts,
    suggested,
    isTeaching,
    TimeIcon,
    timeError,
    dateShortcuts,
    recurSummary,
    titleError,
    setTitleError,
    titleRef,
    canSubmit,
    blockReason,
    applyCategory,
    applyScope,
    toggleRecurring,
    applySuggested,
    handleSubmit,
  } = useCreateMeeting({ onDone, editId, initialMissionId });
  return (
    <div className="slide-in flex h-full flex-col bg-cbg">
      {/* ===== هدر ===== */}
      <header className="flex shrink-0 items-center gap-2.5 border-b border-cborder px-4 py-3">
        <button
          type="button"
          onClick={onDone}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cborder bg-ccard2 text-csoft transition-colors hover:text-cprimary active:scale-95"
          aria-label="بازگشت"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] font-extrabold">
            {editing ? "ویرایش رویداد" : " ثبت رویداد جديد"}
          </h1>
          <p className="truncate text-[12px] text-cmuted">
            {fmtJDateLong(dateKey)} • {fmtTime(start)} تا {fmtTime(end)}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-cprimary-soft px-2.5 py-1 text-[13px] font-bold text-cprimary">
          {meetingBadgeLabel(meetingType)}
        </span>
      </header>

      {/* ===== بدنهٔ اسکرول ===== */}
      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-40 pt-3">
        {/* ---- ۱) عنوان و شرح ---- */}
        <Section icon={PenLine} title="نام رویداد" htmlFor="meeting-title" required>
          <input
            id="meeting-title"
            ref={titleRef}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError && e.target.value.trim()) setTitleError(null);
            }}
            onBlur={() => setTitleError(title.trim() ? null : "عنوان رویداد را وارد کنید")}
            dir="rtl"
            aria-invalid={!!titleError}
            aria-describedby={titleError ? "meeting-title-error" : "meeting-title-hint"}
            placeholder="مثال: رویدادٔ هماهنگی معاونین"
            className={
              "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-right text-[16px] font-bold outline-none transition-colors placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 " +
              (titleError ? "border-cdanger" : "border-cborder")
            }
          />
          {titleError ? (
            <ErrorLine id="meeting-title-error">{titleError}</ErrorLine>
          ) : (
            <p id="meeting-title-hint" className="mt-1.5 text-[11.5px] text-cmuted">
              همین عنوان در تقویم و کارتابل حاضرین نمایش داده می‌شود.
            </p>
          )}
          <div className="mt-3">
            <label htmlFor="meeting-agenda" className="mb-1 flex items-center gap-1.5 text-[11.5px] text-cmuted">
              <ScrollText size={12} aria-hidden />
              شرح جلسه / دستور جلسه (اختیاری)
            </label>
            <textarea
              id="meeting-agenda"
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              rows={2}
              placeholder="مثال: بررسی پیشنهادهای همکاری و تعیین مسئول پیگیری"
              className="w-full resize-none rounded-xl border border-cborder bg-ccard2 px-3.5 py-2.5 text-[14px] font-semibold leading-6 outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
        </Section>

        {/* ---- ۲) نوع رویداد ---- */}
        <Section
          icon={Tag}
          title="نوع رویداد"
          aside={
            <span className="flex items-center gap-1 rounded-full bg-ccard2 px-2 py-1 text-[13px] font-bold text-csoft">
              <TimeIcon size={11} />
              {meetingBadgeLabel(meetingType)}
            </span>
          }
        >
          <div className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((c) => {
              const sel = c.key === topCategory;
              const Icon = c.icon;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => applyCategory(c.key)}
                  aria-pressed={sel}
                  className={
                    "flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-[12.5px] font-bold transition-colors " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft text-cprimary"
                      : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-ctext")
                  }
                >
                  <Icon size={17} aria-hidden />
                  {c.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Choice
              selected={scope === "internal"}
              onClick={() => applyScope("internal")}
              icon={Building2}
            >
              درون سازمانی
            </Choice>
            <Choice
              selected={scope === "external"}
              onClick={() => applyScope("external")}
              icon={Globe}
            >
              برون سازمانی
            </Choice>
          </div>

          {/* زیرنوع — فقط برای «رویدادٔ درون‌سازمانی» چند گزینه دارد */}
          {topCategory === "jalaseh" && scope === "internal" && (
            <div className="mt-3">
              <span className="mb-1.5 block text-[12px] text-cmuted">سطح برگزاری</span>
              <div className="flex flex-wrap gap-2">
                {JALASEH_SUBTYPES.map((t) => (
                  <Choice
                    key={t}
                    selected={meetingType === t}
                    onClick={() => setMeetingType(t)}
                  >
                    {SUBTYPE_SHORT[t]}
                  </Choice>
                ))}
              </div>
            </div>
          )}
        </Section>

        {/* ---- ۳) مشخصات آموزشی (فقط انواع تدریس) ---- */}
        {isTeaching && (
          <Section icon={GraduationCap} title="مشخصات آموزشی">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="meeting-term" className="mb-1 block text-[11.5px] text-cmuted">
                  ترم
                </label>
                <input
                  id="meeting-term"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="مثال: ۱۴۰۴-۲"
                  className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
                />
              </div>
              <div>
                <label htmlFor="meeting-course" className="mb-1 block text-[11.5px] text-cmuted">
                  نام درس
                </label>
                <input
                  id="meeting-course"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="مثال: ریاضی ۲"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[14.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
                />
              </div>
            </div>
          </Section>
        )}

        {/* ---- ۴) تاریخ و زمان ---- */}
        <Section
          icon={CalendarDays}
          title="تاریخ و زمان"
          aside={
            <span className="num text-[12px] font-bold text-csoft">{fmtDuration(end - start)}</span>
          }
        >
          <div className="mb-2 flex gap-2">
            {dateShortcuts.map((d) => (
              <Choice
                key={d.key}
                selected={dateKey === d.key}
                onClick={() => setDateKey(d.key)}
                className="flex-1"
              >
                {d.label}
              </Choice>
            ))}
          </div>

          <PickerRow
            icon={CalendarDays}
            label="تاریخ برگزاری"
            value={fmtJDateLong(dateKey)}
            placeholder="انتخاب تاریخ"
            onClick={() => setPickDate(true)}
          />

          <button
            type="button"
            onClick={() => setPickStart(true)}
            className="mt-2 flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 focus:outline-none focus:ring-2 focus:ring-cprimary/30"
          >
            <Clock size={15} className="text-cprimary" aria-hidden />
            <span>
              <span className="block text-[11.5px] text-cmuted">ساعت شروع</span>
              <span className="num block text-[16px] font-extrabold">{fmtTime(start)}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPickEnd(true)}
            className="mt-2 flex min-h-[48px] w-full items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 focus:outline-none focus:ring-2 focus:ring-cprimary/30"
          >
            <Clock size={15} className="text-cprimary" aria-hidden />
            <span>
              <span className="block text-[11.5px] text-cmuted">ساعت پایان</span>
              <span className="num block text-[16px] font-extrabold">{fmtTime(end)}</span>
            </span>
          </button>

          {timeError && <ErrorLine id="meeting-time-error">{timeError}</ErrorLine>}

          <span className="mb-1.5 mt-3 block text-[12px] text-cmuted">مدت رویداد</span>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
            {DURATIONS.map((d) => (
              <Choice
                key={d}
                selected={end - start === d}
                onClick={() => setEnd(Math.min(24 * 60, start + d))}
                className="shrink-0"
              >
                {durationChipLabel(d)}
              </Choice>
            ))}
          </div>

          {isRecurring && (
            <p className="mt-2 text-[11.5px] text-cmuted">
              تاریخ و ساعت بالا برای نخستین تکرار ثبت می‌شود.
            </p>
          )}

          {/* هشدار تداخل — با پیشنهاد بازهٔ آزاد */}
          {conflicts.length > 0 && (
            <div className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[13px] font-bold text-cdanger">
                <AlertTriangle size={13} aria-hidden />
                تداخل با {toFa(conflicts.length)} رویدادٔ دیگر
              </p>
              <ul className="mt-1 space-y-0.5">
                {conflicts.slice(0, 2).map((c) => (
                  <li key={c.meeting.id} className="truncate text-[11.5px] text-csoft">
                    {personById(c.personId).name} — {c.meeting.title} (
                    <span className="num">
                      {fmtTime(c.meeting.start)}–{fmtTime(c.meeting.end)}
                    </span>
                    )
                  </li>
                ))}
              </ul>
              {suggested && (
                <button
                  type="button"
                  onClick={applySuggested}
                  className="num mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-cdanger/40 bg-ccard px-2 py-1.5 text-[12.5px] font-bold text-cdanger transition-colors hover:bg-cdanger/10 focus:outline-none focus:ring-2 focus:ring-cdanger/30"
                >
                  <Clock size={12} aria-hidden />
                  استفاده از بازهٔ آزاد {fmtTime(suggested.start)}–{fmtTime(suggested.end)}
                </button>
              )}
            </div>
          )}
        </Section>

        {/* ---- ۵) تکرار ---- */}
        <Section
          icon={Repeat}
          title="رویدادٔ تکرارشونده"
          aside={<Switch checked={isRecurring} onChange={toggleRecurring} />}
        >
          {!isRecurring ? (
            <p className="text-[12px] text-cmuted">
              برای رویدادها هفتگی یا ماهانه (شورا، هیئت، کلاس) فعال کنید.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Choice
                  selected={recurPattern === "weekly"}
                  onClick={() => setRecurPattern("weekly")}
                >
                  هفتگی
                </Choice>
                <Choice
                  selected={recurPattern === "monthly"}
                  onClick={() => setRecurPattern("monthly")}
                >
                  ماهانه
                </Choice>
              </div>

              {recurPattern === "weekly" ? (
                <div>
                  <span className="mb-1.5 block text-[12px] text-cmuted">روزهای تکرار</span>
                  <div className="flex justify-between gap-1">
                    {J_WEEKDAYS_SHORT.map((lbl, i) => {
                      const sel = recurDays.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            setRecurDays((prev) =>
                              prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i],
                            )
                          }
                          aria-pressed={sel}
                          aria-label={J_WEEKDAYS[i]}
                          className={
                            "flex h-11 w-11 items-center justify-center rounded-full border text-[13px] font-bold transition-colors active:scale-95 focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
                            (sel
                              ? "border-cprimary bg-cprimary text-white"
                              : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                          }
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={recurDayOfMonth ?? ""}
                    onChange={(e) =>
                      setRecurDayOfMonth(e.target.value ? Number(e.target.value) : undefined)
                    }
                    aria-label="روز ماه"
                    placeholder="۱ تا ۳۱"
                    className="num w-24 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center text-[15px] font-bold outline-none placeholder:text-[12px] placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
                  />
                  <span className="text-[13px] text-csoft">روز هر ماه</span>
                </div>
              )}

              <PickerRow
                icon={CalendarDays}
                label="تاریخ پایان تکرار"
                value={recurEndDateKey ? fmtJDateLong(recurEndDateKey) : undefined}
                placeholder="بدون تاریخ پایان"
                onClick={() => setPickRecurEnd(true)}
                muted={!recurEndDateKey}
              />

              <p className="rounded-lg bg-ccard2 px-3 py-2 text-[12px] text-csoft">{recurSummary}</p>
            </div>
          )}
        </Section>

        {/* ---- ۶) حاضرین داخلی ---- */}
        <Section
          icon={Users}
          title="حاضرین"
          aside={
            <button
              type="button"
              onClick={() => setPickPeople(true)}
              aria-label="افزودن حاضرین"
              className="flex min-h-[32px] items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[12px] font-bold text-cprimary transition-colors hover:bg-cprimary/15 focus:outline-none focus:ring-2 focus:ring-cprimary/30"
            >
              <Plus size={12} aria-hidden />
              افزودن
            </button>
          }
        >
          {participants.length === 0 ? (
            <button
              type="button"
              onClick={() => setPickPeople(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Users size={15} aria-hidden />
              هنوز کسی افزوده نشده — انتخاب حاضرین
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {participants.map((pid) => {
                const p = personById(pid);
                const required = requiredParticipants.includes(pid);
                return (
                  <span
                    key={pid}
                    className="flex items-center gap-1.5 rounded-full border border-cborder bg-ccard2 py-1 pl-1 pr-2"
                  >
                    <Avatar name={p.name} color={p.color} src={p.photo} size={24} />
                    <span className="text-[13px] font-bold">{p.name}</span>
                    {required && (
                      <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[10px] font-bold text-cwarn">
                        اجباری
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setParticipants((ps) => ps.filter((x) => x !== pid));
                        setRequiredParticipants((rs) => rs.filter((x) => x !== pid));
                      }}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger focus:outline-none focus:ring-2 focus:ring-cdanger/30"
                      aria-label={`حذف ${p.name}`}
                    >
                      <X size={12} aria-hidden />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </Section>

        {/* ---- ۷) محل برگزاری ---- */}
        <Section icon={MapPin} title="محل برگزاری">
          <PickerRow
            icon={MapPin}
            label="مکان"
            value={location || undefined}
            placeholder="انتخاب محل"
            onClick={() => setPickLoc(true)}
            muted={!location}
          />
          <div className="mt-2 grid grid-cols-1 gap-2">
            <input
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              placeholder="آدرس مکان (اختیاری) — مثال: ساختمان مرکزی، طبقهٔ دوم"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
            <input
              value={locationNotes}
              onChange={(e) => setLocationNotes(e.target.value)}
              placeholder="توضیحات مکان (اختیاری) — مثال: از در ورودی شمالی"
              className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
            />
          </div>
        </Section>

        {/* ---- ۸) واحدهای سازمانی (جلسهٔ مشترک) ---- */}
        <Section icon={Network} title="واحدهای سازمانی" aside={<span className="text-[11px] text-cmuted">اختیاری</span>}>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="unit-organizer" className="mb-1 block text-[11.5px] text-cmuted">برگزارکننده</label>
              <select
                id="unit-organizer"
                value={organizerUnitId}
                onChange={(e) => setOrganizerUnitId(e.target.value)}
                className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
              >
                <option value="">—</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="unit-host" className="mb-1 block text-[11.5px] text-cmuted">میزبان</label>
              <select
                id="unit-host"
                value={hostUnitId}
                onChange={(e) => setHostUnitId(e.target.value)}
                className="h-[44px] w-full rounded-xl border border-cborder bg-ccard2 px-2 text-[13px] font-bold text-csoft outline-none focus:border-cprimary/60"
              >
                <option value="">—</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>
          {units.length > 0 && (
            <div className="mt-2.5">
              <span className="mb-1.5 block text-[11.5px] text-cmuted">سایر واحدهای مرتبط (جلسهٔ مشترک)</span>
              <div className="flex flex-wrap gap-1.5">
                {units
                  .filter((u) => u.id !== organizerUnitId && u.id !== hostUnitId)
                  .map((u) => {
                    const on = relatedUnitIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          setRelatedUnitIds((prev) => (prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]))
                        }
                        aria-pressed={on}
                        className={
                          "rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition-colors " +
                          (on ? "border-cprimary bg-cprimary-soft text-cprimary" : "border-cborder bg-ccard2 text-csoft")
                        }
                      >
                        {u.name}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
          <div className="mt-2.5 flex gap-2">
            <input
              id="new-unit-name"
              placeholder="ثبت واحد جدید — مثال: معاونت برنامه‌ریزی"
              className="min-w-0 flex-1 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const input = e.currentTarget;
                  const name = input.value.trim();
                  if (name.length < 2) {
                    toast.error("نام واحد را وارد کنید");
                    return;
                  }
                  void createOrgUnit(name)
                    .then(() => {
                      toast.success(`واحد «${name}» ثبت شد`);
                      input.value = "";
                      refreshOrgUnits();
                    })
                    .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
                }
              }}
            />
            <button
              type="button"
              onClick={() => {
                const input = document.getElementById("new-unit-name") as HTMLInputElement | null;
                const name = input?.value.trim() ?? "";
                if (name.length < 2) {
                  toast.error("نام واحد را وارد کنید");
                  return;
                }
                void createOrgUnit(name)
                  .then(() => {
                    toast.success(`واحد «${name}» ثبت شد`);
                    if (input) input.value = "";
                    refreshOrgUnits();
                  })
                  .catch((err) => toast.error(err.message ?? "ثبت واحد ناموفق بود"));
              }}
              className="flex h-[44px] shrink-0 items-center gap-1 rounded-xl bg-cprimary px-3.5 text-[13.5px] font-bold text-white transition-transform active:scale-95"
            >
              <Plus size={14} aria-hidden />
              ثبت
            </button>
          </div>
        </Section>

        {/* ---- ۹) پذیرایی و وعدهٔ غذایی ---- */}
        <Section
          icon={Coffee}
          title="پذیرایی و وعدهٔ غذایی"
          aside={<Switch checked={mealEnabled} onChange={setMealEnabled} />}
        >
          {!mealEnabled ? (
            <p className="text-[12px] text-cmuted">در صورت همراه بودن رویداد با وعدهٔ غذایی فعال کنید (اختیاری).</p>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(MEAL_TYPE_LABEL) as MealType[]).map((mt) => (
                  <Choice key={mt} selected={mealType === mt} onClick={() => setMealType(mt)}>
                    {MEAL_TYPE_LABEL[mt]}
                  </Choice>
                ))}
              </div>
              <input
                value={mealNotes}
                onChange={(e) => setMealNotes(e.target.value)}
                placeholder="توضیحات پذیرایی (اختیاری)"
                className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[13.5px] font-semibold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60"
              />
            </div>
          )}
        </Section>

        {/* ---- ۷-ب) مهمانان بیرونی ---- */}
        <Section
          icon={Users}
          title="مهمانان بیرونی"
          aside={
            <button
              type="button"
              onClick={() => setPickGuests(true)}
              aria-label="افزودن مهمان"
              className="flex min-h-[32px] items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[12px] font-bold text-cprimary transition-colors"
            >
              <Plus size={12} aria-hidden />
              افزودن
            </button>
          }
        >
          {guests.length === 0 ? (
            <button
              type="button"
              onClick={() => setPickGuests(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[13px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
            >
              <Users size={15} aria-hidden />
              مهمانی افزوده نشده — از دفترچه، گوشی یا دستی
            </button>
          ) : (
            <div className="space-y-1.5">
              {guests.map((g, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold">{g.name}</p>
                    <p className="truncate text-[11px] text-cmuted">
                      {[g.position, g.org].filter(Boolean).join(" • ")}
                      {g.mobile ? (g.position || g.org ? " • " : "") + g.mobile : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGuests((prev) => prev.filter((_, gi) => gi !== i))}
                    aria-label={`حذف ${g.name}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-cmuted transition-colors hover:bg-cdanger/10 hover:text-cdanger"
                  >
                    <X size={13} aria-hidden />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setPickGuests(true)}
                className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-cborder bg-ccard2 text-[12.5px] font-bold text-csoft"
              >
                <Plus size={12} aria-hidden />
                ویرایش مهمانان
              </button>
            </div>
          )}
        </Section>

        {/* ---- ۸) مأموریت مرتبط ---- */}
        <Section
          icon={MapPin}
          title="مأموریت مرتبط"
          aside={<span className="text-[11px] text-cmuted">اختیاری</span>}
        >
          {selectedMission ? (
            <div className="flex items-center gap-2 rounded-xl border border-cwarn/30 bg-cwarn/10 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold text-cwarn">{selectedMission.title}</p>
                <p className="num truncate text-[11.5px] text-csoft">
                  {selectedMission.destination} — {fmtJDate(selectedMission.startDateKey, { withYear: false })} تا{" "}
                  {fmtJDate(selectedMission.endDateKey, { withYear: false })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMissionId("")}
                aria-label="حذف مأموریت"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-csoft transition-colors hover:bg-cdanger/10 hover:text-cdanger focus:outline-none focus:ring-2 focus:ring-cdanger/30"
              >
                <X size={14} aria-hidden />
              </button>
            </div>
          ) : (
            <PickerRow
              icon={MapPin}
              label="پیوند به مأموریت"
              placeholder={missions.length ? "انتخاب مأموریت" : "هنوز مأموریتی ثبت نشده"}
              onClick={() => (missions.length ? setPickMission(true) : toast.info("مأموریتی ثبت نشده است"))}
              muted
            />
          )}
        </Section>
      </div>

      {/* ===== نوار اقدام ثابت ===== */}
      <div
        className="absolute inset-x-0 bottom-0 border-t border-cborder bg-cbg px-4 pt-2.5"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
      >
        {blockReason && (
          <p className="mb-1.5 text-center text-[11.5px] font-bold text-cmuted">{blockReason}</p>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={
            "flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[16px] font-extrabold text-white transition-transform active:scale-[0.99] " +
            (canSubmit ? "bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
          }
        >
          <CheckCircle2 size={17} aria-hidden />
          {editing ? "ذخیرهٔ تغییرات رویداد" : " ثبت رویداد در تقویم"}
          <span className="num text-[13px] font-bold opacity-80">
            {fmtTime(start)}–{fmtTime(end)}
          </span>
        </button>
      </div>

      {/* ===== برگه‌های انتخاب ===== */}
      <JalaliDatePicker
        open={pickDate}
        onClose={() => setPickDate(false)}
        value={dateKey}
        onChange={setDateKey}
      />
      <TimePickerSheet
        open={pickStart}
        onClose={() => setPickStart(false)}
        value={start}
        onChange={setStart}
      />
      <TimePickerSheet
        open={pickEnd}
        onClose={() => setPickEnd(false)}
        value={end}
        onChange={setEnd}
      />
      <JalaliDatePicker
        open={pickRecurEnd}
        onClose={() => setPickRecurEnd(false)}
        value={recurEndDateKey || addDaysKey(dateKey, 30)}
        onChange={setRecurEndDateKey}
      />

      <LocationSheet open={pickLoc} onClose={() => setPickLoc(false)} value={location} onChange={setLocation} />

      <MissionSheet open={pickMission} onClose={() => setPickMission(false)} value={missionId} onChange={setMissionId} />

      <PeopleSheet
        open={pickPeople}
        onClose={() => setPickPeople(false)}
        participants={participants}
        setParticipants={setParticipants}
        requiredParticipants={requiredParticipants}
        setRequiredParticipants={setRequiredParticipants}
        dateKey={dateKey}
        start={start}
        end={end}
        editingId={editing?.id}
      />

      <GuestsSheet open={pickGuests} onClose={() => setPickGuests(false)} guests={guests} setGuests={setGuests} />
    </div>
  );
}

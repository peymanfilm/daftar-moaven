"use client";

// صفحه ۳: ثبت و تنظیم جلسهٔ جدید — بازطراحی «تخت» (Flat) بر پایهٔ توکن‌های تم
//
// ساختار صفحه:
//   هدر ثابت (بازگشت + عنوان) → بدنهٔ اسکرول (کارت‌های تخت) → نوار اقدام ثابت پایین
//
// اصول این بازطراحی:
//   ۱) سلسله‌مراتب روشن: عنوان → نوع رویداد → تاریخ و زمان → تکرار → حاضرین → محل/مأموریت
//   ۲) افشای تدریجی: گزینه‌های وابسته فقط بعد از انتخاب والد ظاهر می‌شوند
//   ۳) خطای درون‌خطی + دلیل غیرفعال بودن دکمهٔ ثبت (نه فقط توست)
//   ۴) بدون سایه/گرادیان — عمق فقط با border و رنگ‌های نرم توکن‌شده
//   ۵) اهداف لمسی ≥ ۴۴px، اعداد فارسی با کلاس num، RTL کامل، سازگار با تم روشن/تیره

import { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe,
  GraduationCap,
  MapPin,
  PenLine,
  Plus,
  Repeat,
  Tag,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, newId } from "@/lib/store";
import { conflictsFor } from "@/lib/scheduling";
import { usePeople, usePersonLookup } from "@/hooks/use-people";
import {
  MEETING_TYPE_LABEL,
  type Meeting,
  type MeetingScope,
  type MeetingType,
} from "@/lib/types";
import { MEETING_TYPE_ICONS, CLASS_NAMES } from "@/lib/constants";
import {
  J_WEEKDAYS,
  J_WEEKDAYS_SHORT,
  addDaysKey,
  dateToKey,
  jalaliDow,
  keyToDate,
  fmtJDate,
  fmtJFull,
} from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/shared/Switch";
import { useMeetingConflicts } from "@/hooks/use-meeting-conflicts";

// ---------------------------------------------------------------------------
// ساختار نوع رویداد — دستهٔ اصلی × دامنهٔ سازمانی → نوع ثبت‌شده
// ---------------------------------------------------------------------------

type TopCategory = "malalez" | "jalaseh" | "bazdid" | "amoozesh";

const CATEGORIES: { key: TopCategory; label: string; icon: React.ElementType }[] = [
  { key: "jalaseh", label: "جلسه", icon: Users },
  { key: "malalez", label: "ملاقات", icon: User },
  { key: "bazdid", label: "بازدید", icon: MapPin },
  { key: "amoozesh", label: "تدریس", icon: BookOpen },
];

const TYPE_FOR: Record<TopCategory, Record<MeetingScope, MeetingType>> = {
  malalez: { internal: "internal_applicant", external: "external_applicant" },
  jalaseh: { internal: "internal_deputy", external: "external_applicant" },
  bazdid: { internal: "internal_training", external: "external_training" },
  amoozesh: { internal: "internal_teaching", external: "external_teaching" },
};

// زیرنوع‌های «جلسهٔ درون‌سازمانی» — تنها شاخه‌ای که بیش از یک گزینه دارد
const JALASEH_SUBTYPES: MeetingType[] = [
  "internal_deputy",
  "internal_external_deputy",
  "internal_presidency",
];

const SUBTYPE_SHORT: Partial<Record<MeetingType, string>> = {
  internal_deputy: "داخل معاونت",
  internal_external_deputy: "برون معاونت",
  internal_presidency: "ریاست",
};

/** نگاشت نوع ذخیره‌شده به دستهٔ فرم (برای حالت ویرایش) */
function categoryOf(type: MeetingType): TopCategory {
  if (type.endsWith("_teaching")) return "amoozesh";
  if (type.endsWith("_training")) return "bazdid";
  if (type.endsWith("_applicant")) return "malalez";
  return "jalaseh";
}

// نگاشت انواع قدیمی (سازگاری با دادهٔ پیش از بازطراحی مدل)
const LEGACY_TYPE_MAP: Record<string, MeetingType> = {
  urgent: "internal_external_deputy",
  internal: "internal_deputy",
  guest: "internal_applicant",
  prayer: "internal_training",
  teaching: "internal_teaching",
  council: "internal_presidency",
};

// مدت‌های پرکاربرد برای تنظیم سریع زمان پایان
const DURATIONS = [30, 45, 60, 90, 120];

function durationChipLabel(min: number): string {
  return min % 60 === 0 ? `${toFa(min / 60)} ساعت` : `${toFa(min)} دقیقه`;
}

// ---------------------------------------------------------------------------
// اجزای کوچک مشترک
// ---------------------------------------------------------------------------

/** کارت تخت بخش — بدون سایه/شیشه، فقط سطح + حاشیه */
function Section({
  icon: Icon,
  title,
  htmlFor,
  required,
  aside,
  children,
}: {
  icon: React.ElementType;
  title: string;
  htmlFor?: string;
  required?: boolean;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const head = (
    <>
      <Icon size={15} className="text-cprimary" aria-hidden />
      {title}
      {required && <span className="text-[9px] font-bold text-cdanger">ضروری</span>}
    </>
  );
  return (
    <section className="glass-card px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="flex items-center gap-2 text-[12.5px] font-bold">
            {head}
          </label>
        ) : (
          <div className="flex items-center gap-2 text-[12.5px] font-bold">{head}</div>
        )}
        {aside}
      </div>
      {children}
    </section>
  );
}

/** چیپ انتخابی — حالت انتخاب‌شده با border و رنگ نرم (بدون سایه) */
function Choice({
  selected,
  onClick,
  icon: Icon,
  children,
  className = "",
}: {
  selected: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={
        "flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
        (selected
          ? "border-cprimary bg-cprimary-soft text-cprimary"
          : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40 hover:text-ctext") +
        " " +
        className
      }
    >
      {Icon && <Icon size={14} aria-hidden />}
      {children}
    </button>
  );
}

/** ردیف انتخاب‌کننده (تاریخ / محل / مأموریت) با برچسب کوچک و مقدار */
function PickerRow({
  icon: Icon,
  label,
  value,
  placeholder,
  onClick,
  muted,
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
  placeholder: string;
  onClick: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex w-full min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-right transition-colors focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
        (muted
          ? "border-dashed border-cborder bg-ccard2 hover:border-cprimary/40"
          : "border-cborder bg-ccard2 hover:border-cprimary/40")
      }
    >
      <Icon size={16} className={value ? "text-cprimary" : "text-cmuted"} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[9.5px] text-cmuted">{label}</span>
        <span
          className={
            "block truncate text-[12.5px] font-bold" + (value ? " text-ctext" : " text-cmuted")
          }
        >
          {value ?? placeholder}
        </span>
      </span>
      <ChevronDown size={15} className="shrink-0 text-cmuted" aria-hidden />
    </button>
  );
}

function ErrorLine({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1 text-[10px] font-bold text-cdanger">
      <AlertTriangle size={11} aria-hidden />
      {children}
    </p>
  );
}

// ---------------------------------------------------------------------------
// صفحه اصلی
// ---------------------------------------------------------------------------

export function CreateMeetingScreen({
  onDone,
  editId,
  initialMissionId,
}: {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
}) {
  const meetings = useApp((s) => s.meetings);
  const missions = useApp((s) => s.missions);
  const settings = useApp((s) => s.settings);
  const locations = useApp((s) => s.locations);
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMeeting = useApp((s) => s.updateMeeting);
  const people = usePeople();
  const personById = usePersonLookup();

  const editing = editId ? meetings.find((m) => m.id === editId) : undefined;

  const initialType: MeetingType = editing?.type
    ? (LEGACY_TYPE_MAP[editing.type] ?? (editing.type as MeetingType))
    : "internal_deputy";

  const [title, setTitle] = useState(editing?.title ?? "");
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(editing?.start ?? 10 * 60);
  const [end, setEnd] = useState(editing?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(
    editing?.participants.map((p) => p.personId) ?? [],
  );
  const [location, setLocation] = useState(editing?.location ?? locations[0]?.name ?? "");
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");

  const [topCategory, setTopCategory] = useState<TopCategory>(categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(
    initialType.startsWith("external") ? "external" : "internal",
  );
  const [meetingType, setMeetingType] = useState<MeetingType>(initialType);

  const [term, setTerm] = useState(editing?.term ?? "");
  const [courseName, setCourseName] = useState(editing?.courseName ?? "");
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(
    editing?.requiredParticipants ?? [],
  );

  const [isRecurring, setIsRecurring] = useState(!!editing?.recurring);
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(
    editing?.recurring?.pattern ?? "weekly",
  );
  const [recurDays, setRecurDays] = useState<number[]>(editing?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState<number | undefined>(
    editing?.recurring?.dayOfMonth,
  );
  const [recurEndDateKey, setRecurEndDateKey] = useState(editing?.recurring?.endDateKey ?? "");

  // برگه‌های انتخاب — هر کدام Sheet اختصاصی خود را دارند (بدون تودرتو شدن)
  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);
  const [pickRecurEnd, setPickRecurEnd] = useState(false);

  // خطاهای درون‌خطی — فقط پس از تعامل یا تلاش برای ثبت نمایش داده می‌شوند
  const [titleError, setTitleError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);

  const selectedMission = missions.find((m) => m.id === missionId);
  const { conflicts, suggested } = useMeetingConflicts({
    meetings,
    participants,
    dateKey,
    start,
    end,
    bufferMin: 0,
    editingId: editing?.id,
    workStart: settings.workStart,
    workEnd: settings.workEnd,
  });

  const selectable = people.filter((p) => p.kind !== "boss" || participants.includes(p.id));
  const isTeaching = meetingType.endsWith("_teaching");
  const TimeIcon = MEETING_TYPE_ICONS[meetingType];
  const timeError = end <= start ? "زمان پایان باید بعد از زمان شروع باشد" : null;

  // امروز / فردا / پس‌فردا — میان‌بُر انتخاب تاریخ
  const dateShortcuts = useMemo(() => {
    const today = dateToKey(new Date());
    return [
      { key: today, label: "امروز" },
      { key: addDaysKey(today, 1), label: "فردا" },
      { key: addDaysKey(today, 2), label: "پس‌فردا" },
    ];
  }, []);

  const recurringConfig: Meeting["recurring"] | undefined = isRecurring
    ? recurPattern === "weekly"
      ? { pattern: "weekly", daysOfWeek: recurDays, endDateKey: recurEndDateKey || undefined }
      : { pattern: "monthly", dayOfMonth: recurDayOfMonth, endDateKey: recurEndDateKey || undefined }
    : undefined;

  const recurSummary = !isRecurring
    ? ""
    : recurPattern === "weekly"
      ? `هفتگی • ${recurDays.length ? recurDays.map((d) => J_WEEKDAYS[d]).join("، ") : "بدون روز انتخاب‌شده"}`
      : `ماهانه • روز ${recurDayOfMonth ? toFa(recurDayOfMonth) : "—"}`;

  // ---- هم‌زمان‌سازی نوع ثبت‌شده با دسته/دامنه ----
  const applyCategory = (cat: TopCategory) => {
    setTopCategory(cat);
    if (cat === "jalaseh" && scope === "internal") {
      if (!JALASEH_SUBTYPES.includes(meetingType)) setMeetingType("internal_deputy");
    } else {
      setMeetingType(TYPE_FOR[cat][scope]);
    }
  };

  const applyScope = (s: MeetingScope) => {
    setScope(s);
    if (topCategory === "jalaseh" && s === "internal") {
      if (!JALASEH_SUBTYPES.includes(meetingType)) setMeetingType("internal_deputy");
    } else {
      setMeetingType(TYPE_FOR[topCategory][s]);
    }
  };

  const toggleRecurring = (v: boolean) => {
    setIsRecurring(v);
    if (!v) return;
    // پیش‌فرض هوشمند: روزِ تاریخ انتخاب‌شده + یک ماه تکرار
    if (recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(dateKey))]);
    if (!recurEndDateKey) setRecurEndDateKey(addDaysKey(dateKey, 30));
  };

  const applySuggested = () => {
    if (!suggested) return;
    setStart(suggested.start);
    setEnd(suggested.end);
    toast.success("بازهٔ پیشنهادی اعمال شد");
  };

  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      setTitleError("عنوان جلسه را وارد کنید");
      titleRef.current?.focus();
      return;
    }
    if (end <= start) {
      toast.error("زمان پایان باید بعد از زمان شروع باشد");
      return;
    }
    if (conflicts.length > 0) {
      toast.error("تداخل با جلسات قبلی در این ساعت وجود دارد");
      return;
    }

    const payload: Meeting = {
      id: editing?.id ?? newId("mtg"),
      title: title.trim(),
      dateKey,
      start,
      end,
      type: meetingType,
      owners: participants.includes("dg") ? ["dg", "me"] : ["me"],
      missionId: missionId || undefined,
      term: isTeaching ? term : undefined,
      courseName: isTeaching ? courseName : undefined,
      location,
      participants: participants.map((pid) => ({ personId: pid, status: "accepted" })),
      note: "",
      createdAt: editing?.createdAt ?? Date.now(),
      ...(isRecurring ? { recurring: recurringConfig } : {}),
      ...(requiredParticipants.length > 0 ? { requiredParticipants } : {}),
    };

    if (editing) {
      updateMeeting(editing.id, payload);
      toast.success("جلسه به‌روزرسانی شد");
    } else {
      addMeeting(payload);
      toast.success("جلسه ثبت شد");
    }
    onDone();
  }, [
    title, dateKey, start, end, participants, location, missionId, meetingType, term,
    courseName, isTeaching, conflicts, editing, addMeeting, updateMeeting, onDone,
    isRecurring, recurringConfig, requiredParticipants,
  ]);

  const canSubmit = Boolean(title.trim()) && !timeError && conflicts.length === 0;
  const blockReason = !title.trim()
    ? "برای ثبت، عنوان جلسه را وارد کنید"
    : (timeError ?? (conflicts.length ? "این بازه با جلسات موجود تداخل دارد" : null));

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
          <h1 className="truncate text-[15px] font-extrabold">
            {editing ? "ویرایش رویداد" : " ثبت رویداد جديد"}
          </h1>
          <p className="truncate text-[10px] text-cmuted">
            {fmtJFull(dateKey)} • {fmtTime(start)} تا {fmtTime(end)}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-cprimary-soft px-2.5 py-1 text-[11px] font-bold text-cprimary">
          {MEETING_TYPE_LABEL[meetingType]}
        </span>
      </header>

      {/* ===== بدنهٔ اسکرول ===== */}
      <div className="slim-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-40 pt-3">
        {/* ---- ۱) عنوان ---- */}
        <Section icon={PenLine} title="نام رویداد" htmlFor="meeting-title" required>
          <input
            id="meeting-title"
            ref={titleRef}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError && e.target.value.trim()) setTitleError(null);
            }}
            onBlur={() => setTitleError(title.trim() ? null : "عنوان جلسه را وارد کنید")}
            dir="rtl"
            aria-invalid={!!titleError}
            aria-describedby={titleError ? "meeting-title-error" : "meeting-title-hint"}
            placeholder="مثال: جلسهٔ هماهنگی معاونین"
            className={
              "w-full rounded-xl border bg-ccard2 px-3.5 py-3 text-right text-[14px] font-bold outline-none transition-colors placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 " +
              (titleError ? "border-cdanger" : "border-cborder")
            }
          />
          {titleError ? (
            <ErrorLine id="meeting-title-error">{titleError}</ErrorLine>
          ) : (
            <p id="meeting-title-hint" className="mt-1.5 text-[9.5px] text-cmuted">
              همین عنوان در تقویم و کارتابل حاضرین نمایش داده می‌شود.
            </p>
          )}
        </Section>

        {/* ---- ۲) نوع رویداد ---- */}
        <Section
          icon={Tag}
          title="نوع رویداد"
          aside={
            <span className="flex items-center gap-1 rounded-full bg-ccard2 px-2 py-1 text-[11px] font-bold text-csoft">
              <TimeIcon size={11} />
              {MEETING_TYPE_LABEL[meetingType]}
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
                    "flex min-h-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-[10.5px] font-bold transition-colors " +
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

          {/* زیرنوع — فقط برای «جلسهٔ درون‌سازمانی» چند گزینه دارد */}
          {topCategory === "jalaseh" && scope === "internal" && (
            <div className="mt-3">
              <span className="mb-1.5 block text-[10px] text-cmuted">سطح برگزاری</span>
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
                <label htmlFor="meeting-term" className="mb-1 block text-[9.5px] text-cmuted">
                  ترم
                </label>
                <input
                  id="meeting-term"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="مثال: ۱۴۰۴-۲"
                  className="num w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
                />
              </div>
              <div>
                <label htmlFor="meeting-course" className="mb-1 block text-[9.5px] text-cmuted">
                  نام درس
                </label>
                <input
                  id="meeting-course"
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="مثال: ریاضی ۲"
                  className="w-full rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-[12.5px] font-bold outline-none placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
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
            <span className="num text-[10px] font-bold text-csoft">{fmtDuration(end - start)}</span>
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
            value={fmtJDate(dateKey, { withWeekday: true })}
            placeholder="انتخاب تاریخ"
            onClick={() => setPickDate(true)}
          />

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPickStart(true)}
              className="flex min-h-[48px] items-center gap-2 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-right transition-colors hover:border-cprimary/40 focus:outline-none focus:ring-2 focus:ring-cprimary/30"
            >
              <Clock size={15} className="text-cprimary" aria-hidden />
              <span>
                <span className="block text-[9.5px] text-cmuted">شروع</span>
                <span className="num block text-[14px] font-extrabold">{fmtTime(start)}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPickEnd(true)}
              className={
                "flex min-h-[48px] items-center gap-2 rounded-xl border bg-ccard2 px-3 py-2.5 text-right transition-colors focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
                (timeError ? "border-cdanger" : "border-cborder hover:border-cprimary/40")
              }
            >
              <Clock size={15} className={timeError ? "text-cdanger" : "text-cprimary"} aria-hidden />
              <span>
                <span className="block text-[9.5px] text-cmuted">پایان</span>
                <span className="num block text-[14px] font-extrabold">{fmtTime(end)}</span>
              </span>
            </button>
          </div>

          {timeError && <ErrorLine id="meeting-time-error">{timeError}</ErrorLine>}

          <span className="mb-1.5 mt-3 block text-[10px] text-cmuted">مدت جلسه</span>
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
            <p className="mt-2 text-[9.5px] text-cmuted">
              تاریخ و ساعت بالا برای نخستین تکرار ثبت می‌شود.
            </p>
          )}

          {/* هشدار تداخل — با پیشنهاد بازهٔ آزاد */}
          {conflicts.length > 0 && (
            <div className="mt-3 rounded-xl border border-cdanger/40 bg-cdanger/10 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-cdanger">
                <AlertTriangle size={13} aria-hidden />
                تداخل با {toFa(conflicts.length)} جلسهٔ دیگر
              </p>
              <ul className="mt-1 space-y-0.5">
                {conflicts.slice(0, 2).map((c) => (
                  <li key={c.meeting.id} className="truncate text-[9.5px] text-csoft">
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
                  className="num mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-cdanger/40 bg-ccard px-2 py-1.5 text-[10.5px] font-bold text-cdanger transition-colors hover:bg-cdanger/10 focus:outline-none focus:ring-2 focus:ring-cdanger/30"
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
          title="جلسهٔ تکرارشونده"
          aside={<Switch checked={isRecurring} onChange={toggleRecurring} />}
        >
          {!isRecurring ? (
            <p className="text-[10px] text-cmuted">
              برای جلسات هفتگی یا ماهانه (شورا، هیئت، کلاس) فعال کنید.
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
                  <span className="mb-1.5 block text-[10px] text-cmuted">روزهای تکرار</span>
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
                            "flex h-11 w-11 items-center justify-center rounded-full border text-[11px] font-bold transition-colors active:scale-95 focus:outline-none focus:ring-2 focus:ring-cprimary/30 " +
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
                    className="num w-24 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center text-[13px] font-bold outline-none placeholder:text-[10px] placeholder:font-medium placeholder:text-cmuted focus:border-cprimary/60 focus:ring-2 focus:ring-cprimary/20"
                  />
                  <span className="text-[11px] text-csoft">روز هر ماه</span>
                </div>
              )}

              <PickerRow
                icon={CalendarDays}
                label="تاریخ پایان تکرار"
                value={recurEndDateKey ? fmtJDate(recurEndDateKey) : undefined}
                placeholder="بدون تاریخ پایان"
                onClick={() => setPickRecurEnd(true)}
                muted={!recurEndDateKey}
              />

              <p className="rounded-lg bg-ccard2 px-3 py-2 text-[10px] text-csoft">{recurSummary}</p>
            </div>
          )}
        </Section>

        {/* ---- ۶) حاضرین ---- */}
        <Section
          icon={Users}
          title="حاضرین"
          aside={
            <button
              type="button"
              onClick={() => setPickPeople(true)}
              aria-label="افزودن حاضرین"
              className="flex min-h-[32px] items-center gap-1 rounded-full border border-cprimary/40 bg-cprimary-soft px-2.5 py-1 text-[10px] font-bold text-cprimary transition-colors hover:bg-cprimary/15 focus:outline-none focus:ring-2 focus:ring-cprimary/30"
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
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-cborder bg-ccard2 px-3 py-4 text-[11px] font-bold text-cmuted transition-colors hover:border-cprimary/50 hover:text-cprimary"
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
                    <span className="text-[11px] font-bold">{p.name}</span>
                    {required && (
                      <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[8px] font-bold text-cwarn">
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
        </Section>

        {/* ---- ۸) مأموریت مرتبط ---- */}
        <Section
          icon={MapPin}
          title="مأموریت مرتبط"
          aside={<span className="text-[9px] text-cmuted">اختیاری</span>}
        >
          {selectedMission ? (
            <div className="flex items-center gap-2 rounded-xl border border-cwarn/30 bg-cwarn/10 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-cwarn">{selectedMission.title}</p>
                <p className="num truncate text-[9.5px] text-csoft">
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
          <p className="mb-1.5 text-center text-[9.5px] font-bold text-cmuted">{blockReason}</p>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className={
            "flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-[14px] font-extrabold text-white transition-transform active:scale-[0.99] " +
            (canSubmit ? "bg-cprimary" : "cursor-not-allowed bg-cmuted/40")
          }
        >
          <CheckCircle2 size={17} aria-hidden />
          {editing ? "ذخیرهٔ تغییرات رویداد" : " ثبت رویداد در تقویم"}
          <span className="num text-[11px] font-bold opacity-80">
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

      <Sheet open={pickLoc} onClose={() => setPickLoc(false)} title="محل برگزاری">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {locations.map((loc) => {
            const sel = location === loc.name;
            return (
              <button
                key={loc.name}
                type="button"
                onClick={() => {
                  setLocation(loc.name);
                  setPickLoc(false);
                }}
                className={
                  "flex min-h-[48px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                  (sel
                    ? "border-cprimary bg-cprimary-soft text-cprimary"
                    : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/40")
                }
              >
                <span className="text-[12.5px] font-bold">{loc.name}</span>
                {sel && <Check size={16} aria-hidden />}
              </button>
            );
          })}
        </div>
      </Sheet>

      <Sheet open={pickMission} onClose={() => setPickMission(false)} title="مأموریت مرتبط">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {missions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[11px] text-cmuted">
              هنوز مأموریتی ثبت نشده
            </p>
          ) : (
            missions.map((m) => {
              const sel = m.id === missionId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMissionId(m.id);
                    setPickMission(false);
                  }}
                  className={
                    "flex min-h-[56px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-right transition-colors " +
                    (sel
                      ? "border-cprimary bg-cprimary-soft"
                      : "border-cborder bg-ccard2 hover:border-cprimary/40")
                  }
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[12.5px] font-bold">{m.title}</span>
                    <span className="num mt-0.5 block truncate text-[9.5px] text-cmuted">
                      {m.destination} — {fmtJDate(m.startDateKey, { withYear: false })} تا{" "}
                      {fmtJDate(m.endDateKey, { withYear: false })}
                    </span>
                  </span>
                  {sel && <Check size={16} className="shrink-0 text-cprimary" aria-hidden />}
                </button>
              );
            })
          )}
        </div>
      </Sheet>

      <Sheet open={pickPeople} onClose={() => setPickPeople(false)} title="انتخاب حاضرین">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {selectable.length === 0 ? (
            <p className="rounded-xl border border-dashed border-cborder px-3 py-5 text-center text-[11px] text-cmuted">
              کاربری برای افزودن موجود نیست
            </p>
          ) : (
            selectable.map((p) => {
              const sel = participants.includes(p.id);
              const required = requiredParticipants.includes(p.id);
              const conflictsOfPerson = conflictsFor(meetings, p.id, dateKey, start, end);
              const hasConflict =
                conflictsOfPerson.length > 0 &&
                !(editing && conflictsOfPerson.every((m) => m.id === editing.id));
              return (
                <div
                  key={p.id}
                  className={
                    "flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors " +
                    (sel ? "border-cprimary/50 bg-cprimary-soft" : "border-cborder bg-ccard2")
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setParticipants((ps) =>
                        sel ? ps.filter((x) => x !== p.id) : [...ps, p.id],
                      )
                    }
                    aria-pressed={sel}
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 py-1 text-right"
                  >
                    <Avatar name={p.name} color={p.color} src={p.photo} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold">{p.name}</span>
                      <span className="block truncate text-[9.5px] text-cmuted">{p.role}</span>
                    </span>
                    {hasConflict && (
                      <span className="shrink-0 rounded-full bg-cdanger/12 px-1.5 py-0.5 text-[8.5px] font-bold text-cdanger">
                        مشغول
                      </span>
                    )}
                    <span
                      className={
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors " +
                        (sel
                          ? "border-cprimary bg-cprimary text-white"
                          : "border-cmuted/40 text-transparent")
                      }
                      aria-hidden
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  </button>
                  {sel && (
                    <button
                      type="button"
                      onClick={() =>
                        setRequiredParticipants((rs) =>
                          rs.includes(p.id) ? rs.filter((x) => x !== p.id) : [...rs, p.id],
                        )
                      }
                      aria-pressed={required}
                      aria-label={`حضور اجباری ${p.name}`}
                      className={
                        "shrink-0 rounded-full border px-3 py-1.5 text-[9px] font-bold transition-colors min-h-[44px] focus:outline-none focus:ring-2 focus:ring-cwarn/30 " +
                        (required
                          ? "border-cwarn/50 bg-cwarn/15 text-cwarn"
                          : "border-cborder bg-ccard text-cmuted hover:text-csoft")
                      }
                    >
                      اجباری
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
        <button
          type="button"
          onClick={() => setPickPeople(false)}
          className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-cprimary text-[13px] font-bold text-white transition-transform active:scale-[0.98]"
        >
          <span className="num ml-1">{toFa(participants.length)}</span> نفر انتخاب شد — تأیید
        </button>
      </Sheet>
    </div>
  );
}

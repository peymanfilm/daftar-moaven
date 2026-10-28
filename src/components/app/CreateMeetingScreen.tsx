"use client";

// صفحه ۳: ثبت و تنظیم جلسه جدید — Apple Design
//  ۱) Fluent spring animations everywhere (interruptible)
//  ۲) Frosted glass material surfaces (backdrop-filter)
//  ۳) Velocity-aware gesture interactions
//  ۴) Direct manipulation with 1:1 tracking
//  ۵) Typography: size-specific tracking, system font
//  ۶) Spatial consistency — enter/exit same path
//  ۷) Rubber-banding at boundaries
//  ۸) Spring-animated sheets with spring physics
//  ۹) Staggered entrance orchestration
//  ۱۰) Reduced motion: cross-fade fallback

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  ChevronDown,
  Clock,
  X,
  Users,
  CheckCircle2,
  Check,
  Send as SendIcon,
  Repeat,
  MapPin,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { useApp, newId } from "@/lib/store";
import { conflictsFor } from "@/lib/scheduling";
import { usePeople, usePersonLookup } from "@/hooks/use-people";
import { MEETING_TYPE_LABEL, MEETING_GROUPS, type Meeting, type MeetingScope, type MeetingType, type Person } from "@/lib/types";
import { TYPE_STYLE, MEETING_TYPE_ICONS, CLASS_NAMES } from "@/lib/constants";
import { dateToKey, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, fmtDuration } from "@/lib/format";
import { JalaliDatePicker, TimePickerSheet, Sheet } from "./Pickers";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/shared/Switch";
import { useMeetingConflicts } from "@/hooks/use-meeting-conflicts";

// Spring configs — Apple Design
const SPRING_DEFAULT = { type: "spring" as const, bounce: 0, duration: 0.35 };
const SPRING_BOUNCY = { type: "spring" as const, bounce: 0.18, duration: 0.35 };
const SPRING_SHEET = { type: "spring" as const, bounce: 0.05, duration: 0.4 };

// Stagger children — 60ms apart, Apple entrance rhythm
const STAGGER = { staggerChildren: 0.06, delayChildren: 0.05 };
const FADE_SLIDE = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { ...SPRING_DEFAULT, duration: 0.4 } },
};

// Single section container — frosted glass card
function GlassCard({
  children,
  className = "",
  padded = true,
}: {
  children: React.ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <motion.div
      variants={FADE_SLIDE}
      className={`
        rounded-3xl border backdrop-blur-xl
        bg-white/[0.08] dark:bg-white/[0.06]
        border-white/[0.14] dark:border-white/[0.10]
        shadow-[0_8px_32px_rgba(0,0,0,0.12)]
        ${padded ? "p-5" : ""}
        ${className}
      `}
    >
      {children}
    </motion.div>
  );
}

// Floating label input — Apple HIG style
function FloatingInput({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  type?: string;
  min?: number;
  max?: number;
}) {
  return (
    <div className="relative">
      <motion.label
        className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-medium text-white/50 pointer-events-none"
        style={{ writingMode: "rtl", textAlign: "right" }}
        animate={{
          y: value ? -36 : 0,
          scale: value ? 0.8 : 1,
          opacity: value ? 0.6 : 0.5,
        }}
        transition={{ type: "spring", bounce: 0.3, duration: 0.4 }}
      >
        {label}
      </motion.label>
      <input
        type={type}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border border-white/20 bg-white/[0.10] px-4 pt-6 pb-3 text-[15px] font-medium text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none focus:ring-0 transition-all min-h-[60px]"
      />
    </div>
  );
}

// Pill toggle group — Apple Segmented Control style
function PillGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="relative flex rounded-full border border-white/20 bg-white/[0.06] p-1">
      {options.map((opt) => {
        const isActive = value === opt.value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className="relative z-10 flex-1 rounded-full px-4 py-2.5 text-[12px] font-semibold transition-all min-h-[44px]"
          >
            {isActive && (
              <motion.div
                layoutId="pill-active"
                className="absolute inset-0 rounded-full bg-white shadow-md"
                transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
              />
            )}
            <span className={`relative ${isActive ? "text-gray-900" : "text-white/60"}`}>
              {opt.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Meeting type pill — large tappable chip
function TypePill({
  type,
  selected,
  onClick,
}: {
  type: MeetingType;
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = MEETING_TYPE_ICONS[type];
  const style = TYPE_STYLE[type];
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.94 }}
      className={`
        relative flex flex-col items-center justify-center gap-2 rounded-2xl border px-4 py-5 min-h-[96px] min-w-[88px]
        transition-colors
        ${selected
          ? "border-white/60 bg-white/[0.22]"
          : "border-white/[0.10] bg-white/[0.05] hover:bg-white/[0.10] active:bg-white/[0.14]"
        }
      `}
    >
      <Icon size={26} strokeWidth={1.8} className={selected ? "text-white" : "text-white/70"} />
      <span className={`text-[10.5px] font-semibold leading-tight ${selected ? "text-white" : "text-white/60"}`}>
        {MEETING_TYPE_LABEL[type]}
      </span>
      {selected && (
        <motion.div
          layoutId={`check-${type}`}
          className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white"
          transition={{ type: "spring", bounce: 0.3, duration: 0.3 }}
        >
          <Check size={11} className="text-gray-900" strokeWidth={3} />
        </motion.div>
      )}
    </motion.button>
  );
}

// Date/Time pill — large tappable time slot
function TimeSlot({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.08] px-3 py-4 min-h-[90px]"
    >
      <Icon size={22} className="text-white/70" />
      <span className="text-[11px] font-semibold text-white/50">{label}</span>
      <span className="num text-[14px] font-bold text-white tracking-wide">{value}</span>
    </motion.button>
  );
}

// Day-of-week selector — Apple wheel-style picker
function DayPicker({
  days,
  onToggle,
}: {
  days: number[];
  onToggle: (d: number) => void;
}) {
  const DAY_LABELS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
  return (
    <div className="flex justify-center gap-2">
      {DAY_LABELS.map((lbl, i) => {
        const sel = days.includes(i);
        return (
          <motion.button
            key={i}
            onClick={() => onToggle(i)}
            whileTap={{ scale: 0.88, y: 2 }}
            className={`
              flex h-11 w-11 items-center justify-center rounded-full text-[11px] font-bold
              transition-colors min-h-[44px] min-w-[44px]
              ${sel
                ? "bg-white text-gray-900 shadow-lg shadow-white/25"
                : "border border-white/20 bg-white/[0.06] text-white/70 hover:bg-white/[0.12]"
              }
            `}
          >
            {lbl}
          </motion.button>
        );
      })}
    </div>
  );
}

// Participant chip — removable with spring animation
function ParticipantChip({
  person,
  required,
  onRemove,
}: {
  person: Person;
  required: boolean;
  onRemove: () => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.8, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: SPRING_BOUNCY }}
      exit={{ opacity: 0, scale: 0.8, y: -4, transition: { duration: 0.15 } }}
      className="flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.10] px-3 py-2"
    >
      <Avatar name={person.name} color={person.color} src={person.photo} size={26} />
      <span className="text-[12px] font-semibold text-white">{person.name}</span>
      {required && (
        <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[8.5px] font-bold text-amber-300">
          اجباری
        </span>
      )}
      <motion.button
        onClick={onRemove}
        whileTap={{ scale: 0.8, rotate: 90 }}
        className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-white/50 hover:bg-red-500/40 hover:text-white min-h-[20px] min-w-[20px]"
        aria-label={`حذف ${person.name}`}
      >
        <X size={11} />
      </motion.button>
    </motion.div>
  );
}

// Spring animated sheet overlay
function SpringSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Scrim — dims background */}
          <motion.div
            key="scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
            onClick={onClose}
          />
          {/* Sheet */}
          <motion.div
            key="sheet"
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ ...SPRING_SHEET, damping: 22, stiffness: 260 }}
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl border-t border-white/15 bg-white/[0.10] backdrop-blur-2xl pb-8"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="h-1 w-10 rounded-full bg-white/20" />
            </div>
            <div className="px-5 pb-4 flex items-center justify-between">
              <h2 className="text-[15px] font-bold text-white">{title}</h2>
              <button
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white min-h-[36px] min-w-[36px]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="px-5">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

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

  const [title, setTitle] = useState(editing?.title ?? "");
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dateToKey(new Date()));
  const [start, setStart] = useState(editing?.start ?? 10 * 60);
  const [end, setEnd] = useState(editing?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(editing?.participants.map((p) => p.personId) ?? []);
  const [location, setLocation] = useState(editing?.location ?? locations[0]?.name ?? "");
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");
  const LEGACY_TYPE_MAP: Record<string, MeetingType> = {
    urgent: "internal_external_deputy",
    internal: "internal_deputy",
    guest: "internal_applicant",
    prayer: "internal_training",
    teaching: "internal_teaching",
    council: "internal_presidency",
  };

  const defaultScope: MeetingScope = editing?.type?.startsWith("external") ? "external" : "internal";
  const [meetingType, setMeetingType] = useState<MeetingType>(
    editing?.type ? (LEGACY_TYPE_MAP[editing.type] ?? "internal_deputy") : "internal_deputy"
  );
  const [scope, setScope] = useState<MeetingScope>(defaultScope);
  const SCOPE_CHOICES: MeetingScope[] = ["internal", "external"];
  const [term, setTerm] = useState(editing?.term ?? "");
  const [courseName, setCourseName] = useState(editing?.courseName ?? "");
  const [className, setClassName] = useState(editing?.className ?? "");
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(editing?.requiredParticipants ?? []);
  const [isRecurring, setIsRecurring] = useState(!!editing?.recurring);
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(editing?.recurring?.pattern ?? "weekly");
  const [recurDays, setRecurDays] = useState<number[]>(editing?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState<number | undefined>(editing?.recurring?.dayOfMonth);
  const [recurEndDateKey, setRecurEndDateKey] = useState(editing?.recurring?.endDateKey ?? "");

  // UI Sheets
  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);
  const [pickClass, setPickClass] = useState(false);
  const [pickRecurring, setPickRecurring] = useState(false);

  const selectedMission = missions.find((m) => m.id === missionId);
  const { conflicts } = useMeetingConflicts({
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

  const selectable: Person[] = people.filter((p) => p.kind !== "boss" || participants.includes(p.id));
  const isTeaching = meetingType.endsWith("_teaching");
  const showClassPicker = isTeaching;
  const isRecurringDateFixed = isRecurring; // when true, date/time is for first instance only

  const recurringConfig: Meeting["recurring"] | undefined = isRecurring
    ? recurPattern === "weekly"
      ? { pattern: "weekly", daysOfWeek: recurDays, endDateKey: recurEndDateKey || undefined }
      : { pattern: "monthly", dayOfMonth: recurDayOfMonth, endDateKey: recurEndDateKey || undefined }
    : undefined;

  const handleSubmit = useCallback(() => {
    if (!title.trim()) {
      toast.error("عنوان جلسه را وارد کنید");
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
      className: isTeaching ? className : undefined,
      location,
      participants: participants.map((pid) => ({ personId: pid, status: "accepted" })),
      note: "",
      createdAt: Date.now(),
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
  }, [title, dateKey, start, end, participants, location, missionId,
    meetingType, term, courseName, className,
    isTeaching, conflicts, editing, newId, addMeeting, updateMeeting, onDone,
    isRecurring, recurringConfig, requiredParticipants]);

  return (
    <div className="slim-scroll flex flex-col gap-4 p-4 pb-8">
      {/* ===== HEADER ===== */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onDone}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-cborder bg-ccard text-cmuted transition-all hover:border-cdanger/50 hover:text-cdanger active:scale-95 min-h-[56px] min-w-[48px]"
            aria-label="بستن"
          >
            <X size={18} />
          </button>
          <h1 className="text-[16px] font-medium text-ctext">
            {editing ? "ویرایش جلسه" : "جلسه جدید"}
          </h1>
        </div>
      </div>

      {/* ===== TITLE INPUT — M3 Outlined Text Field ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <label className="mb-2 block text-[12px] font-medium text-cmuted">عنوان جلسه</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-xl border border-cborder bg-ccard2 px-4 py-3 text-right text-[14px] font-medium text-ctext placeholder:text-cmuted focus:border-cprimary focus:outline-none focus:ring-2 focus:ring-cprimary/20 transition-all min-h-[56px]"
          placeholder="عنوان جلسه را وارد کنید"
        />
      </div>

      {/* ===== MEETING TYPE — Material Design 3 ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <label className="mb-3 block text-[12px] font-medium text-cmuted">نوع جلسه</label>

        {/* گروه: درون سازمانی / برون سازمانی — M3 Segmented Button */}
        <div className="mb-4">
          <span className="mb-2 block text-[10px] font-semibold uppercase tracking-wide text-cmuted">حوزه</span>
          <div className="inline-flex items-stretch rounded-full border border-cborder bg-ccard2 p-1">
            {SCOPE_CHOICES.map((s) => {
              const isSel = scope === s;
              return (
                <button
                  key={s}
                  onClick={() => {
                    setScope(s);
                    const types = MEETING_GROUPS[s];
                    const fallback = types.find((t) => t.startsWith(s === "external" ? "external" : "internal"));
                    setMeetingType(fallback ?? types[0]);
                  }}
                  className={`flex-1 rounded-full px-4 py-2.5 text-[13px] font-medium transition-all min-h-[48px] ${
                    isSel
                      ? "bg-cprimary text-white shadow-sm"
                      : "text-csoft hover:bg-ccard/80 hover:text-ctext active:bg-ccard"
                  }`}
                >
                  {s === "internal" ? "درون سازمانی" : "برون سازمانی"}
                </button>
              );
            })}
          </div>
        </div>

        {/* انواع گروه انتخاب‌شده — M3 Filter Chip Grid: 3 col mobile */}
        <div className="grid grid-cols-3 gap-2">
          {MEETING_GROUPS[scope].map((t) => {
            const isSel = meetingType === t;
            const style = TYPE_STYLE[t];
            const Icon = MEETING_TYPE_ICONS[t];
            return (
              <button
                key={t}
                onClick={() => {
                  setMeetingType(t);
                  if (t.endsWith("_teaching")) setPickClass(true);
                }}
                className={`group relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-3 transition-all min-h-[80px] ${
                  isSel
                    ? "border-cprimary bg-cprimary text-white"
                    : "border-cborder bg-ccard2 text-csoft hover:border-cprimary/60 hover:bg-ccard active:bg-cprimary-soft"
                }`}
              >
                {/* State layer overlay */}
                <div
                  className={`absolute inset-0 rounded-2xl transition-opacity ${
                    isSel ? "opacity-0" : "opacity-0 group-hover:opacity-100 group-active:opacity-100 bg-cprimary/8"
                  }`}
                />
                <Icon
                  size={22}
                  strokeWidth={2}
                  className={isSel ? "text-white" : "text-cprimary"}
                />
                <span className={`text-[11px] font-medium leading-tight ${isSel ? "text-white" : "text-ctext"}`}>
                  {MEETING_TYPE_LABEL[t]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {/* ===== DATE & TIME — M3 Filled Tonal Buttons ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <label className="mb-3 block text-[12px] font-medium text-cmuted">تاریخ و زمان</label>
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => setPickDate(true)}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 px-3 py-3 transition-all hover:border-cprimary/50 active:bg-cprimary-soft min-h-[72px]"
          >
            <CalendarDays size={20} className="text-cprimary" />
            <span className="text-[11px] font-medium text-ctext">{fmtJFull(dateKey)}</span>
          </button>
          <button
            onClick={() => setPickStart(true)}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 px-3 py-3 transition-all hover:border-cprimary/50 active:bg-cprimary-soft min-h-[72px]"
          >
            <Clock size={20} className="text-cprimary" />
            <span className="num text-[12px] font-semibold text-ctext ltr">{fmtTime(start)}</span>
          </button>
          <button
            onClick={() => setPickEnd(true)}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-cborder bg-ccard2 px-3 py-3 transition-all hover:border-cprimary/50 active:bg-cprimary-soft min-h-[72px]"
          >
            <Clock size={20} className="text-cprimary" />
            <span className="num text-[12px] font-semibold text-ctext ltr">{fmtTime(end)}</span>
          </button>
        </div>
        <p className="mt-3 text-[11.5px] font-medium text-cmuted">مدت جلسه: {fmtDuration(end - start)}</p>
        {isRecurring && (
          <p className="mt-2 text-[11px] text-cmuted">
            {isRecurringDateFixed ? ('ساعت نمایشی اولین جلسه است؛ تنظیمات تکرار در پایین pagina می‌باشد') : ''}
          </p>
        )}
      </div>

      {/* ===== RECURRING — M3 Switch with Surface ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cprimary-soft">
              <Repeat size={18} className="text-cprimary" />
            </div>
            <span className="text-[13px] font-medium text-ctext">جلسه تکرار شونده</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isRecurring}
            onClick={() => setIsRecurring(!isRecurring)}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${isRecurring ? "bg-cprimary" : "bg-cmuted/30"}`}
          >
            <span className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${isRecurring ? "translate-x-7" : "translate-x-1"}`} />
          </button>
        </div>
        {isRecurring && (
          <div className="mt-4 space-y-4">
            {/* Pattern Toggle */}
            <div className="flex items-stretch gap-2 rounded-full border border-cborder bg-ccard2 p-1">
              <button
                onClick={() => setRecurPattern("weekly")}
                className={`flex-1 rounded-full px-4 py-2.5 text-[12px] font-medium transition-all min-h-[56px] ${
                  recurPattern === "weekly" ? "bg-cprimary text-white" : "text-csoft active:bg-cprimary-soft"
                }`}
              >
                هفتگی
              </button>
              <button
                onClick={() => setRecurPattern("monthly")}
                className={`flex-1 rounded-full px-4 py-2.5 text-[12px] font-medium transition-all min-h-[56px] ${
                  recurPattern === "monthly" ? "bg-cprimary text-white" : "text-csoft active:bg-cprimary-soft"
                }`}
              >
                ماهانه
              </button>
            </div>

            {/* Days of Week */}
            {recurPattern === "weekly" && (
              <div className="flex gap-2 flex-wrap justify-center">
                {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((label, i) => {
                  const d = i;
                  const sel = recurDays.includes(d);
                  return (
                    <button
                      key={d}
                      onClick={() => setRecurDays((prev) => (sel ? prev.filter((x) => x !== d) : [...prev, d]))}
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-[11px] font-medium transition-all min-h-[40px] min-w-[40px] ${
                        sel
                          ? "bg-cprimary text-white"
                          : "border border-cborder bg-ccard2 text-csoft hover:border-cprimary/50 active:bg-cprimary-soft"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Day of Month */}
            {recurPattern === "monthly" && (
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={recurDayOfMonth ?? ""}
                  onChange={(e) => setRecurDayOfMonth(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-16 rounded-xl border border-cborder bg-ccard2 px-3 py-2.5 text-center text-[13px] font-medium text-ctext min-h-[56px]"
                  placeholder="روز"
                />
                <span className="text-[12px] font-medium text-cmuted">روز هر ماه</span>
              </div>
            )}

            {/* End Date */}
            <button
              onClick={() => setPickRecurring(true)}
              className="flex w-full items-center justify-between rounded-xl border border-cborder bg-ccard2 px-4 py-3 transition-all hover:border-cprimary/50 min-h-[56px]"
            >
              <span className="text-[12px] font-medium text-cmuted">تاریخ پایان تکرار</span>
              {recurEndDateKey ? (
                <span className="text-[11px] font-semibold text-cprimary">{recurEndDateKey}</span>
              ) : (
                <ChevronDown size={16} className="text-cmuted" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* ===== PARTICIPANTS ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cprimary-soft">
              <Users size={18} className="text-cprimary" />
            </div>
            <div>
              <span className="text-[13px] font-medium text-ctext">اعضای معاونت</span>
              {requiredParticipants.length > 0 && (
                <span className="mr-2 rounded-full bg-cwarn/15 px-2 py-0.5 text-[9px] font-semibold text-cwarn">
                  {requiredParticipants.length} اجباری
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => setPickPeople(true)}
            className="flex items-center gap-1.5 rounded-full bg-cprimary px-4 py-2.5 text-[11px] font-medium text-white transition-all hover:bg-cprimary/90 active:scale-95 min-h-[56px]"
          >
            <Plus size={14} />
            انتخاب
          </button>
        </div>

        {/* Selected Participants */}
        <div className="mt-3 flex flex-wrap gap-2">
          {participants.map((pid) => {
            const p = personById(pid);
            const required = requiredParticipants.includes(pid);
            return (
              <span
                key={pid}
                className="flex items-center gap-2 rounded-full border border-cborder bg-ccard2 px-3 py-1.5"
              >
                <Avatar name={p.name} color={p.color} src={p.photo} size={24} />
                <span className="text-[11px] font-medium text-ctext">{p.name}</span>
                {required && (
                  <span className="rounded-full bg-cwarn/15 px-1.5 py-0.5 text-[8px] font-semibold text-cwarn">اجباری</span>
                )}
                <button
                  onClick={() => setParticipants((ps) => ps.filter((x) => x !== pid))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-cmuted transition-colors hover:text-cdanger min-h-[20px] min-w-[20px]"
                  aria-label={`حذف ${p.name}`}
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
          {participants.length === 0 && (
            <p className="text-[11px] text-cmuted">هیچ عضوی انتخاب نشده</p>
          )}
        </div>
      </div>

      {/* ===== LOCATION ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cprimary-soft">
              <MapPin size={18} className="text-cprimary" />
            </div>
            <span className="text-[13px] font-medium text-ctext">{location}</span>
          </div>
          <button
            onClick={() => setPickLoc(true)}
            className="rounded-full border border-cborder bg-ccard2 px-4 py-2.5 text-[11px] font-medium text-csoft transition-all hover:border-cprimary/50 active:bg-cprimary-soft min-h-[56px]"
          >
            تغییر
          </button>
        </div>
      </div>

      {/* ===== MISSION ===== */}
      <div className="rounded-2xl border border-cborder bg-ccard px-4 py-4">
        <div className="mb-3 flex items-center gap-2">
          <span className="text-[12px] font-medium text-cmuted">مأموریت مرتبط</span>
        </div>
        
        {missionId && selectedMission ? (
          <div className="flex items-center justify-between rounded-xl border border-cprimary/40 bg-cprimary-soft px-4 py-3 min-h-[52px]">
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold text-cprimary">{selectedMission.title}</span>
              <span className="num block truncate text-[10px] text-cmuted">{selectedMission.destination}</span>
            </div>
            <button
              onClick={() => setMissionId("")}
              className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-cmuted hover:text-cdanger min-h-[32px] min-w-[32px]"
              aria-label="حذف مأموریت"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setPickMission(true)}
            className="flex w-full items-center justify-between rounded-xl border border-dashed border-cborder bg-ccard2 px-4 py-3 transition-all hover:border-cprimary/50 min-h-[52px]"
          >
            <span className="text-[11px] font-medium text-cmuted">انتخاب مأموریت</span>
            <ChevronDown size={16} className="text-cmuted" />
          </button>
        )}
      </div>

      {/* ===== SUBMIT BUTTON — M3 Filled Button ===== */}
      <button
        onClick={handleSubmit}
        disabled={!title.trim() || conflicts.length > 0}
        className="flex items-center justify-center gap-2.5 rounded-full bg-cprimary px-6 py-4 text-[14px] font-medium text-white transition-all hover:bg-cprimary/90 disabled:opacity-40 active:scale-[0.98] min-h-[56px]"
      >
        <CheckCircle2 size={20} />
        {editing ? "به‌روزرسانی جلسه" : "ثبت جلسه و درج در تقویم"}
      </button>

      {/* ===== SHEETS (Bottom Sheets) — M3 Style ===== */}
      <Sheet open={pickDate} onClose={() => setPickDate(false)} title="انتخاب تاریخ">
        <JalaliDatePicker open={pickDate} onClose={() => setPickDate(false)} value={dateKey} onChange={setDateKey} />
      </Sheet>

      <Sheet open={pickStart} onClose={() => setPickStart(false)} title="زمان شروع">
        <TimePickerSheet open={pickStart} onClose={() => setPickStart(false)} value={start} onChange={setStart} />
      </Sheet>

      <Sheet open={pickEnd} onClose={() => setPickEnd(false)} title="زمان پایان">
        <TimePickerSheet open={pickEnd} onClose={() => setPickEnd(false)} value={end} onChange={setEnd} />
      </Sheet>

      <Sheet open={pickLoc} onClose={() => setPickLoc(false)} title="محل برگزاری">
        <div className="space-y-2">
          {locations.map((loc) => (
            <button
              key={loc.name}
              onClick={() => { setLocation(loc.name); setPickLoc(false); }}
              className={"flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition-all min-h-[52px] " +
                (location === loc.name
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-ctext hover:border-cprimary/50 active:bg-cprimary-soft")}
            >
              <span className="text-[13px] font-medium">{loc.name}</span>
              {location === loc.name && <Check size={18} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickMission} onClose={() => setPickMission(false)} title="ماموریت مرتبط">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {missions.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-cborder px-4 py-6 text-center text-[12px] font-medium text-cmuted">
              هنوز ماموریتی ثبت نشده
            </p>
          ) : (
            missions.map((m) => (
              <button
                key={m.id}
                onClick={() => { setMissionId(m.id); setPickMission(false); }}
                className={"flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition-all min-h-[60px] " +
                  (m.id === missionId
                    ? "border-cprimary bg-cprimary text-white"
                    : "border-cborder bg-ccard2 text-ctext hover:border-cprimary/50 active:bg-cprimary-soft")}
              >
                <span className="min-w-0 text-right">
                  <span className="block truncate text-[13px] font-medium">{m.title}</span>
                  <span className="num mt-0.5 block truncate text-[10.5px] text-cmuted">
                    {m.destination} — {fmtJDate(m.startDateKey, { withYear: false })} تا {fmtJDate(m.endDateKey, { withYear: false })}
                  </span>
                </span>
                {m.id === missionId && <CheckCircle2 size={18} />}
              </button>
            ))
          )}
        </div>
      </Sheet>

      <Sheet open={pickPeople} onClose={() => setPickPeople(false)} title="افزودن مدیران و اعضا">
        <div className="slim-scroll max-h-[52dvh] space-y-2 overflow-y-auto pb-2">
          {selectable.map((p) => {
            const sel = participants.includes(p.id);
            const hasConflict =
              conflictsFor(meetings, p.id, dateKey, start, end).length > 0 &&
              !(editing && conflictsFor(meetings, p.id, dateKey, start, end).every((m) => m.id === editing.id));
            const required = requiredParticipants.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => setParticipants((ps) => (sel ? ps.filter((x) => x !== p.id) : [...ps, p.id]))}
                className={"flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 transition-all min-h-[60px] " +
                  (sel
                    ? "border-cprimary bg-cprimary-soft"
                    : "border-cborder bg-ccard2 hover:border-cprimary/50")}
              >
                <span className="flex items-center gap-3">
                  <Avatar name={p.name} color={p.color} src={p.photo} size={40} />
                  <span className="text-right">
                    <span className="block text-[13px] font-medium text-ctext">{p.name}</span>
                    <span className="block text-[10.5px] text-cmuted">{p.role}</span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {hasConflict && (
                    <span className="rounded-full bg-cwarn/15 px-2 py-1 text-[9px] font-semibold text-cwarn">مشغول</span>
                  )}
                  {required && (
                    <span className="rounded-full bg-cprimary/15 px-2 py-1 text-[9px] font-semibold text-cprimary">اجباری</span>
                  )}
                  <span className={"flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors " +
                    (sel ? "border-cprimary bg-cprimary text-white" : "border-cmuted/50 text-transparent")}>
                    <Check size={14} />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>

      <Sheet open={pickClass} onClose={() => setPickClass(false)} title="انتخاب کلاس / رشته">
        <div className="space-y-2">
          {CLASS_NAMES.map((cls) => (
            <button
              key={cls}
              onClick={() => { setClassName(cls); setPickClass(false); }}
              className={"flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-right transition-all min-h-[52px] " +
                (className === cls
                  ? "border-cprimary bg-cprimary text-white"
                  : "border-cborder bg-ccard2 text-ctext hover:border-cprimary/50 active:bg-cprimary-soft")}
            >
              <span className="text-[13px] font-medium">{cls}</span>
              {className === cls && <Check size={18} />}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={pickRecurring} onClose={() => setPickRecurring(false)} title="تاریخ پایان تکرار">
        <JalaliDatePicker open={pickRecurring} onClose={() => setPickRecurring(false)} value={recurEndDateKey} onChange={setRecurEndDateKey} />
      </Sheet>
    </div>
  );
}




"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useApp, newId } from "@/lib/store";
import { conflictsFor } from "@/lib/scheduling";
import { usePeople, usePersonLookup } from "@/hooks/use-people";
import {
  MEETING_TYPE_LABEL,
  type Meeting,
  type MeetingScope,
  type MeetingType,
} from "@/lib/types";
import { MEETING_TYPE_ICONS } from "@/lib/constants";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  LEGACY_TYPE_MAP,
  SUBTYPE_SHORT,
  TopCategory,
  categoryOf,
  durationChipLabel,
} from "./config";
import { addDaysKey, dateToKey, jalaliDow, keyToDate, fmtJDate, fmtJFull } from "@/lib/jalali";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";

export interface UseCreateMeetingProps {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
}

export interface UseCreateMeetingReturn {
  title: string;
  setTitle: (v: string) => void;
  dateKey: string;
  setDateKey: (v: string) => void;
  start: number;
  setStart: (v: number) => void;
  end: number;
  setEnd: (v: number) => void;
  participants: string[];
  setParticipants: (ids: string[]) => void;
  location: string;
  setLocation: (v: string) => void;
  missionId: string;
  setMissionId: (v: string) => void;
  topCategory: TopCategory;
  setTopCategory: (v: TopCategory) => void;
  scope: MeetingScope;
  setScope: (v: MeetingScope) => void;
  meetingType: MeetingType;
  setMeetingType: (v: MeetingType) => void;
  term: string;
  setTerm: (v: string) => void;
  courseName: string;
  setCourseName: (v: string) => void;
  requiredParticipants: string[];
  setRequiredParticipants: (ids: string[]) => void;
  isRecurring: boolean;
  setIsRecurring: (v: boolean) => void;
  recurPattern: "weekly" | "monthly";
  setRecurPattern: (v: "weekly" | "monthly") => void;
  recurDays: number[];
  setRecurDays: (ids: number[]) => void;
  recurDayOfMonth: number | undefined;
  setRecurDayOfMonth: (v: number | undefined) => void;
  recurEndDateKey: string;
  setRecurEndDateKey: (v: string) => void;
  pickDate: boolean;
  setPickDate: (v: boolean) => void;
  pickStart: boolean;
  setPickStart: (v: boolean) => void;
  pickEnd: boolean;
  setPickEnd: (v: boolean) => void;
  pickLoc: boolean;
  setPickLoc: (v: boolean) => void;
  pickPeople: boolean;
  setPickPeople: (v: boolean) => void;
  pickMission: boolean;
  setPickMission: (v: boolean) => void;
  pickRecurEnd: boolean;
  setPickRecurEnd: (v: boolean) => void;
  editing: Meeting | undefined;
  selectedMission: any;
  conflicts: any[];
  suggested: any;
  selectable: any[];
  isTeaching: boolean;
  TimeIcon: React.ElementType;
  timeError: string | null;
  dateShortcuts: { key: string; label: string }[];
  recurringConfig: Meeting["recurring"] | undefined;
  recurSummary: string;
  titleError: string | null;
  titleRef: React.RefObject<HTMLInputElement | null>;
  canSubmit: boolean;
  blockReason: string | null;
  applyCategory: (cat: TopCategory) => void;
  applyScope: (s: MeetingScope) => void;
  toggleRecurring: (v: boolean) => void;
  applySuggested: () => void;
  handleSubmit: () => void;
}


export function useCreateMeeting({
  onDone,
  editId,
  initialMissionId,
}: UseCreateMeetingProps): UseCreateMeetingReturn {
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
  const [participants, setParticipants] = useState<string[]>(editing?.participants.map((p) => p.personId) ?? []);
  const [location, setLocation] = useState(editing?.location ?? locations[0]?.name ?? "");
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");

  const [topCategory, setTopCategory] = useState<TopCategory>(categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external") ? "external" : "internal");
  const [meetingType, setMeetingType] = useState<MeetingType>(initialType);

  const [term, setTerm] = useState(editing?.term ?? "");
  const [courseName, setCourseName] = useState(editing?.courseName ?? "");
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(editing?.requiredParticipants ?? []);

  const [isRecurring, setIsRecurring] = useState(!!editing?.recurring);
  const [recurPattern, setRecurPattern] = useState<"weekly" | "monthly">(editing?.recurring?.pattern ?? "weekly");
  const [recurDays, setRecurDays] = useState<number[]>(editing?.recurring?.daysOfWeek ?? []);
  const [recurDayOfMonth, setRecurDayOfMonth] = useState<number | undefined>(editing?.recurring?.dayOfMonth);
  const [recurEndDateKey, setRecurEndDateKey] = useState(editing?.recurring?.endDateKey ?? "");

  const [pickDate, setPickDate] = useState(false);
  const [pickStart, setPickStart] = useState(false);
  const [pickEnd, setPickEnd] = useState(false);
  const [pickLoc, setPickLoc] = useState(false);
  const [pickPeople, setPickPeople] = useState(false);
  const [pickMission, setPickMission] = useState(false);
  const [pickRecurEnd, setPickRecurEnd] = useState(false);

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
      ? "هفتگی • " + (recurDays.length
          ? recurDays.map((d) => ["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنج‌شنبه","جمعه"][d]).join("، ")
          : "بدون روز انتخاب‌شده")
      : "ماهانه • روز " + (recurDayOfMonth ? toFa(recurDayOfMonth) : "—");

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
    if (recurDays.length === 0) setRecurDays([jalaliDow(keyToDate(dateKey))]);
    if (!recurEndDateKey) setRecurEndDateKey(addDaysKey(dateKey, 30));
  };

  const applySuggested = () => {
    if (!suggested) return;
    setStart(suggested.start);
    setEnd(suggested.end);
  };


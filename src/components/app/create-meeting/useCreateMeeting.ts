"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useApp, newId, isAdminRole } from "@/lib/store";
import { conflictsFor } from "@/lib/scheduling";
import { useMe, usePeople, usePersonLookup } from "@/hooks/use-people";
import { useMeetingConflicts } from "@/hooks/use-meeting-conflicts";
import {
  MEETING_TYPE_LABEL,
  type Meeting,
  type MeetingTemplate,
  type MeetingScope,
  type MeetingType,
  type MealType,
  type Mission,
  type ParticipantRole,
} from "@/lib/types";
import { MEETING_TYPE_ICONS } from "@/lib/constants";
import { fetchMeetingTemplates, fetchOrgUnits, touchMeetingTemplate, type OrgUnit } from "@/lib/endpoints";
import {
  CATEGORIES,
  DURATIONS,
  JALASEH_SUBTYPES,
  LEGACY_TYPE_MAP,
  SUBTYPE_SHORT,
  TYPE_FOR,
  TopCategory,
  categoryOf,
  durationChipLabel,
} from "./config";
import { addDaysKey, dateToKey, jalaliDow, keyToDate, fmtJDate, fmtJFull } from "@/lib/jalali";
import { dayKeyInTz } from "@/lib/now";
import { fmtTime, fmtDuration, toFa } from "@/lib/format";
import { norm } from "@/lib/persian";

/** ردیف مهمان بیرونی در فرم موبایل — snapshot مستقل، بدون حساب کاربری */
export interface GuestRow {
  name: string;
  position: string;
  org: string;
  mobile: string;
  role: ParticipantRole;
  contactId?: string | null;
}

export interface UseCreateMeetingProps {
  onDone: () => void;
  editId?: string;
  initialMissionId?: string;
  /** ثبت دوباره از روی رویداد قبلی — دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود */
  fromId?: string;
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
  setParticipants: React.Dispatch<React.SetStateAction<string[]>>;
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
  setRequiredParticipants: React.Dispatch<React.SetStateAction<string[]>>;
  isRecurring: boolean;
  setIsRecurring: (v: boolean) => void;
  recurPattern: "weekly" | "monthly";
  setRecurPattern: (v: "weekly" | "monthly") => void;
  recurDays: number[];
  setRecurDays: React.Dispatch<React.SetStateAction<number[]>>;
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
  /** مبدأ «ثبت دوباره» — در صورت باز شدن فرم از روی رویداد قبلی */
  fromMeeting: Meeting | undefined;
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
  setTitleError: (v: string | null) => void;
  /** فوکوس روی فیلد عنوان (بدون عبور ref بین مرز کامپوننت‌ها) */
  focusTitle: () => void;
  canSubmit: boolean;
  blockReason: string | null;
  applyCategory: (cat: TopCategory) => void;
  applyScope: (s: MeetingScope) => void;
  toggleRecurring: (v: boolean) => void;
  applySuggested: () => void;
  /** اعمال الگوی رویداد روی فرم — برای ثبت سریع */
  applyTemplate: (t: MeetingTemplate) => void;
  handleSubmit: () => void;
  // ---- شرح و پذیرایی و واحدها و مهمانان ----
  agenda: string;
  setAgenda: (v: string) => void;
  locationAddress: string;
  setLocationAddress: (v: string) => void;
  locationNotes: string;
  setLocationNotes: (v: string) => void;
  mealEnabled: boolean;
  setMealEnabled: (v: boolean) => void;
  mealType: MealType;
  setMealType: (v: MealType) => void;
  mealNotes: string;
  setMealNotes: (v: string) => void;
  guests: GuestRow[];
  setGuests: React.Dispatch<React.SetStateAction<GuestRow[]>>;
  units: OrgUnit[];
  organizerUnitId: string;
  setOrganizerUnitId: (v: string) => void;
  hostUnitId: string;
  setHostUnitId: (v: string) => void;
  relatedUnitIds: string[];
  setRelatedUnitIds: React.Dispatch<React.SetStateAction<string[]>>;
  pickGuests: boolean;
  setPickGuests: (v: boolean) => void;
  /** فهرست ماموریت‌ها برای پرش انتخاب ماموریت */
  missions: Mission[];
  /** همگام‌سازی فهرست واحدها پس از ثبت واحد جدید */
  refreshOrgUnits: () => void;
}


export function useCreateMeeting({
  onDone,
  editId,
  initialMissionId,
  fromId,
}: UseCreateMeetingProps): UseCreateMeetingReturn {
  const meetings = useApp((s) => s.meetings);
  const missions = useApp((s) => s.missions);
  const settings = useApp((s) => s.settings);
  const locations = useApp((s) => s.locations);
  const addMeeting = useApp((s) => s.addMeeting);
  const updateMeeting = useApp((s) => s.updateMeeting);
  const people = usePeople();
  const personById = usePersonLookup();
  // نقش کاربر جاری — مبنای فهرست قابل انتخاب حاضرین
  const me = useMe();
  const isOffice = isAdminRole(me);

  const editing = editId ? meetings.find((m) => m.id === editId) : undefined;
  // مبدأ «ثبت دوباره» — فقط دادهٔ قابل استفادهٔ مجدد از آن برداشته می‌شود؛
  // وضعیت برگزاری، وضعیت پاسخ حاضرین، یادداشت محرمانه و نتیجه عمداً کپی نمی‌شوند
  // و هیچ تغییری در رویداد مبدأ ایجاد نمی‌شود.
  const fromMeeting = !editId && fromId ? meetings.find((m) => m.id === fromId) : undefined;
  const base = editing ?? fromMeeting;

  const initialType: MeetingType = base?.type
    ? (LEGACY_TYPE_MAP[base.type] ?? (base.type as MeetingType))
    : "internal_deputy";

  const [title, setTitle] = useState(base?.title ?? "");
  // تاریخ رویداد جدید همیشه امروز شروع می‌شود — حتی در «ثبت دوباره» (تاریخ اجرای جدید
  // تصمیم کاربر است و از رویداد مبدأ کپی نمی‌شود). مبنا «امروزِ تهران» است نه ساعت دستگاه.
  const [dateKey, setDateKey] = useState(editing?.dateKey ?? dayKeyInTz(new Date()));
  // ساعت پیشنهادی از مبدأ (ویرایش/ثبت دوباره) — کاربر در مرحلهٔ زمان آن را تأیید/اصلاح می‌کند
  const [start, setStart] = useState(base?.start ?? 10 * 60);
  const [end, setEnd] = useState(base?.end ?? 11 * 60 + 30);
  const [participants, setParticipants] = useState<string[]>(
    (base?.participants ?? []).map((p) => p.personId),
  );
  const [location, setLocation] = useState(base?.location ?? locations[0]?.name ?? "");
  // ماموریت اختصاصی همان اجرا است — از رویداد مبدأِ «ثبت دوباره» کپی نمی‌شود
  const [missionId, setMissionId] = useState(editing?.missionId ?? initialMissionId ?? "");

  const [topCategory, setTopCategory] = useState<TopCategory>(categoryOf(initialType));
  const [scope, setScope] = useState<MeetingScope>(initialType.startsWith("external") ? "external" : "internal");
  const [meetingType, setMeetingType] = useState<MeetingType>(initialType);

  const [term, setTerm] = useState(base?.term ?? "");
  const [courseName, setCourseName] = useState(base?.courseName ?? "");
  const [requiredParticipants, setRequiredParticipants] = useState<string[]>(base?.requiredParticipants ?? []);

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
  const [pickGuests, setPickGuests] = useState(false);

  // ---- شرح، پذیرایی، مکان تفصیلی، واحدها و مهمانان ----
  const [agenda, setAgenda] = useState(base?.agenda ?? "");
  const [locationAddress, setLocationAddress] = useState(base?.locationAddress ?? "");
  const [locationNotes, setLocationNotes] = useState(base?.locationNotes ?? "");
  const [mealEnabled, setMealEnabled] = useState(Boolean(base?.mealEnabled));
  const [mealType, setMealType] = useState<MealType>(base?.mealType ?? "lunch");
  const [mealNotes, setMealNotes] = useState(base?.mealNotes ?? "");
  const [guests, setGuests] = useState<GuestRow[]>(() =>
    (base?.guests ?? []).map((g) => ({
      name: g.name,
      position: g.position ?? "",
      org: g.org ?? "",
      mobile: g.mobile ?? "",
      role: g.role ?? "member",
      contactId: g.contactId ?? null,
    })),
  );
  const [units, setUnits] = useState<OrgUnit[]>([]);
  const [organizerUnitId, setOrganizerUnitId] = useState(base?.organizerUnitId ?? "");
  const [hostUnitId, setHostUnitId] = useState(base?.hostUnitId ?? "");
  const [relatedUnitIds, setRelatedUnitIds] = useState<string[]>(base?.relatedUnitIds ?? []);

  // الگوی استفاده‌شده برای این فرم — پس از ثبت موفق، lastUsedAt الگو به‌روز می‌شود
  const [sourceTemplateId, setSourceTemplateId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setUnits(await fetchOrgUnits());
      } catch {
        /* فهرست واحدها بحرانی نیست */
      }
    })();
  }, []);

  const [titleError, setTitleError] = useState<string | null>(null);
  const focusTitle = useCallback(() => {
    document.getElementById("meeting-title")?.focus();
  }, []);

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

  // فهرست قابل انتخاب حاضرین:
  //   دفتر (معاون/مسئول دفتر) همه را می‌بیند؛
  //   مدیرکل رئیس و سایر مدیران را نمی‌تواند دعوت کند (خودش مجاز است)؛
  //   افراد انتخاب‌شده در حالت ویرایش همیشه نمایان می‌مانند.
  const selectable = people.filter(
    (p) =>
      (isOffice || p.kind !== "boss" || participants.includes(p.id)) &&
      (isOffice || p.kind !== "director" || p.id === me?.id || participants.includes(p.id)),
  );
  const isTeaching = meetingType.endsWith("_teaching");
  const TimeIcon = MEETING_TYPE_ICONS[meetingType];
  const timeError = end <= start ? "زمان پایان باید بعد از زمان شروع باشد" : null;

  const dateShortcuts = useMemo(() => {
    // مبنا «امروزِ تهران» — هماهنگ با نوار هفته و نشانگر «الان»
    const today = dayKeyInTz(new Date());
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

  /**
   * اعمال الگو روی فرم — دادهٔ قابل استفادهٔ مجدد پیش‌پر می‌شود و کاربر فقط
   * باید تاریخ/ساعت اجرای جدید را تأیید کند (ساعت پیشنهادی الگو پر می‌شود ولی
   * با نشان «نیاز به تأیید» در مرحلهٔ زمان یادآوری می‌شود).
   */
  const applyTemplate = (t: MeetingTemplate) => {
      setTitle(t.title);
      setMeetingType(t.type);
      setTopCategory(categoryOf(t.type));
      setScope(t.type.startsWith("external") ? "external" : "internal");
      setStart(t.start);
      setEnd(t.end);
      setLocation(t.location || locations[0]?.name || "");
      setLocationAddress(t.locationAddress ?? "");
      setLocationNotes(t.locationNotes ?? "");
      setAgenda(t.agenda ?? "");
      setMealEnabled(Boolean(t.mealEnabled));
      setMealType((t.mealType ?? "lunch") as MealType);
      setMealNotes(t.mealNotes ?? "");
      setTerm(t.term ?? "");
      setCourseName(t.courseName ?? "");
      // اعضا — وضعیت پاسخ جدید همیشه pending است (در handleSubmit از editing نمی‌آید)
      setParticipants((t.participants ?? []).map((p) => p.userId).filter((id) => id));
      setRequiredParticipants([]);
      setGuests(
        (t.guests ?? []).map((g) => ({
          name: g.name,
          position: g.position ?? "",
          org: g.org ?? "",
          mobile: g.mobile ?? "",
          role: g.role ?? "member",
          contactId: g.contactId ?? null,
        })),
      );
      setOrganizerUnitId(t.organizerUnitId ?? "");
      setHostUnitId(t.hostUnitId ?? "");
      setRelatedUnitIds(t.relatedUnitIds ?? []);
      setMissionId("");
      setSourceTemplateId(t.id);
      setTitleError(null);
  };

  const handleSubmit = () => {
    if (!title.trim()) {
      setTitleError("عنوان رویداد را وارد کنید");
      focusTitle();
      return;
    }
    if (end <= start) {
      toast.error("زمان پایان باید بعد از زمان شروع باشد");
      return;
    }
    if (conflicts.length > 0) {
      toast.error("تداخل با رویدادها قبلی در این ساعت وجود دارد");
      return;
    }
    if (isRecurring && recurPattern === "weekly" && recurDays.length === 0) {
      toast.error("برای تکرار هفتگی حداقل یک روز هفته را انتخاب کنید");
      return;
    }
    // مهمان‌ها — نام الزامی و بدون تکرار (نام+شماره)
    const seenGuests = new Set<string>();
    for (const g of guests) {
      if (!g.name.trim()) {
        toast.error("نام همهٔ مهمانان الزامی است — ردیف‌های خالی را حذف کنید");
        setPickGuests(true);
        return;
      }
      const key = `${norm(g.name)}::${g.mobile.replace(/[^\d]/g, "")}`;
      if (seenGuests.has(key)) {
        toast.error("مهمان تکراری — هر فرد فقط یک‌بار اضافه می‌شود");
        setPickGuests(true);
        return;
      }
      seenGuests.add(key);
    }

    // وضعیت قبلی شرکت‌کنندگان در حالت ویرایش — مبنای حفظ وضعیت هر عضو
    const prevStatus = new Map(
      (editing?.participants ?? []).map((p) => [p.personId, p.status] as const),
    );

    // پایهٔ مشترک — بدون owners و note:
    //   ویرایش: غیبت این دو فیلد یعنی سرور مقدار فعلی را حفظ کند (مدل کلاینت
    //   گرداننده‌ها/یادداشت محرمانه را ندارد و ارسال مقدار خالی آن‌ها را پاک می‌کرد)
    //   ثبت جدید: سرور سازنده را گرداننده می‌کند و note پیش‌فرض "" دارد
    const payload: Omit<Meeting, "owners" | "note"> = {
      id: editing?.id ?? newId("mtg"),
      title: title.trim(),
      dateKey,
      start,
      end,
      type: meetingType,
      missionId: missionId || undefined,
      term: isTeaching ? term : undefined,
      courseName: isTeaching ? courseName : undefined,
      location,
      locationAddress: locationAddress.trim() || null,
      locationNotes: locationNotes.trim() || null,
      agenda: agenda.trim() || null,
      mealEnabled,
      mealType: mealEnabled ? mealType : null,
      mealNotes: mealEnabled && mealNotes.trim() ? mealNotes.trim() : null,
      organizerUnitId: organizerUnitId || null,
      hostUnitId: hostUnitId || null,
      relatedUnitIds: relatedUnitIds.filter((id) => id && id !== organizerUnitId && id !== hostUnitId),
      guests: guests
        .filter((g) => g.name.trim())
        .map((g, gi) => ({
          // شناسهٔ نمایشی موقت — پس از پاسخ سرور با شناسهٔ واقعی جایگزین می‌شود
          id: `guest-local-${gi}-${Date.now()}`,
          name: g.name.trim(),
          position: g.position.trim() || null,
          org: g.org.trim() || null,
          mobile: g.mobile.trim() || null,
          role: g.role,
          contactId: g.contactId ?? null,
        })),
      // ثبت جدید = «در انتظار پاسخ» (عضو باید حضور را تایید کند)؛
      // ویرایش = حفظ وضعیت قبلی هر شرکت‌کننده
      participants: participants.map((pid) => ({
        personId: pid,
        status: prevStatus.get(pid) ?? "pending",
      })),
      createdAt: editing?.createdAt ?? Date.now(),
      ...(isRecurring ? { recurring: recurringConfig } : {}),
      ...(requiredParticipants.length > 0 ? { requiredParticipants } : {}),
    };

    if (editing) {
      updateMeeting(editing.id, payload);
      toast.success("رویداد به‌روزرسانی شد");
    } else {
      // رکورد خوش‌بینانهٔ کلاینت به owners/note نیاز دارد؛ پاسخ سرور جایگزینش می‌کند
      addMeeting({ ...payload, owners: [], note: "" });
      toast.success("رویداد ثبت شد");
      // استفادهٔ موفق از الگو — برای مرتب‌سازی فهرست الگوها بر اساس کاربرد واقعی
      if (sourceTemplateId) void touchMeetingTemplate(sourceTemplateId);
    }
    onDone();
  };

  const canSubmit = Boolean(title.trim()) && !timeError && conflicts.length === 0;
  const blockReason = !title.trim()
    ? "برای ثبت، عنوان رویداد را وارد کنید"
    : (timeError ?? (conflicts.length ? "این بازه با رویدادها موجود تداخل دارد" : null));

  return {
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
    setTopCategory,
    scope,
    setScope,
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
    editing,
    fromMeeting,
    selectedMission,
    conflicts,
    suggested,
    selectable,
    isTeaching,
    TimeIcon,
    timeError,
    dateShortcuts,
    recurringConfig,
    recurSummary,
    titleError,
    setTitleError,
    focusTitle,
    canSubmit,
    blockReason,
    applyCategory,
    applyScope,
    toggleRecurring,
    applySuggested,
    applyTemplate,
    handleSubmit,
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
    missions,
    refreshOrgUnits: () => {
      void (async () => {
        try {
          setUnits(await fetchOrgUnits());
        } catch {
          /* همگام‌سازی واحدها بحرانی نیست */
        }
      })();
    },
  };
}

export type WizardCtl = ReturnType<typeof useCreateMeeting>;

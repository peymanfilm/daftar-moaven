"use client";

// انواع عمومی هوک ثبت رویداد — جدایش از useCreateMeeting (فقط جابجایی کد)
import type {
  Meeting,
  MeetingTemplate,
  MeetingScope,
  MeetingType,
  MealType,
  Mission,
  ParticipantRole } from "@/lib/types";
import type { OrgUnit } from "@/lib/endpoints";
import type { TopCategory } from "./config";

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
  /** برگهٔ «افزودن از دفترچهٔ مخاطبین» — هم‌تراز با پیکر وب */
  pickContactsPeople: boolean;
  setPickContactsPeople: (v: boolean) => void;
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

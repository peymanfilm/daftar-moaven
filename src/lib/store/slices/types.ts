// تایپ‌های وضعیت store — تقسیم AppState به اسلایس‌ها (طرح تقسیم، ردیف ۲۰)
import type { StateCreator } from "zustand";
import type {
  Assignment,
  ExtRequest,
  Meeting,
  Mission,
  NewAssignmentInput,
  Notif,
  NotifKind,
  Person,
  Settings,
  TripStop,
} from "../../types";
import type { ServerUser } from "../../endpoints";

/** راه‌اندازی، نشست کاربر و همگام‌سازی کامل — دادهٔ people هم از همین مسیر می‌آید */
export interface SessionState {
  hydrated: boolean;
  /** فراخوانی اولیه (بازیابی نشست + بارگذاری داده) تمام شده؟ */
  booted: boolean;
  loggedIn: boolean;
  seedDay: string;
  /** کاربر جاری (شامل نقش برای کنترل دسترسی در UI) */
  me: ServerUser | null;
  people: Person[];
  /** فهرست مکان‌های رویدادها (از API) */
  locations: { id: string; name: string; kind: string }[];
  lastSyncAt: number;
  /** آخرین خطای همگام‌سازی (برای نمایش وضعیت اتصال) */
  syncError: string | null;
  /** در حال همگام‌سازی؟ */
  syncing: boolean;

  /** راه‌اندازی اولیه: بازیابی نشست و بارگذاری داده‌ها */
  seed: () => Promise<void>;
  /** ورود با نام کاربری و رمز عبور سازمانی */
  login: (input: { username: string; password: string }) => Promise<void>;
  /** نوسازی نشست و مجوزهای مؤثر از سرور — فاز ۳ */
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  /** همگام‌سازی کامل با سرور */
  refresh: (opts?: { silent?: boolean }) => Promise<void>;
}

export interface MeetingsSliceState {
  meetings: Meeting[];

  addMeeting: (m: Meeting) => Promise<void>;
  updateMeeting: (id: string, patch: Partial<Meeting>) => Promise<void>;
  cancelMeeting: (id: string, reason?: string) => Promise<void>;
  restoreMeeting: (id: string) => Promise<void>;
  /** حذف فیزیکی و دائمی — فقط دفتر؛ تأیید دوم با عنوان رویداد */
  deleteMeeting: (id: string, confirmTitle: string) => Promise<void>;
  /** ثبت «انجام شد» — جلسه برگزار و تمام شده است */
  markMeetingDone: (id: string) => Promise<void>;
  /** پاسخ کاربر جاری به دعوت رویداد (حاضر/عذرخواهی) */
  respondToMeeting: (
    meetingId: string,
    status: "accepted" | "pending" | "declined",
  ) => Promise<void>;
  setNote: (meetingId: string, note: string) => Promise<void>;
}

export interface MissionsSliceState {
  missions: Mission[];

  addMission: (input: Omit<Mission, "id" | "createdAt" | "closed">) => Promise<void>;
  updateMission: (id: string, patch: Partial<Mission>) => Promise<void>;
  removeMission: (id: string) => Promise<void>;
  addTripStop: (missionId: string, stop: Omit<TripStop, "id">) => Promise<void>;
  removeTripStop: (missionId: string, stopId: string) => Promise<void>;
  setAssignmentMission: (assignmentId: string, missionId: string | undefined) => Promise<void>;
}

export interface AssignmentsSliceState {
  assignments: Assignment[];

  addAssignment: (input: NewAssignmentInput) => Promise<void>;
  editAssignment: (id: string, input: NewAssignmentInput) => Promise<void>;
  /** رؤیت ابلاغیه توسط مخاطب/دبیرخانه — همگام‌سازی روی سرور با بازگشت */
  acknowledgeCircular: (id: string, personId: string, note?: string | null) => Promise<void>;
  /** بازگشت ابلاغیه به وضعیت «در انتظار رؤیت» — همگام‌سازی روی سرور با بازگشت */
  unacknowledgeCircular: (id: string, personId: string) => Promise<void>;
  updateAssignmentProgress: (id: string, progress: number, lastAction: string) => Promise<void>;
  requestExtension: (id: string, req: ExtRequest) => Promise<void>;
  resolveExtension: (id: string, approve: boolean) => Promise<void>;
  submitClosure: (id: string) => Promise<void>;
  resolveClosure: (id: string, approve: boolean, defectNote?: string) => Promise<void>;
  terminateAssignment: (id: string) => Promise<void>;
  reopenAssignment: (id: string) => Promise<void>;
  sendReminder: (id: string) => Promise<void>;
}

export interface NotificationsSliceState {
  notifs: Notif[];
  firedReminders: string[];

  /** افزودن اعلان گذرا در حافظه (یادآوری‌های محلی) — روی سرور ذخیره نمی‌شود */
  pushNotif: (input: { kind: NotifKind; title: string; body: string }) => void;
  markNotifRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markReminderFired: (key: string) => void;
}

export interface SettingsSliceState {
  settings: Settings;

  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  syncNow: () => void;
}

/** وضعیت کامل store — اجتماع اسلایس‌ها */
export type AppState = SessionState &
  MeetingsSliceState &
  MissionsSliceState &
  AssignmentsSliceState &
  NotificationsSliceState &
  SettingsSliceState;

/**
 * سازندهٔ اسلایس با موتور persist — امضای رسمی الگوی slices در zustand؛
 * هر اسلایس با set/get تایپ‌شده روی کل AppState کار می‌کند تا اکشن‌های
 * بین‌دامنه‌ای (مثل refresh و pushNotif) بدون تغییر بمانند.
 */
export type AppSliceCreator<T> = StateCreator<AppState, [["zustand/persist", unknown]], [], T>;

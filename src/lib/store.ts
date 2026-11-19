"use client";

// مخزن حالت کل اپلیکیشن (Zustand) — اکنون **سرور-محور**
//
// تغییر معماری نسبت به نسخهٔ قبلی:
//   • منبع حقیقت، دیتابیس سرور است؛ localStorage فقط برای «ورود» و کش سبک استفاده می‌شود.
//   • هر عملیات نوشتن (add/update/...) بلافاصله روی سرور انجام و سپس وضعیت همگام می‌شود.
//   • برای تجربهٔ روان، به‌روزرسانی خوش‌بینانه (optimistic) اعمال و در صورت خطا برگشت می‌خورد.
//   • نام توابع و شکل State حفظ شده تا کامپوننت‌ها بدون تغییر کار کنند.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { toast } from "sonner";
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
} from "./types";
import { dateToKey } from "./jalali";
import {
  cancelMeeting as apiCancelMeeting,
  completeMeeting as apiCompleteMeeting,
  createAssignment as apiCreateAssignment,
  createMeeting as apiCreateMeeting,
  createMission as apiCreateMission,
  deleteMission as apiDeleteMission,
  addTripStop as apiAddTripStop,
  removeTripStop as apiRemoveTripStop,
  fetchAssignments,
  fetchLocations,
  fetchMe,
  fetchMeetings,
  fetchMissions,
  fetchNotifs,
  fetchSettings,
  fetchUsers,
  linkAssignmentMission,
  loginWithCredentials,
  logoutSession,
  markAllNotifsRead,
  markNotifsRead,
  patchMeeting,
  patchMission,
  patchSettings,
  purgeMeeting,
  recordAssignmentProgress,
  updateAssignment,
  ackCircular,
  reopenAssignment as apiReopenAssignment,
  requestAssignmentExtension,
  resolveAssignmentClosure,
  resolveAssignmentExtension,
  respondToMeeting as apiRespondToMeeting,
  restoreMeeting,
  sendAssignmentReminder,
  submitAssignmentClosure,
  terminateAssignment as apiTerminateAssignment,
  toPerson,
  type ServerUser,
} from "./endpoints";
import { errorMessage } from "./api";

/** فاصلهٔ پیش‌فرض همگام‌سازی خودکار (millisecond) — ۲۰ ثانیه */
const POLL_MS = 20_000;

/** تنظیمات پیش‌فرض محلی — قبل از رسیدن پاسخ سرور استفاده می‌شود */
export const DEFAULT_SETTINGS: Settings = {
  workDays: [0, 1, 2, 3],
  workStart: 8 * 60,
  workEnd: 15 * 60,
  specialAlert: true,
  theme: "dark",
  autoSync: true,
  sysReminders: true,
  reminderLead: 10,
  morningDigest: true,
  digestMin: 8 * 60,
  autoSmsReminder: false,
  autoSmsReminderLead: 60,
  councilTitles: [],
};

export interface AppState {
  hydrated: boolean;
  /** فراخوانی اولیه (بازیابی نشست + بارگذاری داده) تمام شده؟ */
  booted: boolean;
  loggedIn: boolean;
  seedDay: string;
  /** کاربر جاری (شامل نقش برای کنترل دسترسی در UI) */
  me: ServerUser | null;
  people: Person[];
  meetings: Meeting[];
  assignments: Assignment[];
  missions: Mission[];
  notifs: Notif[];
  settings: Settings;
  /** فهرست مکان‌های رویدادها (از API) */
  locations: { id: string; name: string; kind: string }[];
  lastSyncAt: number;
  firedReminders: string[];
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

  // ---- رویدادها ----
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

  // ---- ماموریت‌ها ----
  addMission: (input: Omit<Mission, "id" | "createdAt" | "closed">) => Promise<void>;
  updateMission: (id: string, patch: Partial<Mission>) => Promise<void>;
  removeMission: (id: string) => Promise<void>;
  addTripStop: (missionId: string, stop: Omit<TripStop, "id">) => Promise<void>;
  removeTripStop: (missionId: string, stopId: string) => Promise<void>;
  setAssignmentMission: (assignmentId: string, missionId: string | undefined) => Promise<void>;

  // ---- تکالیف ----
  addAssignment: (input: NewAssignmentInput) => Promise<void>;
  updateAssignmentProgress: (id: string, progress: number, lastAction: string) => Promise<void>;
  /** ویرایش تکلیف — همگام‌سازی روی سرور با بازگشت به وضعیت خوش‌بینانهٔ محلی */
  editAssignment: (id: string, input: NewAssignmentInput) => Promise<void>;
  /** رؤیت ابلاغیه توسط مخاطب/دبیرخانه — همگام‌سازی روی سرور با بازگشت */
  acknowledgeCircular: (id: string, personId: string, note?: string | null) => Promise<void>;
  /** بازگشت ابلاغیه به وضعیت «در انتظار رؤیت» — همگام‌سازی روی سرور با بازگشت */
  unacknowledgeCircular: (id: string, personId: string) => Promise<void>;
  requestExtension: (id: string, req: ExtRequest) => Promise<void>;
  resolveExtension: (id: string, approve: boolean) => Promise<void>;
  submitClosure: (id: string) => Promise<void>;
  resolveClosure: (id: string, approve: boolean, defectNote?: string) => Promise<void>;
  terminateAssignment: (id: string) => Promise<void>;
  reopenAssignment: (id: string) => Promise<void>;
  sendReminder: (id: string) => Promise<void>;

  // ---- اعلان‌ها ----
  /** افزودن اعلان گذرا در حافظه (یادآوری‌های محلی) — روی سرور ذخیره نمی‌شود */
  pushNotif: (input: { kind: NotifKind; title: string; body: string }) => void;
  markNotifRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  markReminderFired: (key: string) => void;

  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  syncNow: () => void;
}

// ---------------------------------------------------------------------------
// کمکی‌ها
// ---------------------------------------------------------------------------

/** به‌روزرسانی یک عضو در آرایه بر اساس id */
function replaceById<T extends { id: string }>(list: T[], item: T): T[] {
  const index = list.findIndex((x) => x.id === item.id);
  if (index === -1) return [...list, item];
  return list.map((x) => (x.id === item.id ? item : x));
}

/** شناسهٔ موقت خوش‌بینانه — با پاسخ سرور جایگزین می‌شود */
let tempUid = 0;
function tempId(prefix: string): string {
  tempUid += 1;
  return `${prefix}-temp-${Date.now()}-${tempUid}`;
}

/** نمایش خطا و علامت‌گذاری وضعیت همگام‌سازی */
function reportError(error: unknown, set: (patch: Partial<AppState>) => void) {
  const message = errorMessage(error);
  set({ syncError: message, syncing: false });
  toast.error(message);
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      booted: false,
      loggedIn: false,
      seedDay: "",
      me: null,
      people: [],
      meetings: [],
      assignments: [],
      missions: [],
      notifs: [],
      settings: DEFAULT_SETTINGS,
      locations: [],
      lastSyncAt: 0,
      firedReminders: [],
      syncError: null,
      syncing: false,

      // -----------------------------------------------------------------
      // راه‌اندازی و احراز هویت
      // -----------------------------------------------------------------

      seed: async () => {
        try {
          const me = await fetchMe();
          if (!me) {
            set({ hydrated: true, booted: true, loggedIn: false, me: null });
            return;
          }
          set({ me, loggedIn: true });
          await get().refresh({ silent: true });
          set({ hydrated: true, booted: true });
        } catch (error) {
          // سرور در دسترس نیست: به حالت مهمان برگرد (بدون شکستن UI)
          set({ hydrated: true, booted: true, syncError: errorMessage(error) });
        }
      },

      login: async (input) => {
        const me = await loginWithCredentials(input);
        set({ me, loggedIn: true });
        await get().refresh({ silent: true });
        set({ hydrated: true, booted: true });
      },

      /** نوسازی نشست و مجوزها (فاز ۳) — پس از بازگشت به برنامه یا ۴۰۳؛ بدون نیاز به خروج/ورود */
      refreshSession: async () => {
        try {
          const me = await fetchMe();
          if (!me) {
            // نشست باطل شده — خروج امن محلی؛ دادهٔ کاربر قبلی باقی نمی‌ماند
            get().logout();
            return;
          }
          set({ me, loggedIn: true });
        } catch {
          /* خطای شبکه: وضعیت فعلی (بسته) حفظ می‌شود — هیچ مجوزی اضافه نمی‌شود */
        }
      },

      logout: async () => {
        const actorId = get().me?.id;
        if (actorId && typeof window !== "undefined") {
          try { sessionStorage.removeItem(`assignment-import-pending:${actorId}`); } catch {}
        }
        try {
          await logoutSession();
        } catch {
          /* حتی اگر سرور پاسخ نداد، حالت محلی پاک می‌شود */
        }
        set({
          loggedIn: false,
          me: null,
          meetings: [],
          assignments: [],
          missions: [],
          notifs: [],
          hydrated: true,
          booted: true,
          syncError: null,
        });
      },

      refresh: async (opts) => {
        if (!get().loggedIn) return;
        set({ syncing: true });
        try {
          const [meetings, assignments, missions, notifs, settings, users, locations] = await Promise.all([
            fetchMeetings(),
            fetchAssignments(),
            fetchMissions(),
            fetchNotifs(),
            fetchSettings(),
            fetchUsers(),
            fetchLocations(),
          ]);
          set({
            meetings,
            assignments,
            missions,
            notifs,
            settings,
            people: users.map(toPerson),
            locations,
            lastSyncAt: Date.now(),
            syncing: false,
            syncError: null,
          });
        } catch (error) {
          set({ syncing: false, syncError: errorMessage(error) });
          if (!opts?.silent) toast.error(errorMessage(error));
        }
      },

      // -----------------------------------------------------------------
      // رویدادها
      // -----------------------------------------------------------------

      addMeeting: async (m) => {
        const optimistic: Meeting = { ...m, id: m.id || tempId("mtg") };
        set((s) => ({ meetings: [...s.meetings, optimistic] }));
        try {
          const created = await apiCreateMeeting(m);
          set((s) => ({
            meetings: s.meetings.map((x) => (x.id === optimistic.id ? created : x)),
            lastSyncAt: Date.now(),
          }));
        } catch (error) {
          set((s) => ({ meetings: s.meetings.filter((x) => x.id !== optimistic.id) }));
          reportError(error, set);
        }
      },

      updateMeeting: async (id, patch) => {
        const before = get().meetings.find((m) => m.id === id);
        set((s) => ({
          meetings: s.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        }));
        try {
          const updated = await patchMeeting(id, patch);
          set((s) => ({ meetings: replaceById(s.meetings, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          if (before) set((s) => ({ meetings: replaceById(s.meetings, before) }));
          reportError(error, set);
        }
      },

      cancelMeeting: async (id, reason) => {
        const before = get().meetings;
        // لغو نرم — رکورد با وضعیت لغوشده حفظ می‌شود؛ در UI رویدادٔ لغوشده از فهرست کنار می‌رود
        set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) }));
        try {
          await apiCancelMeeting(id, reason);
          set({ lastSyncAt: Date.now() });
        } catch (error) {
          set({ meetings: before });
          reportError(error, set);
        }
      },

      deleteMeeting: async (id, confirmTitle) => {
        const before = get().meetings;
        set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) }));
        try {
          await purgeMeeting(id, confirmTitle);
          set({ lastSyncAt: Date.now() });
          toast.success("رویداد برای همیشه حذف شد");
        } catch (error) {
          set({ meetings: before });
          reportError(error, set);
        }
      },

      restoreMeeting: async (id) => {
        try {
          const restored = await restoreMeeting(id);
          set((s) => ({ meetings: replaceById(s.meetings, restored), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      markMeetingDone: async (id) => {
        try {
          const updated = await apiCompleteMeeting(id);
          set((s) => ({ meetings: replaceById(s.meetings, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      respondToMeeting: async (meetingId, status) => {
        try {
          const updated = await apiRespondToMeeting(meetingId, status);
          set((s) => ({ meetings: replaceById(s.meetings, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      setNote: async (meetingId, note) => {
        // یادداشت از طریق PATCH رویداد ذخیره می‌شود (خوش‌بینانه، بدون toast خطا در هر تایپ)
        set((s) => ({
          meetings: s.meetings.map((m) => (m.id === meetingId ? { ...m, note } : m)),
        }));
        try {
          await patchMeeting(meetingId, { note });
          set({ lastSyncAt: Date.now() });
        } catch (error) {
          set({ syncError: errorMessage(error) });
        }
      },

      // -----------------------------------------------------------------
      // ماموریت‌ها
      // -----------------------------------------------------------------

      addMission: async (input) => {
        try {
          const created = await apiCreateMission(input);
          set((s) => ({ missions: [created, ...s.missions], lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      updateMission: async (id, patch) => {
        const before = get().missions.find((m) => m.id === id);
        set((s) => ({ missions: s.missions.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
        try {
          const updated = await patchMission(id, patch);
          set((s) => ({ missions: replaceById(s.missions, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          if (before) set((s) => ({ missions: replaceById(s.missions, before) }));
          reportError(error, set);
        }
      },

      removeMission: async (id) => {
        const before = get();
        // سرور پیوند رویدادها/تکالیف را باز می‌کند (SetNull)
        set((s) => ({
          missions: s.missions.filter((m) => m.id !== id),
          meetings: s.meetings.map((m) =>
            m.missionId === id ? { ...m, missionId: undefined } : m,
          ),
           assignments: s.assignments.map((a) =>
             a.missionId === id ? { ...a, missionId: undefined } : a,
           ),
         }));
         try {
           await apiDeleteMission(id);
           set({ lastSyncAt: Date.now() });
         } catch (error) {
           set({ missions: before.missions, meetings: before.meetings, assignments: before.assignments });
           reportError(error, set);
         }
       },

       // ---------------- حالت سفر: برنامه ساعتی سفر ----------------

       addTripStop: async (missionId, stop) => {
         const st = get().missions.find((m) => m.id === missionId);
         const item: TripStop = { ...stop, id: `ts-temp-${Date.now()}` };
         set((s) => ({
           missions: s.missions.map((m) =>
             m.id === missionId
               ? { ...m, stops: [...(m.stops ?? []), item] }
               : m,
           ),
         }));
         try {
           await apiAddTripStop(missionId, stop);
           await get().refresh({ silent: true });
         } catch (error) {
           set((s) => ({
             missions: s.missions.map((m) =>
               m.id === missionId
                 ? { ...m, stops: (m.stops ?? []).filter((x) => x.id !== item.id) }
                 : m,
             ),
           }));
           reportError(error, set);
         }
         if (st) {
           get().pushNotif({
             kind: "info",
             title: "برنامه سفر به‌روزرسانی شد",
             body: `${item.title} در برنامه سفر «${st.title ?? "سفر"}» ثبت شد.`,
           });
         }
       },

       removeTripStop: async (missionId, stopId) => {
         const before = get();
         set((s) => ({
           missions: s.missions.map((m) =>
             m.id === missionId
               ? { ...m, stops: (m.stops ?? []).filter((x) => x.id !== stopId) }
               : m,
           ),
         }));
         try {
           await apiRemoveTripStop(missionId, stopId);
           set({ lastSyncAt: Date.now() });
         } catch (error) {
           set({ missions: before.missions });
           reportError(error, set);
         }
       },

      setAssignmentMission: async (assignmentId, missionId) => {
        try {
          const updated = await linkAssignmentMission(assignmentId, missionId ?? null);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      // -----------------------------------------------------------------
      // تکالیف
      // -----------------------------------------------------------------

      addAssignment: async (input) => {
        try {
          const created = await apiCreateAssignment(input);
          // سرور هنوز اطلاعات اختصاصی ابلاغیه/دستور شفاهی را ذخیره نمی‌کند؛
          // روی پاسخ برگشتی برمی‌گردانیم تا صفحات اختصاصی همان رویداد ببینند.
          const merged: Assignment = {
            ...created,
            ...(input.circular ? { circular: input.circular } : {}),
            ...(input.verbal ? { verbal: input.verbal } : {}),
          };
          set((s) => ({ assignments: [merged, ...s.assignments], lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      editAssignment: async (id, input) => {
        // به‌روزرسانی خوش‌بینانهٔ محلی + تلاش برای همگام‌سازی روی سرور
        const patch = {
          docType: input.docType,
          letterNo: input.letterNo,
          regDateKey: input.regDateKey,
          title: input.title,
          // مجریان چندگانه — mainDgId همچنان «مجری نخست» برای سازگاری ردیف‌ها
          mainDgId: input.mainDgIds[0] ?? "",
          mainDgIds: input.mainDgIds,
          ccDgIds: input.ccDgIds,
          importance: input.importance,
          deadlineDateKey: input.deadlineDateKey,
          deadlineMin: input.deadlineMin,
          expectedAction: input.expectedAction,
          ...(input.followUpDateKey ? { followUpDateKey: input.followUpDateKey, followUpLabel: input.followUpLabel } : {}),
          ...(input.docContext ? { docContext: input.docContext } : {}),
          ...(input.orderMin !== undefined ? { orderMin: input.orderMin } : {}),
          ...(input.corr ? { corr: input.corr } : {}),
          ...(input.council ? { council: input.council } : {}),
          ...(input.circular ? { circular: input.circular } : {}),
          ...(input.verbal ? { verbal: input.verbal } : {}),
          updatedAt: Date.now(),
        };
        set((s) => ({
          assignments: s.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        }));
        try {
          const updated = await updateAssignment(id, input);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          // اگر سرور هنوز endpoint نداشت، حذف نکنیم؛ خوش‌بینانه محلی می‌ماند
          reportError(error, set);

        }
      },

      acknowledgeCircular: async (id, personId, note) => {
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id && a.circular
              ? {
                  ...a,
                  circular: {
                    ...a.circular,
                    recipients: a.circular.recipients.map((r) =>
                      r.personId === personId
                        ? { ...r, ackStatus: "acknowledged" as const, acknowledgedAt: Date.now(), ackNote: note ?? r.ackNote }
                        : r,
                    ),
                  },
                }
              : a,
          ),
        }));
        try {
          const updated = await ackCircular(id, { personId, ackStatus: "acknowledged", note: note ?? null });
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      unacknowledgeCircular: async (id, personId) => {
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id && a.circular
              ? {
                  ...a,
                  circular: {
                    ...a.circular,
                    recipients: a.circular.recipients.map((r) =>
                      r.personId === personId
                        ? { ...r, ackStatus: "not_acknowledged" as const, acknowledgedAt: undefined, ackNote: undefined }
                        : r,
                    ),
                  },
                }
              : a,
          ),
        }));
        try {
          const updated = await ackCircular(id, { personId, ackStatus: "not_acknowledged", note: null });
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      updateAssignmentProgress: async (id, progress, lastAction) => {
        const before = get().assignments.find((a) => a.id === id);
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  progress,
                  lastAction,
                  updatedAt: Date.now(),
                  status: progress >= 100 ? "awaiting_closure" : a.status,
                }
              : a,
          ),
        }));
        try {
          const updated = await recordAssignmentProgress(id, progress, lastAction);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          if (before) set((s) => ({ assignments: replaceById(s.assignments, before) }));
          reportError(error, set);
        }
      },

      requestExtension: async (id, req) => {
        try {
          const updated = await requestAssignmentExtension(id, req);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      resolveExtension: async (id, approve) => {
        try {
          const updated = await resolveAssignmentExtension(id, approve);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
          toast.success(approve ? "تمدید تایید شد" : "درخواست تمدید رد شد");
        } catch (error) {
          reportError(error, set);
        }
      },

      submitClosure: async (id) => {
        try {
          const updated = await submitAssignmentClosure(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      resolveClosure: async (id, approve, defectNote) => {
        try {
          const updated = await resolveAssignmentClosure(id, approve, defectNote);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
          toast.success(approve ? "تکلیف بایگانی شد" : "اختتام رد شد و نقص ثبت گردید");
        } catch (error) {
          reportError(error, set);
        }
      },

      terminateAssignment: async (id) => {
        try {
          const updated = await apiTerminateAssignment(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      reopenAssignment: async (id) => {
        try {
          const updated = await apiReopenAssignment(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      sendReminder: async (id) => {
        try {
          const updated = await sendAssignmentReminder(id);
          set((s) => ({ assignments: replaceById(s.assignments, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      // -----------------------------------------------------------------
      // اعلان‌ها
      // -----------------------------------------------------------------

      pushNotif: ({ kind, title, body }) =>
        set((s) => ({
          notifs: [
            { id: tempId("ntf"), kind, title, body, at: Date.now(), read: false },
            ...s.notifs,
          ],
        })),

      markNotifRead: async (id) => {
        set((s) => ({ notifs: s.notifs.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
        try {
          await markNotifsRead([id]);
        } catch {
          /* وضعیت خوانده‌شدن بحرانی نیست؛ در همگام‌سازی بعدی اصلاح می‌شود */
        }
      },

      markAllRead: async () => {
        const before = get().notifs;
        set((s) => ({ notifs: s.notifs.map((n) => ({ ...n, read: true })) }));
        try {
          await markAllNotifsRead();
        } catch (error) {
          set({ notifs: before });
          reportError(error, set);
        }
      },

      markReminderFired: (key) =>
        set((s) => ({ firedReminders: [...s.firedReminders.slice(-40), key] })),

      // -----------------------------------------------------------------
      // تنظیمات
      // -----------------------------------------------------------------

      updateSettings: async (patch) => {
        const before = get().settings;
        set((s) => ({ settings: { ...s.settings, ...patch } }));
        try {
          const updated = await patchSettings(patch);
          set({ settings: updated, lastSyncAt: Date.now() });
        } catch (error) {
          set({ settings: before });
          reportError(error, set);
        }
      },

      syncNow: () => {
        set({ lastSyncAt: Date.now() });
        void get().refresh();
      },
    }),
    {
      name: "exec-time-manager",
      storage: createJSONStorage(() => localStorage),
      // فقط داده‌های سبک و ترجیحات محلی ذخیره می‌شوند؛ دادهٔ اصلی از سرور می‌آید
      partialize: (s) => ({
        seedDay: s.seedDay,
        settings: s.settings,
        firedReminders: s.firedReminders,
        triggerLastSyncAt: s.lastSyncAt,
      }),
      skipHydration: true,
      // فقط هیدریشن؛ بارگذاری داده در AppShell با فراخوانی seed() انجام می‌شود
    },
  ),
);

// ---------------------------------------------------------------------------
// ابزارهای جانبی سازگار با امپورت‌های قبلی
// ---------------------------------------------------------------------------

/** شناسهٔ یکتای محلی — برای ایجاد خوش‌بینانه تا پاسخ سرور */
export function newId(prefix: string): string {
  return tempId(prefix);
}

/** نام نمایشی یک کاربر بر اساس شناسه */
export function busyLabel(pid: string): string {
  const person = useApp.getState().people.find((p) => p.id === pid);
  return person?.name ?? pid;
}

/** کاربر بر اساس شناسه (خواندن لحظه‌ای از وضعیت) — جانشین `personById` قدیمی */
export function personOf(pid: string): Person {
  const { people } = useApp.getState();
  return (
    people.find((p) => p.id === pid) ?? {
      id: pid,
      name: pid,
      role: "",
      color: "#64748b",
      kind: "expert",
    }
  );
}

/** فهرست مدیران کل و رئیس — به‌صورت واکنشی از وضعیت خوانده می‌شود */
export function directorsOf(people: Person[]): Person[] {
  return people.filter((p) => p.kind === "director" || p.kind === "boss");
}

/** آیا نقش جاری اجازهٔ اقدام مدیریتی (رئیس یا مسئول دفتر) دارد؟ */
export function isAdminRole(me: ServerUser | null): boolean {
  return me?.userRole === "boss" || me?.userRole === "secretary";
}

/** تاریخ امروز به شکل dateKey — کمکی مشترک */
export function todayKey(): string {
  return dateToKey(new Date());
}

export { POLL_MS };

// ------------------- منطق تداخل و وقت آزاد (بدون تغییر) -------------------
export { conflictsFor, findCommonFreeSlot } from "./scheduling";
export type { ConflictInfo } from "./scheduling";

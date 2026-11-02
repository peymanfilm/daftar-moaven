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
  recordAssignmentProgress,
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
  /** فهرست مکان‌های جلسات (از API) */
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
  logout: () => Promise<void>;
  /** همگام‌سازی کامل با سرور */
  refresh: (opts?: { silent?: boolean }) => Promise<void>;

  // ---- جلسات ----
  addMeeting: (m: Meeting) => Promise<void>;
  updateMeeting: (id: string, patch: Partial<Meeting>) => Promise<void>;
  cancelMeeting: (id: string, reason?: string) => Promise<void>;
  restoreMeeting: (id: string) => Promise<void>;
  /** پاسخ کاربر جاری به دعوت جلسه (حاضر/عذرخواهی) */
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
  requestExtension: (id: string, req: ExtRequest) => Promise<void>;
  resolveExtension: (id: string, approve: boolean) => Promise<void>;
  submitClosure: (id: string) => Promise<void>;
  resolveClosure: (id: string, approve: boolean, defectNote?: string) => Promise<void>;
  terminateAssignment: (id: string) => Promise<void>;
  reopenAssignment: (id: string) => Promise<void>;
  sendReminder: (id: string) => Promise<void>;

<<<<<<< HEAD
  // ---- اعلان‌ها ----
  /** افزودن اعلان گذرا در حافظه (یادآوری‌های محلی) — روی سرور ذخیره نمی‌شود */
  pushNotif: (input: { kind: NotifKind; title: string; body: string }) => void;
  markNotifRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
=======
  // ---- تکالیف و مصوبات (مدیریت پیگیری دستورات) ----
  addAssignment: (input: NewAssignmentInput) => void;
  updateAssignment: (id: string, patch: Partial<Pick<Assignment, "title" | "letterNo" | "regDateKey" | "mainDgId" | "ccDgIds" | "importance" | "deadlineDateKey" | "deadlineMin" | "expectedAction" | "corr" | "council" | "circular" | "verbal">>) => void;
  setCorrReply: (id: string, reply: { replyDateKey: string; replyNote: string }) => void;
  updateAssignmentProgress: (id: string, progress: number, lastAction: string) => void;
  requestExtension: (id: string, req: ExtRequest) => void;
  resolveExtension: (id: string, approve: boolean) => void;
  submitClosure: (id: string) => void;
  resolveClosure: (id: string, approve: boolean, defectNote?: string) => void;
  terminateAssignment: (id: string) => void;
  reopenAssignment: (id: string) => void;
  sendReminder: (id: string) => void;

  // ---- زیرساخت مشترک تکالیف (مرحله ۴): تاریخچهٔ اقدامات و پیوست/مستندات ----
  addAssignmentEvent: (id: string, text: string, kind?: AssignmentEvent["kind"]) => void;
  addAssignmentAttachment: (id: string, att: Omit<AssignmentAttachment, "id" | "createdAt">) => void;
  removeAssignmentAttachment: (id: string, attId: string) => void;
  toggleCouncilStep: (id: string, stepId: string) => void; // مصوبات (مرحله ۶): تغییر وضعیت مرحله + هماهنگی پیشرفت

  // ابلاغیه‌ها (مرحله ۷): ثبت رؤیت/رد توسط مخاطب + هماهنگی پیشرفت و وضعیت کلی
  acknowledgeCircular: (id: string, personId: string, note?: string) => void;
  declineCircular: (id: string, personId: string, note?: string) => void;

  pushNotif: (n: Omit<Notif, "id" | "at" | "read">) => void;
  markNotifRead: (id: string) => void;
  markAllRead: () => void;
  clearRead: () => void;
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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

      logout: async () => {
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
      // جلسات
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
        // حذف نرم در دیتابیس است؛ در UI جلسهٔ لغوشده از فهرست کنار می‌رود
        set((s) => ({ meetings: s.meetings.filter((m) => m.id !== id) }));
        try {
          await apiCancelMeeting(id, reason);
          set({ lastSyncAt: Date.now() });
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

      respondToMeeting: async (meetingId, status) => {
        try {
          const updated = await apiRespondToMeeting(meetingId, status);
          set((s) => ({ meetings: replaceById(s.meetings, updated), lastSyncAt: Date.now() }));
        } catch (error) {
          reportError(error, set);
        }
      },

      setNote: async (meetingId, note) => {
        // یادداشت از طریق PATCH جلسه ذخیره می‌شود (خوش‌بینانه، بدون toast خطا در هر تایپ)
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
        // سرور پیوند جلسات/تکالیف را باز می‌کند (SetNull)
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
          set((s) => ({ assignments: [created, ...s.assignments], lastSyncAt: Date.now() }));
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

<<<<<<< HEAD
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
=======
      // ابلاغیه‌ها (مرحله ۷): ثبت رؤیت/رد توسط مخاطب — فقط برای مخاطب شناسایی‌شده در سامانه
      acknowledgeCircular: (id, personId, note) =>
        set((s) => ({
          assignments: s.assignments.map((a) => {
            if (a.id !== id || a.docType !== "circular" || !a.circular) return a;
            const r = a.circular.recipients.find((x) => x.personId === personId);
            if (!r || r.ackStatus !== "not_acknowledged") return a;
            return {
              ...a,
              circular: {
                ...a.circular,
                recipients: a.circular.recipients.map((x) =>
                  x.personId === personId
                    ? { ...x, ackStatus: "acknowledged" as const, acknowledgedAt: Date.now(), ackNote: note ?? x.ackNote ?? "" }
                    : x,
                ),
              },
              ...withEvent(a, `مخاطب «${busyLabel(personId)}» پیام را رؤیت کرد — درخواست اقدام ثبت شد`, "progress"),
            };
          }),
          lastSyncAt: Date.now(),
        })),

      declineCircular: (id, personId, note) =>
        set((s) => ({
          assignments: s.assignments.map((a) => {
            if (a.id !== id || a.docType !== "circular" || !a.circular) return a;
            const r = a.circular.recipients.find((x) => x.personId === personId);
            if (!r || r.ackStatus !== "not_acknowledged") return a;
            return {
              ...a,
              circular: {
                ...a.circular,
                recipients: a.circular.recipients.map((x) =>
                  x.personId === personId
                    ? { ...x, ackStatus: "declined" as const, acknowledgedAt: Date.now(), ackNote: note ?? x.ackNote ?? "" }
                    : x,
                ),
              },
              ...withEvent(a, `مخاطب «${busyLabel(personId)}» درخواست اقدام را رد کرد — لازم‌الاجرا برای واحدهای دیگر`, "progress"),
            };
          }),
          lastSyncAt: Date.now(),
        })),

      pushNotif: (n) =>
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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

<<<<<<< HEAD
/** شناسهٔ یکتای محلی — برای ایجاد خوش‌بینانه تا پاسخ سرور */
export function newId(prefix: string): string {
  return tempId(prefix);
=======
/** ۱۲ تکلیف واقع‌گرایانه: ۵ فعال / ۲ در انتظار تمدید / ۲ در انتظار اختتام / ۳ بایگانی */
function seedAssignments(): Assignment[] {
  const today = dateToKey(new Date());
  const now = Date.now();
  const d = (n: number) => addDaysKey(today, n);
  const h = (n: number) => now - n * 86400000;

  const base = {
    ccDgIds: [] as string[],
    remindersSent: 0,
    expectedAction: "",
  };
  const list: Assignment[] = [
    // ---- فعال (۵) ----
    {
      ...base,
      id: "as1",
      title: "بررسی فرآیند ارتقای رتبه کارکنان",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۵۲",
      regDateKey: d(-6),
      mainDgId: "dg",
      importance: "normal",
      deadlineDateKey: d(10),
      deadlineMin: 14 * 60,
      expectedAction: "بازنگری ضوابط ارتقای رتبه و ارائه گزارش پیشنهادی به معاونت حداکثر ظرف ده روز کاری.",
      progress: 20,
      lastAction: "ارسال فرم خوداظهاری به واحدهای تابعه",
      status: "active",
      createdAt: h(6),
      updatedAt: h(1),
    },
    {
      ...base,
      id: "as2",
      title: "گزارش نهایی بودجه ۱۴۰۴",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۶۱",
      regDateKey: d(-12),
      mainDgId: "maryam",
      importance: "urgent",
      deadlineDateKey: d(1), // فردا موعد است
      deadlineMin: 10 * 60,
      expectedAction: "تطبیق ردیف اعتبارات پیشنهادی با سند بودجه و ارسال نسخه نهایی برای جلسه هیئت‌مدیره.",
      progress: 40,
      lastAction: "تطبیق ردیف اعتبارات با سازمان برنامه",
      status: "active",
      remindersSent: 1,
      createdAt: h(12),
      updatedAt: h(0.5),
    },
    {
      ...base,
      id: "as3",
      title: "آیین‌نامه پیشنهادی استخدامی",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۳۳",
      regDateKey: d(-18),
      mainDgId: "dg",
      importance: "normal",
      deadlineDateKey: d(14),
      deadlineMin: 12 * 60,
      expectedAction: "نهایی‌سازی متن آیین‌نامه پس از اعمال اظهارنظر واحد حقوقی و ارسال به دبیرخانه.",
      progress: 60,
      lastAction: "اعمال اظهارنظر حقوقی در متن آیین‌نامه",
      status: "active",
      createdAt: h(18),
      updatedAt: h(2),
    },
    {
      ...base,
      id: "as4",
      title: "پیگیری مصوبات شورای فناوری",
      docType: "council",
      letterNo: "مصوبه ۱۲/شورا",
      regDateKey: d(-21),
      mainDgId: "ali",
      ccDgIds: ["hossein", "fateme"],
      importance: "critical",
      deadlineDateKey: d(-2), // دو روز تاخیر — آنی و حائز اهمیت
      deadlineMin: 14 * 60,
      expectedAction: "اجرایی‌سازی سه مصوبه شورا و اعلام درصد پیشرفت هر محور به‌صورت هفتگی.",
      progress: 80,
      lastAction: "دریافت گزارش پیشرفت از پارک فناوری",
      status: "active",
      remindersSent: 2,
      createdAt: h(21),
      updatedAt: h(0.2),
    },
    {
      ...base,
      id: "as5",
      title: "تدارکات جشنواره نوآوری و شکوفایی",
      docType: "verbal",
      letterNo: "—",
      regDateKey: d(-3),
      mainDgId: "fateme",
      ccDgIds: ["ali"],
      importance: "normal",
      deadlineDateKey: d(5),
      deadlineMin: 15 * 60,
      expectedAction: "هماهنگی غرفه معاونت، فهرست نمایشگاه‌های فناورانه و تدارک پذیرایی هیئت‌های دعوت‌شده.",
      progress: 90,
      lastAction: "توزیع دستورالعمل اجرایی بین کمیته‌ها",
      status: "active",
      createdAt: h(3),
      updatedAt: h(0.8),
    },
    // ---- در انتظار تمدید (۲) ----
    {
      ...base,
      id: "as6",
      title: "سامانه یکپارچه مکاتبات اداری",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۷۹",
      regDateKey: d(-15),
      mainDgId: "hossein",
      importance: "normal",
      deadlineDateKey: d(4),
      deadlineMin: 12 * 60,
      expectedAction: "ارائه طرح فنی یکپارچه‌سازی سامانه‌های مکاتبات با درگاه ملی خدمات دولت هوشمند.",
      progress: 50,
      lastAction: "تکمیل استعلام‌های فنی از سه اداره کل",
      status: "awaiting_ext",
      extRequest: {
        newDateKey: d(11),
        newMin: 12 * 60,
        reason: "حجم بالای استعلامات سازمانی",
        requestedAt: h(2),
      },
      createdAt: h(15),
      updatedAt: h(2),
    },
    {
      ...base,
      id: "as7",
      title: "گزارش جامع حسابرسی مالی سالانه",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۵۸",
      regDateKey: d(-25),
      mainDgId: "maryam",
      ccDgIds: ["dg"],
      importance: "urgent",
      deadlineDateKey: d(2),
      deadlineMin: 9 * 60 + 30,
      expectedAction: "تطبیق صورت‌های مالی با حسابرس مستقل و مستندسازی پاسخ به یافته‌های کنترلی.",
      progress: 70,
      lastAction: "ارسال مستندات به حسابرس مستقل",
      status: "awaiting_ext",
      extRequest: {
        newDateKey: d(9),
        newMin: 9 * 60 + 30,
        reason: "همزمانی با ممیزی داخلی",
        requestedAt: h(1),
      },
      remindersSent: 1,
      createdAt: h(25),
      updatedAt: h(1),
    },
    // ---- در انتظار اختتام (۲) ----
    {
      ...base,
      id: "as8",
      title: "پیوست فرهنگی سفرهای استانی",
      docType: "verbal",
      letterNo: "—",
      regDateKey: d(-9),
      mainDgId: "fateme",
      importance: "normal",
      deadlineDateKey: d(3),
      deadlineMin: 13 * 60,
      expectedAction: "تهیه پیوست فرهنگی و اجتماعی سفرهای استانی سال جاری برای ارائه به هیئت وزیران.",
      progress: 100,
      lastAction: "ارسال گزارش پایانی به دبیرخانه معاونت",
      status: "awaiting_closure",
      createdAt: h(9),
      updatedAt: h(0.4),
    },
    {
      ...base,
      id: "as9",
      title: "طرح هوشمندسازی انبار اموال",
      docType: "council",
      letterNo: "مصوبه ۰۹/شورا",
      regDateKey: d(-16),
      mainDgId: "ali",
      ccDgIds: ["hossein"],
      importance: "normal",
      deadlineDateKey: d(1),
      deadlineMin: 11 * 60,
      expectedAction: "تحویل سامانه ردیابی هوشمند اموال به بهره‌برداری و آموزش کاربران شاهد.",
      progress: 100,
      lastAction: "تحویل سامانه به بهره‌برداری",
      status: "awaiting_closure",
      createdAt: h(16),
      updatedAt: h(0.3),
    },
    // ---- بایگانی (۳) ----
    {
      ...base,
      id: "as10",
      title: "بازنگری چارت سازمانی معاونت",
      docType: "note",
      letterNo: "۱۴۰۴/۰۳۸۷",
      regDateKey: d(-30),
      mainDgId: "dg",
      ccDgIds: ["maryam"],
      importance: "normal",
      deadlineDateKey: d(-10),
      deadlineMin: 14 * 60,
      expectedAction: "بازنگری ساختار واحدها و ارائه چارت پیشنهادی برای تصویب معاونت.",
      progress: 100,
      lastAction: "ابلاغ چارت جدید به واحدها",
      status: "archived",
      closedDateKey: d(-7), // سه روز تاخیر
      finalApprover: "office",
      delayDays: 3,
      createdAt: h(30),
      updatedAt: h(7),
    },
    {
      ...base,
      id: "as11",
      title: "گزارش تحلیلی نیروی انسانی سالانه",
      docType: "note",
      letterNo: "۱۴۰۴/۰۴۰۱",
      regDateKey: d(-28),
      mainDgId: "maryam",
      importance: "normal",
      deadlineDateKey: d(-8),
      deadlineMin: 10 * 60,
      expectedAction: "تحلیل ترکیب نیروی انسانی، ریزش و جایگزینی و ارائه گزارش به هیئت ارزیابی.",
      progress: 100,
      lastAction: "ارائه گزارش به هیئت ارزیابی",
      status: "archived",
      closedDateKey: d(-11), // سه روز زودتر — تعجیل
      finalApprover: "deputy",
      delayDays: -3,
      createdAt: h(28),
      updatedAt: h(11),
    },
    {
      ...base,
      id: "as12",
      title: "مصوبه سفرهای خارجی هیئت‌های تجاری",
      docType: "council",
      letterNo: "مصوبه ۱۴/شورا",
      regDateKey: d(-26),
      mainDgId: "fateme",
      ccDgIds: ["ali"],
      importance: "urgent",
      deadlineDateKey: d(-5),
      deadlineMin: 13 * 60,
      expectedAction: "صدور بخشنامه هماهنگی سفرهای خارجی مطابق مصوبه کمیسیون اقتصاد.",
      progress: 100,
      lastAction: "صدور بخشنامه هماهنگی سفرها",
      status: "archived",
      closedDateKey: d(-5), // دقیقاً در موعد
      finalApprover: "deputy",
      delayDays: 0,
      remindersSent: 1,
      createdAt: h(26),
      updatedAt: h(5),
    },
    // ---- ابلاغیه‌ها (مرحله ۷) ----
    {
      ...base,
      id: "as13",
      title: "ابلاغیه اجرای پروتکل اشتراک‌گذاری فایل",
      docType: "circular",
      letterNo: "۱۴۰۵/۰۱/۱۰",
      regDateKey: d(-4),
      mainDgId: "dg",
      ccDgIds: ["ali", "maryam", "hossein", "fateme"],
      importance: "normal",
      deadlineDateKey: d(10),
      deadlineMin: 14 * 60,
      expectedAction: "اجرا و گزارش دادن پروتکل جدید اشتراک‌گذاری فایل در سازمان.",
      progress: 40, // ۲ از ۵ مخاطب رؤیت کرده‌اند
      lastAction: "ارسال ابلاغیه به مخاطبان",
      status: "active",
      createdAt: h(4),
      updatedAt: h(1),
      remindersSent: 1,
      circular: {
        description: "با توجه به تغییرات در سیستم پرداخت، آیین‌نامه کارن،سیو و پذیرایی به‌روز شد: کارت‌های ش grateful و گسترده فعال می‌شوند از ۱۰ دی; آیتم‌های پذیرایی جدید به فهرست thêm gust; آموزش کاربران در ایمیل",
        publishDateKey: d(-10),
        source: "اداره کارن، تولید و پذیرایی",
        recipients: [
          { personId: "fateme", ackStatus: "acknowledged", acknowledgedAt: h(0.5), ackNote: "تمرکز به تغییرات جدید" },
          { personId: "sara", ackStatus: "acknowledged", acknowledgedAt: h(2), ackNote: "بررسی و پیاده‌سازی" },
        ],
        result: "آیین‌نامه اجرا شد و آموزش کاربران انجام شد",
        completionDateKey: d(-1),
      },
    },
    {
      ...base,
      id: "as14",
      title: "ابلاغیه اصلاحات ساعات اداری به‌موجب تدوین جدید",
      docType: "circular",
      letterNo: "۱۴۰۵/۰۲/۴",
      regDateKey: d(-2),
      mainDgId: "dg",
      ccDgIds: ["ali", "reza", "narges", "hossein", "sara", "fateme"],
      importance: "urgent",
      deadlineDateKey: d(3),
      deadlineMin: 15 * 60,
      expectedAction: "شرکت در جلسه تelas ملاک‌های جدید",
      progress: 15, // ۱ از ۶ مخاطب رؤیت کرده
      lastAction: "ارسال ابلاغیه",
      status: "active",
      createdAt: h(2),
      updatedAt: h(0.2),
      remindersSent: 0,
      circular: {
        description: "تغییر ساعات اداری: اداره‌های کل منابع انسانی فعال‌سازی می‌شوند از ۱۷ میزان آزاد فوری",
        publishDateKey: d(-2),
        source: "اداره کل منابع انسانی",
        recipients: [
          { personId: "ali", ackStatus: "not_acknowledged" },
          { personId: "reza", ackStatus: "not_acknowledged" },
          { personId: "narges", ackStatus: "not_acknowledged" },
          { personId: "hossein", ackStatus: "not_acknowledged" },
          { personId: "sara", ackStatus: "not_acknowledged" },
          { personId: "fateme", ackStatus: "not_acknowledged" },
        ],
        result: undefined,
      },
    },
    {
      ...base,
      id: "as15",
      title: "ابلاغیه هشدار ایمنی به کسب‌وکارهای ناهماهور در ظرف",
      docType: "circular",
      letterNo: "۱۴۰۵/۰۱/۱۶",
      regDateKey: d(-3),
      mainDgId: "dg",
      ccDgIds: ["maryam", "dave", "sara"],
      importance: "urgent",
      deadlineDateKey: d(-1),
      deadlineMin: 13 * 60,
      expectedAction: "اجرا و گزارش فوری به مدیرکل",
      progress: 66, // ۲ از ۳ مخاطب رؤیت کرده
      lastAction: "ابلاغیه ارسال شد",
      status: "active",
      createdAt: h(3),
      updatedAt: h(0.3),
      remindersSent: 2,
      circular: {
        description: "هشدار ایمنی به 겸임교수های ناهماهور: خط فرعی سیستم سوخت ابری فرودگاه ایران در ۱۲ دی گزارش نشده است. مکث فرود هواپیماهای lighter در ۱۲ دی تحت وضعیت اضطراری مركز ایمنی",
        publishDateKey: d(-8),
        source: "اداره ایمنی هواپیما — مرکز ایمنی",
        recipients: [
          { personId: "maryam", ackStatus: "acknowledged", ackNote: "بررسی شده" },
          { personId: "dave", ackStatus: "not_acknowledged" },
          { personId: "sara", ackStatus: "declined", ackNote: "عدم ایمنی فاقد است" },
        ],
        result: "عملیات prosperous طبق برنامه است",
        completionDateKey: d(-2),
      },
    },
    {
      ...base,
      id: "as16",
      title: "ابلاغیه اطلاع‌رسانی: روز جهانی م congested فایل‌ها به هدف‌های قانونی",
      docType: "circular",
      letterNo: "۱۴۰۵/۰۱/۱۷",
      regDateKey: d(-1),
      mainDgId: "dg",
      ccDgIds: [],
      importance: "normal",
      deadlineDateKey: d(30),
      deadlineMin: 14 * 60,
      expectedAction: "اطلاع‌رسانی فایل‌ها",
      progress: 0,
      lastAction: "ارسال ابلاغیه",
      status: "active",
      createdAt: h(1),
      updatedAt: h(0.1),
      remindersSent: 0,
      circular: {
        description: "روز جهانی م congested فایل‌ها به هدف‌های قانونی: برگزاره حومه‌نظام به‌هنگام امکان معاشرخ",
        publishDateKey: d(-1),
        source: "اداره کارن،Sydney helping",        recipients: [
          { personId: "reza", ackStatus: "not_acknowledged" },
          { personId: "sara", ackStatus: "not_acknowledged" },
          { personId: "narges", ackStatus: "not_acknowledged" },
          { personId: "hossein", ackStatus: "not_acknowledged" },
          { personId: "fateme", ackStatus: "not_acknowledged" },
          { personId: "", name: "همه کارکنان", role: "کارکنان مداوم", ackStatus: "not_acknowledged" },
        ],

        result: undefined,
      },
    },

    // ---- دستورات شفاهی (مرحله ۸) ----
    {
      ...base,
      id: "as17",
      title: "دستور شفاهی: بازنگری آیین‌داشت و مراسم",
      docType: "verbal",
      letterNo: "—",
      regDateKey: d(-1),
      mainDgId: "dg",
      ccDgIds: ["ali"],
      importance: "urgent",
      deadlineDateKey: d(4),
      deadlineMin: 10 * 60,
      expectedAction: "برگزاری مراسم مهمانی حرفه‌ای مطابق دستور رئیس؛ گزارش روند به رئیس.",
      progress: 30,
      lastAction: "دستور شفاهی ثبت شد",
      status: "active",
      createdAt: h(1),
      updatedAt: h(0.2),
      verbal: {
        issuerLabel: "رئیس سازمان",
        issuerPersonId: "boss",
        receiverLabel: "دکتر کریمی",
        receiverPersonId: "dg",
        registrantPersonId: "dg",
        issueDateKey: d(-1),
        issueTime: 11 * 60 + 30,
      },
    },
    {
      ...base,
      id: "as18",
      title: "دستور شفاهی: هماهنگی مقابله با حریق",
      docType: "verbal",
      letterNo: "—",
      regDateKey: d(-3),
      mainDgId: "fateme",
      ccDgIds: ["hossein"],
      importance: "critical",
      deadlineDateKey: d(2),
      deadlineMin: 12 * 60,
      expectedAction: "اعلام پروتکل اطمینان و توزیع رویه‌های ایمنی.",
      progress: 70,
      lastAction: "گزارشPreliminary ازمراحل انجام‌شده",
      status: "active",
      createdAt: h(3),
      updatedAt: h(0.5),
      verbal: {
        issuerLabel: "رئیس سازمان",
        issuerPersonId: "boss",
        receiverLabel: "فاطمه احمدی",
        receiverPersonId: "fateme",
        registrantPersonId: "fateme",
        issueDateKey: d(-3),
        issueTime: 9 * 60 + 10,
      },
    },
    {
      ...base,
      id: "as19",
      title: "دستور شفاهی: اعلام نتیجهٔ کنفرانس",
      docType: "verbal",
      letterNo: "—",
      regDateKey: d(-6),
      mainDgId: "maryam",
      ccDgIds: ["dg"],
      importance: "normal",
      deadlineDateKey: d(-2),
      deadlineMin: 11 * 60,
      expectedAction: "اعلام نتیجهٔ کنفرانس به رسانه‌ها.",
      progress: 100,
      lastAction: "اعلام نتیجه",
      status: "archived",
      createdAt: h(6),
      updatedAt: h(2),
      closedDateKey: d(-2),
      finalApprover: "deputy",
      delayDays: 0,
      verbal: {
        issuerLabel: "رئیس سازمان",
        issuerPersonId: "boss",
        receiverLabel: "مریم کریمی‌نیا",
        receiverPersonId: "maryam",
        registrantPersonId: "maryam",
        issueDateKey: d(-6),
        issueTime: 14 * 60,
        executionResult: "گزارش نهایی منتشر شد",
        completionDateKey: d(-2),
      },
    },
  ];
  return list;
}

export { seedAssignments };

// ---------------- منطق تداخل و وقت آزاد ----------------

export interface ConflictInfo {
  personId: string;
  meeting: Meeting;
}

/** جلسات همپوشان یک شخص در تاریخ مشخص (با احتساب بافر) */
export function conflictsFor(
  meetings: Meeting[],
  personId: string,
  dateKey: string,
  start: number,
  end: number,
  bufferBefore = 0,
  bufferAfter = 0,
): Meeting[] {
  const s = start - bufferBefore;
  const e = end + bufferAfter;
  return meetings.filter((m) => {
    if (m.dateKey !== dateKey) return false;
    const involves =
      m.participants.some((p) => p.personId === personId) ||
      (personId === "boss" && m.owners.includes("boss")) ||
      (personId === "dg" && m.owners.includes("dg")) ||
      (personId === "me" && m.owners.includes("me"));
    if (!involves) return false;
    const ms = m.start - m.bufferBefore;
    const me = m.end + m.bufferAfter;
    return s < me && e > ms;
  });
}

/** اولین بازه خالی مشترک برای افراد انتخابی در طول روز کاری */
export function findCommonFreeSlot(
  meetings: Meeting[],
  personIds: string[],
  dateKey: string,
  duration: number,
  workStart: number,
  workEnd: number,
): { start: number; end: number } | null {
  const busy = meetings
    .filter((m) => m.dateKey === dateKey)
    .filter((m) =>
      personIds.some(
        (pid) =>
          m.participants.some((p) => p.personId === pid) ||
          (pid === "boss" && m.owners.includes("boss")) ||
          (pid === "dg" && m.owners.includes("dg")) ||
          (pid === "me" && m.owners.includes("me")),
      ),
    )
    .map((m) => ({ s: m.start - m.bufferBefore, e: m.end + m.bufferAfter }))
    .sort((a, b) => a.s - b.s);

  const merged: { s: number; e: number }[] = [];
  for (const b of busy) {
    const last = merged[merged.length - 1];
    if (last && b.s <= last.e) last.e = Math.max(last.e, b.e);
    else merged.push({ ...b });
  }

  let cursor = workStart;
  for (const b of merged) {
    if (b.s - cursor >= duration) return { start: cursor, end: cursor + duration };
    cursor = Math.max(cursor, b.e);
  }
  if (workEnd - cursor >= duration) return { start: cursor, end: cursor + duration };
  return null;
>>>>>>> 01eeb77 (مرحله ۱۰: کنترل یکپارچه و رفع اشکالات — اصلاح برند از «کارساز» به «دفتر معاونت»، حذف ورود بیومتریک، به‌روزرسانی PROJECT_STATUS)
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

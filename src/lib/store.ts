"use client";

// مخزن حالت کل اپلیکیشن (Zustand + ذخیره‌سازی محلی)

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  Assignment,
  ExtRequest,
  Invitation,
  Meeting,
  Mission,
  NewAssignmentInput,
  Notif,
  Settings,
} from "./types";
import {
  DEFAULT_SETTINGS,
  PEOPLE,
  personById,
  seedAssignments,
  seedInvitations,
  seedMeetings,
  seedMissions,
  seedNotifs,
} from "./data";
import { dateToKey, diffDaysKeys, fmtJDate } from "./jalali";

export interface AppState {
  hydrated: boolean;
  loggedIn: boolean;
  seedDay: string;
  meetings: Meeting[];
  invitations: Invitation[];
  assignments: Assignment[];
  missions: Mission[];
  notifs: Notif[];
  settings: Settings;
  lastSyncAt: number;
  firedReminders: string[]; // کلیدهای یادآوری ارسال‌شده

  seed: () => void;
  login: () => void;
  logout: () => void;

  addMeeting: (m: Meeting) => void;
  updateMeeting: (id: string, patch: Partial<Meeting>) => void;
  cancelMeeting: (id: string, reason?: string) => void;
  toggleChecklist: (meetingId: string, itemId: string) => void;
  setNote: (meetingId: string, note: string) => void;

  respondInvitation: (
    id: string,
    action: "accepted" | "rejected" | "rescheduled",
    alt?: { dateKey: string; start: number },
  ) => void;

  // ---- ماموریت‌ها (سفرهای استانی و خارج از شهر) ----
  addMission: (input: Omit<Mission, "id" | "createdAt" | "closed">) => void;
  updateMission: (id: string, patch: Partial<Mission>) => void;
  removeMission: (id: string) => void;
  setAssignmentMission: (assignmentId: string, missionId: string | undefined) => void;

  // ---- تکالیف و مصوبات (مدیریت پیگیری دستورات) ----
  addAssignment: (input: NewAssignmentInput) => void;
  updateAssignmentProgress: (id: string, progress: number, lastAction: string) => void;
  requestExtension: (id: string, req: ExtRequest) => void;
  resolveExtension: (id: string, approve: boolean) => void;
  submitClosure: (id: string) => void;
  resolveClosure: (id: string, approve: boolean, defectNote?: string) => void;
  terminateAssignment: (id: string) => void;
  reopenAssignment: (id: string) => void;
  sendReminder: (id: string) => void;

  pushNotif: (n: Omit<Notif, "id" | "at" | "read">) => void;
  markNotifRead: (id: string) => void;
  markAllRead: () => void;
  clearRead: () => void;
  markReminderFired: (key: string) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  syncNow: () => void;
}

// شناسه یکتای محلی — newId(prefix)‎ مثل قبل، بدون تغییر رفتار
let uid = 0;
export function newId(prefix: string): string {
  uid += 1;
  return `${prefix}-${Date.now()}-${uid}`;
}

/** قالب بازه تاریخ شمسی «۲۵ مهر تا ۲۷ مهر ۱۴۰۴» برای نوتیفیکیشن ماموریت */
function fmtRange(a: string, b: string): string {
  return `${fmtJDate(a, { withYear: false })} تا ${fmtJDate(b)}`;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      loggedIn: false,
      seedDay: "",
      meetings: [],
      invitations: [],
      assignments: [],
      missions: [],
      notifs: [],
      settings: DEFAULT_SETTINGS,
      lastSyncAt: 0,
      firedReminders: [],

      seed: () => {
        const today = dateToKey(new Date());
        const cur = get();
        const empty = cur.meetings.length === 0;
        const emptyA = cur.assignments.length === 0;
        const emptyM = cur.missions.length === 0;
        const stale = cur.seedDay !== today;
        if (empty) {
          // اولین اجرا: داده‌های اولیه سازمانی
          set({
            meetings: seedMeetings(),
            invitations: seedInvitations(),
            notifs: seedNotifs(),
            ...(emptyA ? { assignments: seedAssignments() } : {}),
            ...(emptyM ? { missions: seedMissions() } : {}),
            seedDay: today,
            hydrated: true,
            lastSyncAt: Date.now(),
          });
        } else if (emptyA || emptyM) {
          // جلسات موجود است ولی تکالیف یا ماموریت‌ها خالی است: فقط همان‌ها تولید می‌شود
          set({
            ...(emptyA ? { assignments: seedAssignments() } : {}),
            ...(emptyM ? { missions: seedMissions() } : {}),
            hydrated: true,
            lastSyncAt: Date.now(),
          });
        } else if (stale) {
          // روز جدید: جلسات و دعوت‌نامه‌های امروز بازتولید می‌شود تا میزکار زنده بماند
          set({
            meetings: seedMeetings(),
            invitations: seedInvitations(),
            seedDay: today,
            hydrated: true,
            lastSyncAt: Date.now(),
          });
        } else {
          set({ hydrated: true });
        }
      },

      login: () => set({ loggedIn: true }),
      logout: () => set({ loggedIn: false }),

      addMeeting: (m) => {
        set((s) => ({ meetings: [...s.meetings, m], lastSyncAt: Date.now() }));
        get().pushNotif({
          kind: "invite",
          title: "جلسه جدید ثبت و دعوت‌نامه‌ها ارسال شد",
          body: `${m.title} — ${m.location}`,
        });
      },

      updateMeeting: (id, patch) =>
        set((s) => ({
          meetings: s.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)),
          lastSyncAt: Date.now(),
        })),

      cancelMeeting: (id, reason) => {
        const m = get().meetings.find((x) => x.id === id);
        set((s) => ({ meetings: s.meetings.filter((x) => x.id !== id) }));
        if (m) {
          get().pushNotif({
            kind: "cancel",
            title: "جلسه لغو شد",
            body: `${m.title} ${reason ? `— ${reason}` : ""}`.trim(),
          });
        }
      },

      toggleChecklist: (meetingId, itemId) =>
        set((s) => ({
          meetings: s.meetings.map((m) =>
            m.id === meetingId
              ? {
                  ...m,
                  checklist: m.checklist.map((c) =>
                    c.id === itemId ? { ...c, done: !c.done } : c,
                  ),
                }
              : m,
          ),
        })),

      setNote: (meetingId, note) =>
        set((s) => ({
          meetings: s.meetings.map((m) => (m.id === meetingId ? { ...m, note } : m)),
        })),

      respondInvitation: (id, action, alt) => {
        const inv = get().invitations.find((i) => i.id === id);
        set((s) => ({
          invitations: s.invitations.map((i) =>
            i.id === id
              ? {
                  ...i,
                  status: action,
                  proposedAlt: alt,
                }
              : i,
          ),
          lastSyncAt: Date.now(),
        }));
        if (!inv) return;
        if (action === "accepted") {
          // اضافه شدن به تقویم
          const m: Meeting = {
            id: newId("m"),
            title: inv.title,
            dateKey: inv.dateKey,
            start: inv.start,
            end: inv.end,
            type: "internal",
            owners: ["boss", "me"],
            location: inv.location,
            bufferBefore: 15,
            bufferAfter: 0,
            participants: [{ personId: "boss", status: "accepted" }],
            checklist: [],
            note: "",
            createdAt: Date.now(),
          };
          set((s) => ({ meetings: [...s.meetings, m] }));
          get().pushNotif({
            kind: "accepted",
            title: "دعوت‌نامه تایید شد",
            body: `${inv.title} به تقویم رئیس اضافه شد${get().settings.proxyApproval ? " (تایید از طرف رئیس)" : ""}.`,
          });
        } else if (action === "rejected") {
          get().pushNotif({
            kind: "rejected",
            title: "دعوت‌نامه رد شد",
            body: `${inv.title} رد و به فرستنده اطلاع داده شد.`,
          });
        } else {
          get().pushNotif({
            kind: "moved",
            title: "ساعت جایگزین پیشنهاد شد",
            body: `${inv.title} — پیشنهاد ساعت جدید برای فرستنده ارسال شد.`,
          });
        }
      },

      // ---------------- ماموریت‌ها ----------------

      addMission: (input) => {
        const m: Mission = { ...input, id: newId("ms"), closed: false, createdAt: Date.now() };
        set((s) => ({ missions: [m, ...s.missions], lastSyncAt: Date.now() }));
        get().pushNotif({
          kind: "info",
          title: "ماموریت جدید ثبت شد",
          body: `«${m.title}» — ${m.destination} (${fmtRange(m.startDateKey, m.endDateKey)}).`,
        });
      },

      updateMission: (id, patch) =>
        set((s) => ({
          missions: s.missions.map((m) => (m.id === id ? { ...m, ...patch } : m)),
          lastSyncAt: Date.now(),
        })),

      removeMission: (id) => {
        set((s) => ({
          missions: s.missions.filter((m) => m.id !== id),
          // پیوند جلسات و تکالیف این ماموریت باز می‌شود
          meetings: s.meetings.map((m) => (m.missionId === id ? { ...m, missionId: undefined } : m)),
          assignments: s.assignments.map((a) => (a.missionId === id ? { ...a, missionId: undefined } : a)),
          lastSyncAt: Date.now(),
        }));
      },

      setAssignmentMission: (assignmentId, missionId) =>
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === assignmentId ? { ...a, missionId, updatedAt: Date.now() } : a,
          ),
          lastSyncAt: Date.now(),
        })),

      // ---------------- تکالیف و مصوبات ----------------

      addAssignment: (input) => {
        const a: Assignment = {
          ...input,
          id: newId("as"),
          progress: 0,
          lastAction: "ثبت و ابلاغ دستور به کارتابل مدیرکل",
          status: "active",
          remindersSent: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        set((s) => ({ assignments: [a, ...s.assignments], lastSyncAt: Date.now() }));
        get().pushNotif({
          kind: "info",
          title: "دستور جدید ابلاغ شد",
          body: `«${a.title}» به کارتابل ${personById(a.mainDgId).name} ارسال شد.`,
        });
      },

      updateAssignmentProgress: (id, progress, lastAction) =>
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
          lastSyncAt: Date.now(),
        })),

      requestExtension: (id, req) =>
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? { ...a, status: "awaiting_ext", extRequest: req, updatedAt: Date.now() }
              : a,
          ),
          lastSyncAt: Date.now(),
        })),

      resolveExtension: (id, approve) => {
        const req = get().assignments.find((x) => x.id === id)?.extRequest;
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status: "active" as const,
                  extRequest: undefined,
                  // تایید: مهلت جدید اعمال می‌شود؛ رد: مهلت قبلی باقی می‌ماند
                  ...(approve && req ? { deadlineDateKey: req.newDateKey, deadlineMin: req.newMin } : {}),
                  updatedAt: Date.now(),
                }
              : a,
          ),
          lastSyncAt: Date.now(),
        }));
        if (req) {
          get().pushNotif(
            approve
              ? { kind: "accepted", title: "درخواست تمدید تایید شد", body: `مهلت «${get().assignments.find((x) => x.id === id)?.title ?? "تکلیف"}» تمدید شد.` }
              : { kind: "rejected", title: "درخواست تمدید رد شد", body: `مهلت قبلی «${get().assignments.find((x) => x.id === id)?.title ?? "تکلیف"}» حفظ شد.` },
          );
        }
      },

      submitClosure: (id) =>
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id && a.progress === 100
              ? { ...a, status: "awaiting_closure", updatedAt: Date.now() }
              : a,
          ),
          lastSyncAt: Date.now(),
        })),

      resolveClosure: (id, approve, defectNote) => {
        const today = dateToKey(new Date());
        set((s) => ({
          assignments: s.assignments.map((a) => {
            if (a.id !== id) return a;
            if (approve) {
              // بایگانی: تاخیر/تعجیل = اختلاف روز بسته‌شدن با مهلت (مثبت=تاخیر)
              return {
                ...a,
                status: "archived" as const,
                closedDateKey: today,
                finalApprover: "office" as const,
                delayDays: diffDaysKeys(today, a.deadlineDateKey),
                updatedAt: Date.now(),
              };
            }
            return {
              ...a,
              status: "active" as const,
              progress: 90,
              defectNote,
              updatedAt: Date.now(),
            };
          }),
          lastSyncAt: Date.now(),
        }));
      },

      terminateAssignment: (id) => {
        const today = dateToKey(new Date());
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status: "archived" as const,
                  closedDateKey: today,
                  finalApprover: "office" as const,
                  delayDays: diffDaysKeys(today, a.deadlineDateKey),
                  updatedAt: Date.now(),
                }
              : a,
          ),
          lastSyncAt: Date.now(),
        }));
      },

      reopenAssignment: (id) =>
        set((s) => ({
          assignments: s.assignments.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status: "active" as const,
                  closedDateKey: undefined,
                  finalApprover: undefined,
                  delayDays: undefined,
                  updatedAt: Date.now(),
                }
              : a,
          ),
          lastSyncAt: Date.now(),
        })),

      sendReminder: (id) => {
        const a = get().assignments.find((x) => x.id === id);
        set((s) => ({
          assignments: s.assignments.map((x) =>
            x.id === id ? { ...x, remindersSent: x.remindersSent + 1, updatedAt: Date.now() } : x,
          ),
          lastSyncAt: Date.now(),
        }));
        if (a) {
          get().pushNotif({
            kind: "reminder",
            title: "تذکر فوری",
            body: `تذکر پیگیری «${a.title}» برای ${personById(a.mainDgId).name} ارسال شد.`,
          });
        }
      },

      pushNotif: (n) =>
        set((s) => ({
          notifs: [
            { id: newId("n"), at: Date.now(), read: false, ...n },
            ...s.notifs,
          ],
        })),

      markNotifRead: (id) =>
        set((s) => ({
          notifs: s.notifs.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllRead: () =>
        set((s) => ({ notifs: s.notifs.map((n) => ({ ...n, read: true })) })),

      clearRead: () => set((s) => ({ notifs: s.notifs.filter((n) => !n.read) })),

      markReminderFired: (key) =>
        set((s) => ({ firedReminders: [...s.firedReminders.slice(-40), key] })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      syncNow: () => set({ lastSyncAt: Date.now() }),
    }),
    {
      name: "exec-time-manager",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        loggedIn: s.loggedIn,
        seedDay: s.seedDay,
        meetings: s.meetings,
        invitations: s.invitations,
        assignments: s.assignments,
        missions: s.missions,
        notifs: s.notifs,
        settings: s.settings,
        lastSyncAt: s.lastSyncAt,
        firedReminders: s.firedReminders,
      }),
      skipHydration: true,
      onRehydrateStorage: () => (state) => {
        state?.seed();
      },
    },
  ),
);


// ---------------- منطق تداخل و وقت آزاد (تفکیک از store — لایه دامنه) ----------------
// به lib/scheduling.ts منتقل شد؛ این re-export فقط برای سازگاری با ایمپورت‌های قبلی است.
export { conflictsFor, findCommonFreeSlot } from "./scheduling";
export type { ConflictInfo } from "./scheduling";

export function busyLabel(pid: string): string {
  return personById(pid).name;
}

export const DIRECTORS = PEOPLE.filter((p) => p.kind === "director" || p.kind === "boss");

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
  seedInvitations,
  seedMeetings,
  seedMissions,
  seedNotifs,
} from "./data";
import { addDaysKey, dateToKey, diffDaysKeys, fmtJDate } from "./jalali";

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

let uid = 0;
export const newId = (prefix: string) => `${prefix}-${Date.now()}-${uid++}`;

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

// ---------------- داده اولیه تکالیف (نسبت به امروز — دموی زنده) ----------------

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
  ];
  return list;
}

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
}

export function busyLabel(pid: string): string {
  return personById(pid).name;
}

export const DIRECTORS = PEOPLE.filter((p) => p.kind === "director" || p.kind === "boss");

"use client";

// مخزن حالت کل اپلیکیشن (Zustand + ذخیره‌سازی محلی)

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Invitation, Meeting, Notif, Settings } from "./types";
import {
  DEFAULT_SETTINGS,
  PEOPLE,
  personById,
  seedInvitations,
  seedMeetings,
  seedNotifs,
} from "./data";
import { dateToKey } from "./jalali";

export interface AppState {
  hydrated: boolean;
  loggedIn: boolean;
  seedDay: string;
  meetings: Meeting[];
  invitations: Invitation[];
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

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      loggedIn: false,
      seedDay: "",
      meetings: [],
      invitations: [],
      notifs: [],
      settings: DEFAULT_SETTINGS,
      lastSyncAt: 0,
      firedReminders: [],

      seed: () => {
        const today = dateToKey(new Date());
        const cur = get();
        const empty = cur.meetings.length === 0;
        const stale = cur.seedDay !== today;
        if (empty) {
          // اولین اجرا: داده‌های اولیه سازمانی
          set({
            meetings: seedMeetings(),
            invitations: seedInvitations(),
            notifs: seedNotifs(),
            seedDay: today,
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

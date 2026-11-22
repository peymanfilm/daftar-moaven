// اسلایس اعلان‌ها — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import { markAllNotifsRead, markNotifsRead } from "../../endpoints";
import { reportError, tempId } from "./helpers";
import type { AppSliceCreator, NotificationsSliceState } from "./types";

export const createNotificationsSlice: AppSliceCreator<NotificationsSliceState> = (set, get) => ({
  notifs: [],
  firedReminders: [],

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
});


// اسلایس تنظیمات — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import type { Settings } from "../../types";
import { patchSettings } from "../../endpoints";
import { reportError } from "./helpers";
import type { AppSliceCreator, SettingsSliceState } from "./types";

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

export const createSettingsSlice: AppSliceCreator<SettingsSliceState> = (set, get) => ({
  settings: DEFAULT_SETTINGS,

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
});


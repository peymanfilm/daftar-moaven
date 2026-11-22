// اسلایس رویدادها — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import { toast } from "sonner";
import { errorMessage } from "../../api";
import {
  cancelMeeting as apiCancelMeeting,
  completeMeeting as apiCompleteMeeting,
  createMeeting as apiCreateMeeting,
  respondToMeeting as apiRespondToMeeting,
  patchMeeting,
  purgeMeeting,
  restoreMeeting,
} from "../../endpoints";
import type { Meeting } from "../../types";
import { replaceById, reportError, tempId } from "./helpers";
import type { AppSliceCreator, MeetingsSliceState } from "./types";

export const createMeetingsSlice: AppSliceCreator<MeetingsSliceState> = (set, get) => ({
  meetings: [],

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
});


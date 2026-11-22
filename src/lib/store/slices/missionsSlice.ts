// اسلایس ماموریت‌ها و ایستگاه‌های سفر — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import {
  addTripStop as apiAddTripStop,
  createMission as apiCreateMission,
  deleteMission as apiDeleteMission,
  removeTripStop as apiRemoveTripStop,
  linkAssignmentMission,
  patchMission,
} from "../../endpoints";
import type { TripStop } from "../../types";
import { replaceById, reportError } from "./helpers";
import type { AppSliceCreator, MissionsSliceState } from "./types";

export const createMissionsSlice: AppSliceCreator<MissionsSliceState> = (set, get) => ({
  missions: [],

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
});


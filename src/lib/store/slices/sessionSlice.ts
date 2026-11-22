// اسلایس راه‌اندازی، نشست و همگام‌سازی — از store.ts جدا شده (طرح تقسیم، ردیف ۲۰)
import { toast } from "sonner";
import { errorMessage } from "../../api";
import {
  fetchAssignments,
  fetchLocations,
  fetchMe,
  fetchMeetings,
  fetchMissions,
  fetchNotifs,
  fetchSettings,
  fetchUsers,
  loginWithCredentials,
  logoutSession,
  toPerson,
} from "../../endpoints";
import type { AppSliceCreator, SessionState } from "./types";

export const createSessionSlice: AppSliceCreator<SessionState> = (set, get) => ({
  hydrated: false,
  booted: false,
  loggedIn: false,
  seedDay: "",
  me: null,
  people: [],
  locations: [],
  lastSyncAt: 0,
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
});


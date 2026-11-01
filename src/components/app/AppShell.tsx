"use client";

// پوسته اصلی اپلیکیشن: مدیریت ناوبری، صفحات، موتور یادآوری و تم

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp, newId } from "@/lib/store";
import type { Tab } from "./BottomNav";
import { BottomNav } from "./BottomNav";
import { PhoneFrame } from "./PhoneFrame";
import { LoginScreen } from "./LoginScreen";
import { HomeScreen } from "./HomeScreen";
import { DashboardScreen } from "./DashboardScreen";
import { CreateMeetingScreen } from "./CreateMeetingScreen";
import { MissionsScreen } from "./MissionsScreen";
import { MeetingDetailScreen } from "./MeetingDetailScreen";
import { AssignmentsScreen } from "@/components/assignments/AssignmentsScreen";
import { NewAssignmentOverlay } from "@/components/assignments/NewAssignmentOverlay";
import { AssignmentDetailOverlay } from "@/components/assignments/AssignmentDetailOverlay";
import { FollowUpsScreen } from "./FollowUpsScreen";
import { NotificationsScreen } from "./NotificationsScreen";
import { StatusScreen } from "./StatusScreen";
import { SettingsScreen, playChime } from "./SettingsScreen";
import { dateToKey } from "@/lib/jalali";
import { personById } from "@/lib/data";
>>>>>>> b732bb3 (مرحله 6 مصوبات: pagina خاص مصوبات، progress از مراحل، ذخیره نتیجه/موانع، گزارش و جدول، و آزمون test-council)
import { initAndroidBack, initKeyboardFix, syncStatusBar, isNative, type ThemeName } from "@/lib/native";
import { scheduleNativeReminders } from "@/lib/native-reminders";

type Overlay =
  | null
  | { kind: "create"; editId?: string; missionId?: string }
  | { kind: "detail"; meetingId: string }
  | { kind: "assignment-new"; editId?: string }
  | { kind: "assignment-detail"; assignmentId: string };
>>>>>>> b732bb3 (مرحله 6 مصوبات: pagina خاص مصوبات، progress از مراحل، ذخیره نتیجه/موانع، گزارش و جدول، و آزمون test-council)

export function AppShell() {
  const hydrated = useApp((s) => s.hydrated);
  const loggedIn = useApp((s) => s.loggedIn);
  const seed = useApp((s) => s.seed);
  const [tab, setTab] = useState<Tab>("home");
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => {
    // هیدریشن دستی سازگار با SSR + تولید داده‌های امروز
    useApp.persist.rehydrate();
    seed();
  }, [seed]);

  if (!hydrated) {
    return (
      <PhoneFrame>
        <div className="flex h-full flex-col items-center justify-center gap-4 bg-cbg">
          <div className="ring-pulse rounded-full p-6 text-cprimary">
            <svg width="52" height="52" viewBox="0 0 128 128" aria-hidden>
              <rect x="38" y="66" width="12" height="26" rx="3" fill="currentColor" opacity=".8" />
              <rect x="56" y="54" width="12" height="38" rx="3" fill="currentColor" />
              <rect x="74" y="42" width="12" height="50" rx="3" fill="currentColor" opacity=".8" />
              <path d="M60 62 L76 80 L100 50" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="text-[12px] font-bold text-cmuted">در حال بارگذاری میزکار...</p>
        </div>
      </PhoneFrame>
    );
  }

  if (!loggedIn) {
    return <LoginScreen />;
  }

  return <MainApp tab={tab} setTab={setTab} overlay={overlay} setOverlay={setOverlay} />;
}

function MainApp({
  tab,
  setTab,
  overlay,
  setOverlay,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  overlay: Overlay;
  setOverlay: (o: Overlay) => void;
}) {
  // ---- موتور یادآوری جلسات (۱۵ دقیقه قبل + شروع جلسه) ----
  const settings = useApp((s) => s.settings);
  useMeetingReminders(playChime);    const fa = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
    const check = () => {
      const { meetings, assignments: asgs, settings: st, firedReminders, pushNotif: push, markReminderFired: mark } = useApp.getState();
      const now = new Date();
      const todayKey = dateToKey(now);
      const nowMs = now.getTime();
      for (const m of meetings) {
        if (m.dateKey !== todayKey || m.type === "prayer") continue;
        const startMs = new Date(now);
        startMs.setHours(Math.floor(m.start / 60), m.start % 60, 0, 0);
        const pre15 = `pre15-${m.id}-${m.dateKey}`;
        const onStart = `start-${m.id}-${m.dateKey}`;
        if (
          nowMs >= startMs.getTime() - 15 * 60000 &&
          nowMs < startMs.getTime() &&
          !firedReminders.includes(pre15)
        ) {
          mark(pre15);
          push({
            kind: "reminder",
            title: "یادآوری ۱۵ دقیقه تا شروع جلسه",
            body: `${m.title} ساعت ${fa(Math.floor(m.start / 60))}:${fa(String(m.start % 60).padStart(2, "0"))} آغاز می‌شود.`,
          });
          if (m.type === "urgent" && st.specialAlert) playChime();
          toast.warning("۱۵ دقیقه تا شروع جلسه", { description: m.title });
        }
        if (
          nowMs >= startMs.getTime() &&
          nowMs < startMs.getTime() + 60000 &&
          !firedReminders.includes(onStart)
        ) {
          mark(onStart);
          push({ kind: "reminder", title: "شروع جلسه", body: `${m.title} — ${m.location}` });
          if (m.type === "urgent" && st.specialAlert) playChime();
        }
      }

      // ---- یادآور درون‌سامانه‌ای موعد تکالیف (بدون ارسال بیرونی/پیامک/پوش) ----
      // فقط تکالیف مختومه‌نشده که موعدشان امروز است؛ یک بار در روز، با کلید یکتا
      for (const a of asgs) {
        if (a.status === "archived" || a.deadlineDateKey !== todayKey) continue;
        const key = `asdue-${a.id}-${todayKey}`;
        if (firedReminders.includes(key)) continue;
        const remainMin = a.deadlineMin - (now.getHours() * 60 + now.getMinutes());
        mark(key);
        push({
          kind: "reminder",
          title: remainMin >= 0 ? "تکلیف امروز به موعد می‌رسد" : "تکلیف دارای تاخیر",
          body: `«${a.title}» — ${personById(a.mainDgId).name}`,
        });
      }
    };
    check();
    const t = setInterval(check, 20000);
    return () => clearInterval(t);
>>>>>>> b732bb3 (مرحله 6 مصوبات: pagina خاص مصوبات، progress از مراحل، ذخیره نتیجه/موانع، گزارش و جدول، و آزمون test-council)
  }, []);

  // ---- اعمال تم ----
  useEffect(() => {
    document.documentElement.classList.toggle("dark", settings.theme === "dark");
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", settings.theme === "dark" ? "#040d1d" : "#eef2f9");
    // نوار وضعیت اندروید هم‌رنگ تم برنامه (فقط روی پلتفرم نیتیو)
    syncStatusBar(settings.theme as ThemeName);
  }, [settings.theme]);

  // ---- قابلیت‌های نیتیو: کیبورد + دکمه بازگشت اندروید (روی وب بی‌اثر) ----
  // همگام‌سازی refها در افکت (نه در رندر) برای دسترسی امن در رویداد back اندروید
  const overlayRef = useRef(overlay);
  const tabRef = useRef(tab);
  useEffect(() => {
    overlayRef.current = overlay;
    tabRef.current = tab;
  }, [overlay, tab]);

  useEffect(() => {
    if (!isNative()) return;
    const cleanupKb = initKeyboardFix();
    // اولویت بازگشت: ۱) پنل/برگهٔ باز (پشته) ۲) صفحهٔ تمام‌صفحه ۳) تب غیرخانه → خانه ۴) خروج
    const cleanupBack = initAndroidBack(() => {
      if (overlayRef.current) {
        setOverlay(null);
        return true;
      }
      if (tabRef.current !== "home") {
        setTab("home");
        return true;
      }
      return false;
    });
    return () => {
      cleanupKb();
      cleanupBack();
    };
  }, []);

  const openMeeting = useCallback((id: string) => setOverlay({ kind: "detail", meetingId: id }), [setOverlay]);
  const openCreate = useCallback(() => setOverlay({ kind: "create" }), [setOverlay]);
  const openAssignment = useCallback(
    (id: string) => setOverlay({ kind: "assignment-detail", assignmentId: id }),
    [setOverlay],
  );
  const openNewAssignment = useCallback(() => setOverlay({ kind: "assignment-new" }), [setOverlay]);
  const openSettings = useCallback(() => setTab("settings"), [setTab]);

  return (
    <PhoneFrame>
      <div key={tab} className="screen-in min-h-0 flex-1 overflow-hidden">
        {tab === "home" && (
          <HomeScreen
            onOpen={setTab}
            onOpenTrip={() => setOverlay({ kind: "trip" })}
          />
        )}
        {tab === "dashboard" && (
          <DashboardScreen
            onOpenMeeting={openMeeting}
            onCreate={openCreate}
          />
        )}
        {tab === "assignments" && (
          <AssignmentsScreen onNew={openNewAssignment} onOpenDetail={openAssignment} />
        )}
        {tab === "missions" && (
          <MissionsScreen
            onOpenMeeting={openMeeting}
            onOpenAssignment={openAssignment}
            onCreateInMission={(missionId) => setOverlay({ kind: "create", missionId })}
            onOpenTrip={(missionId) => setOverlay({ kind: "trip", missionId })}
          />
        )}
        {tab === "followups" && <FollowUpsScreen onOpenDetail={openAssignment} />}
        {tab === "notifications" && <NotificationsScreen />}
        {tab === "status" && <StatusScreen onSettings={openSettings} />}
        {tab === "settings" && <SettingsScreen />}
      </div>

      <BottomNav active={tab} onChange={setTab} />

      {/* صفحات تمام‌صفحه روی پوسته */}
      {overlay?.kind === "create" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <CreateMeetingScreen
            editId={overlay.editId}
            initialMissionId={overlay.missionId}
            onDone={() => setOverlay(null)}
          />
        </div>
      )}
      {overlay?.kind === "detail" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <MeetingDetailScreen
            meetingId={overlay.meetingId}
            onDone={() => setOverlay(null)}
            onEdit={(id) => setOverlay({ kind: "create", editId: id })}
          />
        </div>
      )}
      {overlay?.kind === "assignment-new" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <NewAssignmentOverlay editId={overlay.editId} onDone={() => setOverlay(null)} />
        </div>
      )}
      {overlay?.kind === "assignment-detail" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <AssignmentDetailOverlay
            assignmentId={overlay.assignmentId}
            onDone={() => setOverlay(null)}
            onEdit={(id) => setOverlay({ kind: "assignment-new", editId: id })}
          />
        </div>
      )}
      {overlay?.kind === "trip" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <TripModeScreen missionId={overlay.missionId} onDone={() => setOverlay(null)} />
        </div>
      )}
    </PhoneFrame>
  );
}

export { newId };

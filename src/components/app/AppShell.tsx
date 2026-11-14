"use client";

// پوسته اصلی اپلیکیشن: مدیریت ناوبری، صفحات، موتور یادآوری و تم

import { useCallback, useEffect, useRef, useState } from "react";
import { useMeetingReminders } from "@/hooks/use-meeting-reminders";
import { useApp, newId } from "@/lib/store";
import type { Tab } from "./BottomNav";
import type { DocType } from "@/lib/types";
import { BottomNav } from "./BottomNav";
import { PhoneFrame } from "./PhoneFrame";
import { LoginScreen } from "./LoginScreen";
import { shouldEnterAdminPanel } from "@/lib/web-entry";
import { HomeScreen } from "./HomeScreen";
import { OverviewScreen } from "./OverviewScreen";
import { DashboardScreen } from "./DashboardScreen";
import { DirectorsScreen } from "./DirectorsScreen";
import { CreateMeetingScreen } from "./CreateMeetingScreen";
import { MissionsScreen } from "./MissionsScreen";
import { MeetingDetailScreen } from "./MeetingDetailScreen";
import { AssignmentsScreen } from "@/components/assignments/AssignmentsScreen";
import { NewAssignmentOverlay } from "@/components/assignments/NewAssignmentOverlay";
import { AssignmentDetailOverlay } from "@/components/assignments/AssignmentDetailOverlay";
import { FollowUpsScreen } from "./FollowUpsScreen";
import { NotificationsScreen } from "./NotificationsScreen";
import { SettingsScreen, playChime } from "./SettingsScreen";
import { dateToKey } from "@/lib/jalali";
import { usePersonLookup } from "@/hooks/use-people";
import { initAndroidBack, initKeyboardFix, syncStatusBar, isNative, type ThemeName } from "@/lib/native";
import { ensureSmsGateway } from "@/lib/native-sms-gateway";
import {
  initNativeNotifications,
  notifyNewMeetings,
  scheduleNativeReminders,
  type NotificationExtra,
} from "@/lib/native-reminders";
import {
  buildUrl,
  onRouteChange,
  pushUrl,
  readPage,
  type PageKey,
} from "@/lib/url-route";
import { menuItemAllowed, menuItemById } from "@/lib/menu-registry";
import { NoAccessScreen } from "./NoAccessScreen";

type Overlay =
  | null
  | { kind: "create"; editId?: string; missionId?: string; fromId?: string }
  | { kind: "detail"; meetingId: string }
  | { kind: "assignment-new"; editId?: string; docType?: string }
  | { kind: "assignment-detail"; assignmentId: string }
  | { kind: "trip"; missionId?: string };

/** نگاشت تب‌های پوسته به کلید مسیر در URL — خانه آدرس تخت `/` دارد */
const TAB_TO_PAGE: Record<Tab, PageKey | null> = {
  home: null,
  overview: "overview",
  dashboard: "meetings",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  settings: "settings",
};

const PAGE_TO_TAB: Record<PageKey, Tab> = {
  overview: "overview",
  meetings: "dashboard",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  directors: "home",
  settings: "settings",
};

export function AppShell() {
  const hydrated = useApp((s) => s.hydrated);
  const loggedIn = useApp((s) => s.loggedIn);
  const me = useApp((s) => s.me);
  const seed = useApp((s) => s.seed);
  const [tab, setTab] = useState<Tab>(() => {
    // لینک مستقیم: /?page=assignments — روی سرور صفحهٔ خانه است و کلاینت از آدرس می‌خواند
    const page = readPage();
    return page ? PAGE_TO_TAB[page] : "home";
  });
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => {
    // هیدریشن دستی سازگار با SSR + تولید داده‌های امروز
    useApp.persist.rehydrate();
    seed();
  }, [seed]);

  // مدیر (دارندهٔ مجوز منو) در مرورگر دسکتاپ → پنل مدیریت.
  // در اپ اندروید و عرض‌های موبایل، همان پوستهٔ موبایل میزبان می‌ماند.
  useEffect(() => {
    if (loggedIn && shouldEnterAdminPanel(me)) {
      window.location.replace("/admin");
    }
  }, [loggedIn, me]);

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
          <p className="text-[14px] font-bold text-cmuted">در حال بارگذاری کارساز...</p>
        </div>
      </PhoneFrame>
    );
  }

  if (!loggedIn) {
    return <LoginScreen />;
  }

  return <MainApp tab={tab} setTab={setTab} overlay={overlay} setOverlay={setOverlay} />;
}

/** نگاشت تب پوسته به آیتم رجیستری منو — تصمیم نمایش از مجوزهای مؤثر کاربر (فاز ۳) */
const TAB_MENU_ID: Record<Tab, string> = {
  home: "home",
  overview: "dashboard",
  dashboard: "meetings",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  settings: "profile",
};

/** guard صفحه — فقط تجربهٔ کاربری؛ کنترل اصلی در API است. fail-closed بدون مجوز. */
function ScreenGuard({
  tab,
  permissions,
  children,
}: {
  tab: Tab;
  permissions?: string[];
  children: React.ReactNode;
}) {
  const item = menuItemById(TAB_MENU_ID[tab]);
  if (item && !menuItemAllowed(item, permissions, "mobile")) {
    return <NoAccessScreen title={item.title} />;
  }
  return <>{children}</>;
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
  const personById = usePersonLookup();
  // مجوزهای مؤثر — مبنای guard صفحه‌ها (فاز ۳)
  const me = useApp((s) => s.me);
  // نوسازی نشست و مجوزها هنگام بازگشت به برنامه — بدون نیاز به خروج/ورود
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void useApp.getState().refreshSession();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  // صفحهٔ مدیران کل — لایهٔ روی پوسته با مسیر مستقل `?page=directors` (کشف‌پذیر از خانه)
  const [directorsOpen, setDirectorsOpen] = useState(() => readPage() === "directors");

  /** ناوبری با ثبت آدرس — دکمهٔ بازگشت مرورگر/اندروید واقعاً کار می‌کند */
  const go = useCallback(
    (t: Tab) => {
      setTab(t);
      pushUrl(buildUrl(TAB_TO_PAGE[t]));
    },
    [setTab],
  );
  const goRef = useRef(go);
  useEffect(() => {
    goRef.current = go;
  }, [go]);

  // بازگشت/جلوی مرورگر → هم‌گام‌سازی تب و لایهٔ مدیران کل با آدرس
  useEffect(
    () =>
      onRouteChange(() => {
        const page = readPage();
        setTab(page ? PAGE_TO_TAB[page] : "home");
        setDirectorsOpen(page === "directors");
      }),
    [setTab],
  );
  // ---- موتور یادآوری رویدادها (۱۵ دقیقه قبل + شروع رویداد) ----
  const settings = useApp((s) => s.settings);
  useMeetingReminders(playChime);

  // ---- یادآور درون‌سامانه‌ای موعد تکالیف ----
  // یادآوری رویدادها به‌طور کامل در هوک useMeetingReminders مدیریت می‌شود؛
  // اینجا فقط تکالیف مختومه‌نشده که موعدشان امروز است، یک بار در روز با کلید یکتا اعلان می‌شوند.
  const check = () => {
    const { assignments: asgs, firedReminders, pushNotif: push, markReminderFired: mark } = useApp.getState();
    const now = new Date();
    const todayKey = dateToKey(now);
    for (const a of asgs) {
      if (a.status === "archived" || a.deadlineDateKey !== todayKey) continue;
      const key = `asdue-${a.id}-${todayKey}`;
      if (firedReminders.includes(key)) continue;
      const remainMin = a.deadlineMin - (now.getHours() * 60 + now.getMinutes());
      mark(key);
      push({
        kind: "reminder",
        title: remainMin >= 0 ? "تکلیف امروز به موعد می‌رسد" : "تکلیف دارای تاخیر",
        // نام همهٔ مجریان — برای تکلیف چندمجری همه نمایش داده می‌شوند
        body: `«${a.title}» — ${(a.mainDgNames ?? []).filter(Boolean).join("، ") || personById(a.mainDgId).name}`,
      });
    }
  };

  useEffect(() => {
    check();
    const t = setInterval(check, 20000);
    return () => clearInterval(t);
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
  const directorsRef = useRef(directorsOpen);
  const closeDirectorsRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!isNative()) return;
    // درگاه پیامک: اگر کاربر قبلاً فعال کرده باشد، سرویس پس از هر شروع برنامه خودترمیم می‌شود
    ensureSmsGateway();
    const cleanupKb = initKeyboardFix();
    // اولویت بازگشت: ۱) پنل/برگهٔ باز (پشته) ۲) صفحهٔ مدیران کل ۳) صفحهٔ تمام‌صفحهٔ دیگر ۴) تب غیرخانه → خانه ۵) خروج
    const cleanupBack = initAndroidBack(() => {
      if (overlayRef.current) {
        setOverlay(null);
        return true;
      }
      if (directorsRef.current) {
        closeDirectorsRef.current();
        return true;
      }
      if (tabRef.current !== "home") {
        goRef.current("home");
        return true;
      }
      return false;
    });

    // ---- اعلان‌های سیستم: دکمه‌ها + ضربه روی اعلان → همان رویداد ----
    const openFromNotification = (extra?: NotificationExtra) => {
      goRef.current("dashboard");
      if (extra?.kind === "meeting") {
        const exists = useApp.getState().meetings.some((m) => m.id === extra.meetingId);
        if (exists) setOverlay({ kind: "detail", meetingId: extra.meetingId });
      }
    };
    const cleanupNotifs = initNativeNotifications(openFromNotification);

    // ---- زمان‌بندی یادآورها + اعلان رویدادهای جدید: هنگام شروع و پس از هر تغییر داده/تنظیمات ----
    let resyncTimer: ReturnType<typeof setTimeout> | undefined;
    const resync = () => {
      if (resyncTimer) clearTimeout(resyncTimer);
      resyncTimer = setTimeout(() => {
        // ۱) اعلان فوری «رویداد جدید ثبت شد» برای رویدادهایی که دستگاه تازه دیده
        notifyNewMeetings().catch(() => {});
        // ۲) یادآور شروع (حتی با برنامهٔ بسته شلیک می‌شود) — رویدادهای جدید هم همین‌جا زمان‌بندی می‌شوند
        scheduleNativeReminders().catch(() => {});
      }, 1200);
    };
    resync();
    const unsubscribe = useApp.subscribe((s, prev) => {
      if (
        s.meetings !== prev.meetings ||
        s.assignments !== prev.assignments ||
        s.settings !== prev.settings
      ) {
        resync();
      }
    });

    return () => {
      cleanupKb();
      cleanupBack();
      cleanupNotifs();
      unsubscribe();
      if (resyncTimer) clearTimeout(resyncTimer);
    };
  }, []);

  const openMeeting = useCallback((id: string) => setOverlay({ kind: "detail", meetingId: id }), [setOverlay]);
  const openCreate = useCallback(() => setOverlay({ kind: "create" }), [setOverlay]);
  const openAssignment = useCallback(
    (id: string) => setOverlay({ kind: "assignment-detail", assignmentId: id }),
    [setOverlay],
  );
  const openNewAssignment = useCallback(
    (docType?: string) => setOverlay({ kind: "assignment-new", docType }),
    [setOverlay],
  );
  // ویرایش تکلیف — همان فرم ثبت با editId؛ جزئیات کامل داخل فرم واکشی می‌شود
  const openEditAssignment = useCallback(
    (id: string) => setOverlay({ kind: "assignment-new", editId: id }),
    [setOverlay],
  );

  /** ورود مستقیم به یک دستهٔ تکالیف از داشبورد */
  const openCat = useCallback(
    (cat: DocType) => {
      pushUrl(buildUrl("assignments", cat));
      setTab("assignments");
    },
    [setTab],
  );

  /** ورود به صفحهٔ مدیران کل — با مسیر مستقل (دکمهٔ بازگشت هم کار می‌کند) */
  const openDirectors = useCallback(() => {
    pushUrl(buildUrl("directors"));
    setDirectorsOpen(true);
  }, []);

  /** بستن صفحهٔ مدیران کل — با replace تا لینک عمیق هم رفتار بازگشت درست داشته باشد */
  const closeDirectors = useCallback(() => {
    setDirectorsOpen(false);
    pushUrl(buildUrl(null), true);
  }, []);

  // همگام‌سازی refهای ناوبری/بازگشت در افکت (نه در رندر)
  useEffect(() => {
    overlayRef.current = overlay;
    tabRef.current = tab;
    directorsRef.current = directorsOpen;
    closeDirectorsRef.current = closeDirectors;
  }, [overlay, tab, directorsOpen, closeDirectors]);

  return (
    <PhoneFrame>
      <div key={tab} className="screen-in min-h-0 flex-1 overflow-hidden">
        <ScreenGuard tab={tab} permissions={me?.permissions}>
          {tab === "home" && (
            <HomeScreen
              onOpen={go}
              onOpenTrip={() => setOverlay({ kind: "trip" })}
              onOpenDirectors={openDirectors}
            />
          )}
          {tab === "overview" && <OverviewScreen onOpen={go} onOpenCat={openCat} />}
          {tab === "dashboard" && (
            <DashboardScreen
              onOpenMeeting={openMeeting}
              onCreate={openCreate}
              onEditMeeting={(id) => setOverlay({ kind: "create", editId: id })}
            />
          )}
          {tab === "assignments" && (
            <AssignmentsScreen onNew={() => openNewAssignment()} onNewDoc={openNewAssignment} onOpenDetail={openAssignment} />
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
          {tab === "settings" && <SettingsScreen />}
        </ScreenGuard>
      </div>

      <BottomNav active={tab} onChange={go} />

      {/* صفحهٔ مدیران کل — پیش از لایه‌های رویداد تا جزئیات رویش باز شود */}
      {directorsOpen && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <DirectorsScreen onBack={closeDirectors} onOpenMeeting={openMeeting} />
        </div>
      )}

      {/* صفحات تمام‌صفحه روی پوسته */}
      {overlay?.kind === "create" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <CreateMeetingScreen
            editId={overlay.editId}
            initialMissionId={overlay.missionId}
            fromId={overlay.fromId}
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
            onDuplicate={(id) => setOverlay({ kind: "create", fromId: id })}
          />
        </div>
      )}
      {overlay?.kind === "assignment-new" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <NewAssignmentOverlay editId={overlay.editId} initialDocType={overlay.docType as DocType | undefined} onDone={() => setOverlay(null)} />
        </div>
      )}
      {overlay?.kind === "assignment-detail" && (
        <div className="absolute inset-0 z-40 bg-cbg">
          <AssignmentDetailOverlay
            assignmentId={overlay.assignmentId}
            onEditAssignment={openEditAssignment}
            onDone={() => setOverlay(null)}
          />
        </div>
      )}
      </PhoneFrame>
  );
}

export { newId };
